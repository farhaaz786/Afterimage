import {DatabaseSync,backup} from 'node:sqlite';
import {lstatSync,mkdtempSync,chmodSync,linkSync,rmSync,existsSync,realpathSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
function checkedDatabase(path){
  if(!lstatSync(path).isFile())throw Error('Expected regular sandbox database file');
  const db=new DatabaseSync(path,{readOnly:true});
  try {
    if(db.prepare("SELECT value FROM metadata WHERE key='environment'").get()?.value!=='sandbox-local-v1' ||
       db.prepare("SELECT value FROM metadata WHERE key='refund-accounting'").get()?.value!=='2')
      throw Error('Not a supported sandbox ledger');
    if(db.prepare('PRAGMA integrity_check').all().some(row=>Object.values(row)[0]!=='ok')||
       db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Database integrity check failed');
    return db;
  }catch(error){db.close();throw error;}
}
// SQLite online backup includes committed WAL data. Never copy the live .sqlite
// file directly, never overwrite a destination, and never perform production restore.
export async function copySandboxLedger(source,destination,{restore=false}={}){
  source=resolve(source);destination=resolve(destination);
  if(existsSync(destination)||source===destination)throw Error('Destination already exists; refusing overwrite');
  const parent=dirname(destination);
  if(realpathSync(parent)!==parent)throw Error('Destination directory must not use symlinks');
  if((lstatSync(parent).mode&0o077)!==0)throw Error('Destination directory must be private (0700)');
  const src=checkedDatabase(source);
  let dir;
  try{
    dir=mkdtempSync(join(parent,'.nova-backup-'));chmodSync(dir,0o700);
    const temp=join(dir,'ledger.sqlite');
    await backup(src,temp,{rate:100});
    chmodSync(temp,0o600);
    if(restore){
      const db=new DatabaseSync(temp);
      try{
        db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE; DELETE FROM sessions; DELETE FROM challenges; COMMIT; PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE;');
      }finally{db.close();}
    }
    const verified=checkedDatabase(temp);verified.close();
    // Hard-link is an atomic no-overwrite operation on same filesystem.
    linkSync(temp,destination);
  }finally{src.close();if(dir)rmSync(dir,{recursive:true,force:true});}
}
