import {DatabaseSync} from 'node:sqlite';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,lstatSync} from 'node:fs';
const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8');
const columns={
 accounts:['id'],receipts:['id','account','product','amount','credited','blocked','life_time','life_kind'],
 receipt_accounting:['receipt','credited_coins','refunded_coins','target_percentage','snapshot_time'],
 refund_events:['id','receipt','kind','event_time','percentage','coin_delta','notification_id','transaction_signed_date'],
 entries:['id','account','event_key','delta'],notifications:['id','fingerprint','result'],
 review:['id','reason','receipt','account'],orders:['account','action','item','price'],inventory:['account','item','count']
};
// Internal dev tool only. Imports one read-consistent SQLite snapshot into a
// fresh shadow PostgreSQL schema, never into a live database. No credentials.
export async function rehearseMigration(path,pg){
 if(!(pg instanceof PGlite))throw Error('Embedded PostgreSQL rehearsal only; remote database prohibited');
 if(typeof path!=='string'||!lstatSync(path).isFile())throw Error('Expected sandbox database file');
 const sqlite=new DatabaseSync(path,{readOnly:true});
 try{
   sqlite.exec('BEGIN');
   if(sqlite.prepare("SELECT value FROM metadata WHERE key='environment'").get()?.value!=='sandbox-local-v1'||
      sqlite.prepare("SELECT value FROM metadata WHERE key='refund-accounting'").get()?.value!=='2')throw Error('Unsupported sandbox ledger');
   if(sqlite.prepare('PRAGMA integrity_check').all().some(r=>Object.values(r)[0]!=='ok')||
      sqlite.prepare('PRAGMA foreign_key_check').all().length)throw Error('Invalid source ledger');
   const rows={};
   for(const [table,cols] of Object.entries(columns)){
     const statement=sqlite.prepare('SELECT '+cols.join(',')+' FROM '+table);
     statement.setReadBigInts(true);
     rows[table]=statement.all();
   }
   const sourceBalances=new Map(rows.accounts.map(a=>[a.id,0n]));
   for(const e of rows.entries)sourceBalances.set(e.account,sourceBalances.get(e.account)+e.delta);
   for(const r of rows.receipts){
     const a=rows.receipt_accounting.find(a=>a.receipt===r.id);
     const entries=rows.entries.filter(e=>e.account===r.account);
     const gross=entries.filter(e=>e.event_key==='grant:'+r.id).reduce((n,e)=>n+e.delta,0n);
     const refunded=-entries.filter(e=>['refund:','reversal:','refund-v2:'].some(prefix=>e.event_key.startsWith(prefix+r.id+':'))).reduce((n,e)=>n+e.delta,0n);
     if(!a||gross!==a.credited_coins||gross!==(r.credited===1n?r.amount:0n)||refunded!==a.refunded_coins)
       throw Error('Receipt accounting mismatch');
   }
   return await pg.transaction(async tx=>{
     // No IF NOT EXISTS: refuse an existing schema rather than merging stale data.
     await tx.exec(schema);
     for(const [table,cols] of Object.entries(columns)){
       for(const row of rows[table]){
         const values=cols.map(c=>['credited','blocked'].includes(c)?row[c]===1n:typeof row[c]==='bigint'?String(row[c]):row[c]);
         await tx.query('INSERT INTO nova_sandbox_shadow.'+table+'('+cols.join(',')+') VALUES('+cols.map((_,i)=>'$'+(i+1)).join(',')+')',values);
       }
     }
     const wallets=(await tx.query('SELECT id,balance::text AS balance FROM nova_sandbox_shadow.wallet_totals')).rows;
     if(wallets.length!==sourceBalances.size||wallets.some(w=>BigInt(w.balance)!==sourceBalances.get(w.id)))throw Error('Wallet reconciliation failed');
     for(const [name,data] of Object.entries(rows)){
       const count=(await tx.query('SELECT count(*)::text AS n FROM nova_sandbox_shadow.'+name)).rows[0].n;
       if(BigInt(count)!==BigInt(data.length))throw Error('Table reconciliation failed');
     }
     return {accounts:wallets.length,receipts:rows.receipts.length,entries:rows.entries.length,refundEvents:rows.refund_events.length,orders:rows.orders.length};
   });
 }finally{sqlite.close();}
}
