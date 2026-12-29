// Local-only proof of concept. No network endpoint, Google key fetch, real
// ad ID or connection to the paid-coin ledger. NEVER use as live configuration.
import {verify,randomBytes,createHash,createPublicKey} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const digest=s=>createHash('sha256').update(s).digest('hex');
const unit='0000000000';
const fields=['ad_network','ad_unit','custom_data','reward_amount','reward_item','timestamp','transaction_id'];
function verifiedFixtureQuery(query,fixtureKeys){
 if(typeof query!=='string'||query.length>4096||!/^[A-Za-z0-9_=&.-]+$/.test(query))throw Error('Unsupported query encoding');
 const match=/^(.+)&signature=([A-Za-z0-9_-]+)&key_id=(\d{1,10})$/.exec(query);
 if(!match)throw Error('Invalid signature envelope');
 const [,raw,sig,keyId]=match,params=new URLSearchParams(raw);
 const seen=[...params.keys()];
 if(seen.length!==fields.length||new Set(seen).size!==fields.length||!fields.every(f=>params.has(f)))throw Error('Unexpected fields');
 const key=fixtureKeys.get(keyId),signature=Buffer.from(sig,'base64url');
 if(!key||signature.toString('base64url')!==sig||signature.length>80)throw Error('Unexpected key or signature');
 const pub=createPublicKey(key);
 if(pub.asymmetricKeyType!=='ec'||pub.asymmetricKeyDetails.namedCurve!=='prime256v1'||!verify('sha256',Buffer.from(raw),pub,signature))throw Error('Bad signature');
 const tx=params.get('transaction_id'),nonce=params.get('custom_data'),time=params.get('timestamp');
 if(params.get('ad_unit')!==unit||params.get('reward_amount')!=='1'||params.get('reward_item')!=='fixture_credit'||
    !/^\d{1,30}$/.test(params.get('ad_network'))||!/^\d{13}$/.test(time)||! /^[a-f0-9]{32,64}$/.test(tx)||! /^[a-f0-9]{64}$/.test(nonce))throw Error('Unexpected fixture reward');
 return {tx,nonce,stamp:Number(time),fingerprint:digest(raw)};
}
export function openFixtureAdLedger(path,fixtureKeys){
 const db=new DatabaseSync(path);
 try{
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  if(tables.length&&(!tables.some(t=>t.name==='metadata')||db.prepare("SELECT value FROM metadata WHERE key='environment'").get()?.value!=='ad-ssv-fixture-only'))throw Error('Wrong database');
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS metadata(key text PRIMARY KEY,value text NOT NULL);
  INSERT OR IGNORE INTO metadata VALUES('environment','ad-ssv-fixture-only');
  CREATE TABLE IF NOT EXISTS intents(nonce_hash text PRIMARY KEY,account text NOT NULL,run text NOT NULL,created integer NOT NULL,expires integer NOT NULL,UNIQUE(account,run));
  CREATE TABLE IF NOT EXISTS verified(tx text PRIMARY KEY,nonce_hash text UNIQUE NOT NULL REFERENCES intents(nonce_hash),fingerprint text NOT NULL);`);
 }catch(e){db.close();throw e;}
 const q=(s,...args)=>db.prepare(s).get(...args);
 const run=(s,...args)=>db.prepare(s).run(...args);
 function atomic(fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
 return {
  // A server-authenticated account and server-created run are assumed in this
  // fixture; there is no client route and no paid currency output.
  issue(account,gameRun,now=Date.now()){
   if(typeof account!=='string'||typeof gameRun!=='string'||!Number.isSafeInteger(now)||now<0||! /^[a-z0-9-]{1,64}$/.test(account)||! /^[a-z0-9-]{1,64}$/.test(gameRun))throw Error('Invalid fixture identity');
   const nonce=randomBytes(32).toString('hex');
   run('INSERT INTO intents VALUES(?,?,?,?,?)',digest(nonce),account,gameRun,now,now+600000);
   return nonce;
  },
  accept(query,now=Date.now()){
   if(!Number.isSafeInteger(now)||now<0)throw Error('Invalid fixture clock');
   const event=verifiedFixtureQuery(query,fixtureKeys);
   return atomic(()=>{
    const existing=q('SELECT * FROM verified WHERE tx=?',event.tx);
    if(existing){if(existing.fingerprint!==event.fingerprint)throw Error('Conflicting transaction');return 'already-verified';}
    const nonceHash=digest(event.nonce),intent=q('SELECT * FROM intents WHERE nonce_hash=?',nonceHash);
    if(!intent||event.stamp<intent.created||event.stamp>intent.expires||event.stamp>now+30000||now>intent.expires+300000)throw Error('Unknown or expired intent');
    if(q('SELECT 1 FROM verified WHERE nonce_hash=?',nonceHash))throw Error('Intent already used');
    run('INSERT INTO verified VALUES(?,?,?)',event.tx,nonceHash,event.fingerprint);
    return 'verified-fixture-only';
   });
  },
  count:()=>q('SELECT count(*) AS n FROM verified').n,
  close:()=>db.close()
 };
}
