import {DatabaseSync} from 'node:sqlite';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {BUNDLE,ENVIRONMENT,CATALOG} from './config.mjs';
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const txid=s=>typeof s==='string'&&/^\d{1,30}$/.test(s);
const millis=n=>Number.isSafeInteger(n)&&n>0;
const hash=s=>createHash('sha256').update(s).digest('hex');
const ITEMS=Object.freeze({magnet:200,shield:450});
export class Rejected extends Error {constructor(code='rejected',status=422){super(code);this.code=code;this.status=status;}}
export function validateTransaction(t){
  if(!t||t.environment!==ENVIRONMENT||t.bundleId!==BUNDLE||!txid(t.transactionId)||
    !uuid(t.appAccountToken)||!Object.hasOwn(CATALOG,t.productId)||t.type!=='Consumable'||
    t.inAppOwnershipType!=='PURCHASED'||t.quantity!==1||!millis(t.purchaseDate)||!millis(t.signedDate)||
    t.signedDate<t.purchaseDate||t.revocationDate!=null&&(!millis(t.revocationDate)||t.revocationDate<t.purchaseDate||t.revocationDate>t.signedDate))
    throw new Rejected('transaction-not-eligible');
  return {...t,appAccountToken:t.appAccountToken.toLowerCase()};
}
function fullRefund(t){
  return millis(t.revocationDate)&&(t.revocationPercentage==null||t.revocationPercentage===100000)&&
    (t.revocationType==null||t.revocationType==='REFUND_FULL');
}
export function openLedger(path){
  const db=new DatabaseSync(path);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  if(tables.length&&(!tables.some(x=>x.name==='metadata')||
     db.prepare("SELECT value FROM metadata WHERE key='environment'").get()?.value!=='sandbox-local-v1')){
    db.close();throw Error('Refusing existing non-sandbox database');
  }
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    INSERT OR IGNORE INTO metadata VALUES('environment','sandbox-local-v1');
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,token_hash TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS identities(subject_hash TEXT PRIMARY KEY,account TEXT UNIQUE NOT NULL REFERENCES accounts(id));
    CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY,nonce_hash TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),product TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK(amount>0),credited INTEGER NOT NULL CHECK(credited IN (0,1)),
      blocked INTEGER NOT NULL CHECK(blocked IN (0,1)),life_time INTEGER NOT NULL,life_kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),
      event_key TEXT UNIQUE NOT NULL,delta INTEGER NOT NULL CHECK(delta!=0));
    CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,fingerprint TEXT NOT NULL,result TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS review(id TEXT PRIMARY KEY,reason TEXT NOT NULL,receipt TEXT,account TEXT);
    CREATE TABLE IF NOT EXISTS orders(account TEXT NOT NULL REFERENCES accounts(id),action TEXT NOT NULL,item TEXT NOT NULL,
      price INTEGER NOT NULL,PRIMARY KEY(account,action));
    CREATE TABLE IF NOT EXISTS inventory(account TEXT NOT NULL REFERENCES accounts(id),item TEXT NOT NULL,count INTEGER NOT NULL CHECK(count BETWEEN 0 AND 9),PRIMARY KEY(account,item));
  `);
  if(db.prepare("SELECT value FROM metadata WHERE key='environment'").get()?.value!=='sandbox-local-v1'){db.close();throw Error('Wrong database environment');}
  const q=(sql,...args)=>db.prepare(sql).get(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  function atomic(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
  const accountExists=id=>!!q('SELECT 1 FROM accounts WHERE id=?',id);
  const balance=id=>q('SELECT COALESCE(SUM(delta),0) AS n FROM entries WHERE account=?',id).n;
  function snapshot(id){
    if(!accountExists(id))throw new Rejected('unknown-account',401);
    const total=balance(id);
    return {paidCoins:Math.max(0,total),underReview:total<0||!!q('SELECT 1 FROM review WHERE account=?',id),
      inventory:db.prepare('SELECT item,count FROM inventory WHERE account=? ORDER BY item').all(id),
      appAccountToken:id};
  }
  function createAccount(){
    const id=randomUUID(),secret=randomBytes(32).toString('base64url');
    run('INSERT INTO accounts VALUES(?,?)',id,hash(secret));
    return {appAccountToken:id,recoveryCredential:secret};
  }
  function authenticate(secret){
    if(typeof secret!=='string'||!(/^[\w-]{43}$/.test(secret)))return null;
    const digest=hash(secret);
    return q('SELECT account AS id FROM sessions WHERE token_hash=? AND expires>?',digest,Date.now())?.id||
      q('SELECT id FROM accounts WHERE token_hash=?',digest)?.id||null;
  }
  function challenge(){
    return atomic(()=>{
      const now=Date.now();run('DELETE FROM challenges WHERE expires<=?',now);
      if(q('SELECT COUNT(*) AS n FROM challenges').n>=100)throw new Rejected('challenge-limit',429);
      const id=randomUUID(),nonce=randomBytes(32).toString('hex');
      run('INSERT INTO challenges VALUES(?,?,?)',id,hash(nonce),now+300000);
      return {challengeId:id,nonce};
    });
  }
  function identitySession(challengeId,identity){
    if(!uuid(challengeId)||typeof identity?.sub!=='string'||identity.sub.length<1||identity.sub.length>255||
      typeof identity.nonce!=='string'||!(/^[a-f0-9]{64}$/.test(identity.nonce)))throw new Rejected('invalid-identity',401);
    return atomic(()=>{
      const now=Date.now(),c=q('SELECT * FROM challenges WHERE id=?',challengeId);
      if(!c||c.expires<=now||c.nonce_hash!==hash(identity.nonce))throw new Rejected('challenge-expired-or-mismatch',401);
      run('DELETE FROM challenges WHERE id=?',challengeId);
      // No Apple email, name, identity token or raw subject stored.
      const subjectHash=hash('apple:'+BUNDLE+':'+identity.sub);
      let account=q('SELECT account FROM identities WHERE subject_hash=?',subjectHash)?.account;
      if(!account){account=randomUUID();run('INSERT INTO accounts VALUES(?,?)',account,hash(randomBytes(32).toString('base64url')));run('INSERT INTO identities VALUES(?,?)',subjectHash,account);}
      run('DELETE FROM sessions WHERE expires<=?',now);
      const session=randomBytes(32).toString('base64url');
      run('INSERT INTO sessions VALUES(?,?,?)',hash(session),account,now+3600000);
      return {sessionToken:session,expiresAt:now+3600000,wallet:snapshot(account)};
    });
  }
  function entry(t,key,delta){run('INSERT INTO entries(account,event_key,delta) VALUES(?,?,?)',t.appAccountToken,key,delta);}
  function ensure(t){
    if(!accountExists(t.appAccountToken))throw new Rejected('unknown-account',409);
    const old=q('SELECT * FROM receipts WHERE id=?',t.transactionId);
    if(old&&(old.account!==t.appAccountToken||old.product!==t.productId||old.amount!==CATALOG[t.productId]))throw new Rejected('receipt-conflict',409);
    if(!old)run('INSERT INTO receipts VALUES(?,?,?,?,0,0,0,?)',t.transactionId,t.appAccountToken,t.productId,CATALOG[t.productId],'none');
    return q('SELECT * FROM receipts WHERE id=?',t.transactionId);
  }
  function review(t,id,reason){run('INSERT OR IGNORE INTO review VALUES(?,?,?,?)',id,reason,t?.transactionId??null,t?.appAccountToken??null);return 'review-required';}
  function grant(t){
    const r=ensure(t);
    if(r.blocked)return 'revoked';
    if(q('SELECT 1 FROM review WHERE receipt=?',t.transactionId))return 'review-required';
    if(r.credited)return 'already-granted';
    entry(t,'grant:'+t.transactionId, r.amount);
    run('UPDATE receipts SET credited=1 WHERE id=?',t.transactionId);
    return 'granted';
  }
  function transition(t,kind,eventTime){
    const r=ensure(t);
    if(!millis(eventTime)||eventTime<t.purchaseDate)throw new Rejected('invalid-event-time');
    if(eventTime<r.life_time)return 'stale';
    if(eventTime===r.life_time){
      return r.life_kind===kind?'already-applied':review(t,'conflict:'+t.transactionId+':'+eventTime,'conflicting-lifecycle-event');
    }
    if(kind==='refund'){
      if(!fullRefund(t)){
        run('UPDATE receipts SET blocked=1,life_time=?,life_kind=? WHERE id=?',eventTime,kind,t.transactionId);
        return review(t,'partial:'+t.transactionId+':'+eventTime,'refund-requires-reconciliation');
      }
      if(r.credited&&!r.blocked)entry(t,'refund:'+t.transactionId+':'+eventTime,-r.amount);
      run('UPDATE receipts SET blocked=1,life_time=?,life_kind=? WHERE id=?',eventTime,kind,t.transactionId);
      return 'refunded';
    }
    if(t.revocationDate!=null||q('SELECT 1 FROM review WHERE receipt=?',t.transactionId)){
      return review(t,'reversal:'+t.transactionId+':'+eventTime,'reversal-requires-reconciliation');
    }
    // An out-of-order reversal can precede a refund event. Do not double grant;
    // the latest verified lifecycle event wins. Re-credit only a fully reversed debit.
    if(r.blocked&&r.credited)entry(t,'reversal:'+t.transactionId+':'+eventTime,r.amount);
    run('UPDATE receipts SET blocked=0,life_time=?,life_kind=? WHERE id=?',eventTime,kind,t.transactionId);
    return r.credited?'reversed':grant(t);
  }
  function submit(verified,authenticatedId){
    const t=validateTransaction(verified);
    if(t.appAccountToken!==authenticatedId)throw new Rejected('account-mismatch',403);
    return atomic(()=>{
      const result=t.revocationDate==null?grant(t):transition(t,'refund',t.revocationDate);
      return {result,wallet:snapshot(authenticatedId)};
    });
  }
  function handleNotification(note,t){
    if(!uuid(note?.notificationUUID)||!millis(note.signedDate)||typeof note.notificationType!=='string')throw new Rejected('invalid-notification');
    const id=note.notificationUUID.toLowerCase(),type=note.notificationType;
    if(t)t=validateTransaction(t);
    // Outer and nested JWS verified independently by the service; their content
    // must agree with the allowlisted environment and app.
    if(t&&(!note.data||note.data.environment!==ENVIRONMENT||note.data.bundleId!==BUNDLE||t.signedDate>note.signedDate))throw new Rejected('notification-mismatch');
    const fp=hash(JSON.stringify([type,note.signedDate,t?.transactionId,t?.productId,t?.appAccountToken,t?.revocationDate,t?.revocationPercentage,t?.revocationType]));
    return atomic(()=>{
      const old=q('SELECT * FROM notifications WHERE id=?',id);
      if(old){if(old.fingerprint!==fp)throw new Rejected('notification-conflict',409);return old.result;}
      let result;
      if(type==='TEST')result='test-acknowledged';
      else if(['REFUND','REFUND_REVERSED','REVOKE','ONE_TIME_CHARGE'].includes(type)){
        if(!t)throw new Rejected('missing-transaction');
        if(type==='REFUND'||type==='REVOKE'){
          if(!millis(t.revocationDate))throw new Rejected('missing-revocation');
          result=transition(t,'refund',t.revocationDate);
        }else if(type==='REFUND_REVERSED')result=transition(t,'reversal',note.signedDate);
        else result=t.revocationDate==null?grant(t):transition(t,'refund',t.revocationDate);
      }else result=review(t,'notice:'+id,'unsupported-notification:'+type.slice(0,80));
      run('INSERT INTO notifications VALUES(?,?,?)',id,fp,result);
      return result;
    });
  }
  // Local sandbox inventory purchase; price and cap enforced here. No route can
  // create arbitrary coin credits; no native consumption integration yet.
  function spend(account,action,item){
    if(!uuid(action)||typeof item!=='string'||!Object.hasOwn(ITEMS,item))throw new Rejected('invalid-order');
    return atomic(()=>{
      const old=q('SELECT item FROM orders WHERE account=? AND action=?',account,action.toLowerCase());
      if(old){if(old.item!==item)throw new Rejected('order-conflict',409);return {result:'already-spent',wallet:snapshot(account)};}
      if(snapshot(account).underReview)throw new Rejected('wallet-under-review',409);
      if(balance(account)<ITEMS[item])throw new Rejected('insufficient-coins',409);
      const stock=q('SELECT count FROM inventory WHERE account=? AND item=?',account,item)?.count??0;
      if(stock>=9)throw new Rejected('inventory-full',409);
      run('INSERT INTO orders VALUES(?,?,?,?)',account,action.toLowerCase(),item,ITEMS[item]);
      run('INSERT INTO entries(account,event_key,delta) VALUES(?,?,?)',account,'spend:'+account+':'+action.toLowerCase(),-ITEMS[item]);
      run('INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(account,item) DO UPDATE SET count=count+1',account,item);
      return {result:'spent',wallet:snapshot(account)};
    });
  }
  return {createAccount,authenticate,challenge,identitySession,snapshot,submit,handleNotification,spend,close:()=>db.close()};
}
