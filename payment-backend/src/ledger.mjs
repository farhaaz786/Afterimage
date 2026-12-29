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
// Apple reports the percentage of the transaction refunded, not an amount
// to add to previous notifications. Do not infer unsupported revocation types.
function refundPercentage(t){
  const p=t.revocationPercentage, type=t.revocationType;
  if(!millis(t.revocationDate))return null;
  if(type==='REFUND_PRORATED')return Number.isInteger(p)&&p>=0&&p<=100000?p:null;
  if(type==='REFUND_FULL')return p==null||p===100000?100000:null;
  // Older signed receipts lacked both fields; preserve support for full refunds.
  if(type==null)return p==null||p===100000?100000:
    Number.isInteger(p)&&p>=0&&p<100000?p:null;
  return null;
}
const hasRevocation=t=>t.revocationDate!=null||t.revocationPercentage!=null||t.revocationType!=null;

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
    CREATE TABLE IF NOT EXISTS receipt_accounting(receipt TEXT PRIMARY KEY REFERENCES receipts(id),
      credited_coins INTEGER NOT NULL CHECK(credited_coins>=0),
      refunded_coins INTEGER NOT NULL CHECK(refunded_coins>=0 AND refunded_coins<=credited_coins),
      target_percentage INTEGER CHECK(target_percentage BETWEEN 0 AND 100000),
      snapshot_time INTEGER NOT NULL CHECK(snapshot_time>=0));
    CREATE TABLE IF NOT EXISTS refund_events(id INTEGER PRIMARY KEY,receipt TEXT NOT NULL REFERENCES receipts(id),
      kind TEXT NOT NULL,event_time INTEGER NOT NULL,percentage INTEGER NOT NULL,
      coin_delta INTEGER NOT NULL,notification_id TEXT,transaction_signed_date INTEGER NOT NULL,
      UNIQUE(receipt,kind,event_time,percentage));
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
  // Preserve the v1 journal, balances and notifications. Derive actual
  // posted amounts from entries; old review flags cannot prove a deduction.
  // An ambiguous historical refund requires fresh verified Apple evidence.
  try{atomic(()=>{
    if(!q("SELECT value FROM metadata WHERE key='refund-accounting'")){
      for(const r of db.prepare('SELECT * FROM receipts').all()){
        const gross=q('SELECT COALESCE(SUM(delta),0) AS n FROM entries WHERE account=? AND event_key=?',r.account,'grant:'+r.id).n;
        const refunded=-q('SELECT COALESCE(SUM(delta),0) AS n FROM entries WHERE account=? AND (event_key LIKE ? OR event_key LIKE ?)',r.account,'refund:'+r.id+':%','reversal:'+r.id+':%').n;
        if(gross!==(r.credited?r.amount:0)||refunded<0||refunded>gross)throw Error('Legacy receipt journal requires reconciliation');
        const ambiguous=r.blocked&&!!q("SELECT 1 FROM review WHERE receipt=? AND reason='refund-requires-reconciliation'",r.id);
        const target=ambiguous?null:r.blocked?100000:0;
        run('INSERT INTO receipt_accounting VALUES(?,?,?,?,?)',r.id,gross,refunded,target,r.life_time);
        if(ambiguous)run('INSERT OR IGNORE INTO review VALUES(?,?,?,?)','migration:'+r.id,'legacy-refund-needs-verified-replay',r.id,r.account);
      }
      run("INSERT INTO metadata VALUES('refund-accounting','2')");
    }else if(q("SELECT value FROM metadata WHERE key='refund-accounting'").value!=='2')throw Error('Unknown refund accounting version');
  });}catch(e){db.close();throw e;}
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
  // Logout revokes only the short-lived identity session, never an account
  // recovery credential or another device's session.
  function revokeSession(secret,account){
    if(typeof secret!=='string'||!(/^[\w-]{43}$/.test(secret)))throw new Rejected('authentication-required',401);
    return atomic(()=>{
      const result=run('DELETE FROM sessions WHERE token_hash=? AND account=?',hash(secret),account);
      return result.changes===1;
    });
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
    if(!old){
      run('INSERT INTO receipts VALUES(?,?,?,?,0,0,0,?)',t.transactionId,t.appAccountToken,t.productId,CATALOG[t.productId],'none');
      run('INSERT INTO receipt_accounting VALUES(?,0,0,0,0)',t.transactionId);
    }
    return q('SELECT * FROM receipts WHERE id=?',t.transactionId);
  }
  function review(t,id,reason){run('INSERT OR IGNORE INTO review VALUES(?,?,?,?)',id,reason,t?.transactionId??null,t?.appAccountToken??null);return 'review-required';}
  function grant(t){
    const r=ensure(t),a=q('SELECT * FROM receipt_accounting WHERE receipt=?',t.transactionId);
    if(r.blocked&&(a.target_percentage===null||a.target_percentage===100000))return 'revoked';
    const partial=r.blocked&&a.target_percentage!==null&&a.target_percentage<100000;
    if(!partial&&q('SELECT 1 FROM review WHERE receipt=?',t.transactionId))return 'review-required';
    if(r.credited)return partial?'review-required':'already-granted';
    // If a trusted partial refund arrived first, a later verified purchase
    // may receive only the unrefunded portion. Both events commit together.
    entry(t,'grant:'+t.transactionId, r.amount);
    const deduction=partial?Math.floor(r.amount*a.target_percentage/100000):0;
    if(deduction)entry(t,'refund-v2:'+t.transactionId+':late-grant:'+r.life_time+':'+a.target_percentage,-deduction);
    run('UPDATE receipts SET credited=1 WHERE id=?',t.transactionId);
    run('UPDATE receipt_accounting SET credited_coins=?,refunded_coins=? WHERE receipt=?',r.amount,deduction,t.transactionId);
    return partial?'review-required':'granted';
  }
  function transition(t,kind,eventTime,notificationId=null,snapshotTime=t.signedDate){
    const r=ensure(t),a=q('SELECT * FROM receipt_accounting WHERE receipt=?',t.transactionId);
    if(!millis(eventTime)||eventTime<t.purchaseDate||!millis(snapshotTime)||snapshotTime<eventTime||snapshotTime<t.signedDate)throw new Rejected('invalid-event-time');
    // Apple says notification signedDate is the status snapshot watermark.
    // Also reject old underlying refund events rewrapped in newer snapshots.
    if(snapshotTime<a.snapshot_time||eventTime<r.life_time)return 'stale';
    if(kind==='reversal'&&r.life_kind==='refund'&&t.signedDate<r.life_time)
      return review(t,'stale-reversal:'+t.transactionId+':'+eventTime,'reversal-snapshot-conflict');
    const percentage=kind==='refund'?refundPercentage(t):hasRevocation(t)?null:0;
    if(percentage===null)return review(t,'invalid:'+t.transactionId+':'+eventTime,'refund-requires-reconciliation');
    // Same timestamp is not proof of identical state. Reversal/refund clashes
    // must be reviewed; same-time larger refund is conservative and auditable.
    if(eventTime===r.life_time){
      if(r.life_kind!==kind)return review(t,'conflict:'+t.transactionId+':'+eventTime,'conflicting-lifecycle-event');
      if(a.target_percentage===percentage){
        run('UPDATE receipt_accounting SET snapshot_time=? WHERE receipt=?',snapshotTime,t.transactionId);
        return 'already-applied';
      }
      if(a.target_percentage!==null&&percentage<a.target_percentage)
        return review(t,'conflict:'+t.transactionId+':'+eventTime,'conflicting-refund-percentage');
    }
    // A lower refund snapshot without an explicit reversal is ambiguous:
    // never mint coins or add percentages together. Reconcile with Apple.
    if(kind==='refund'&&a.target_percentage!==null&&percentage<a.target_percentage)
      return review(t,'decrease:'+t.transactionId+':'+eventTime,'decreasing-refund-percentage');
    // Customer-favourable floor for fractional coins. Apply the difference
    // from the actual posted debit, not the restriction/review flags.
    const targetCoins=Math.floor(a.credited_coins*percentage/100000);
    const delta=a.refunded_coins-targetCoins;
    if(kind==='refund'&&delta>0)
      return review(t,'inconsistent:'+t.transactionId+':'+eventTime,'refund-would-credit-coins');
    if(delta)entry(t,'refund-v2:'+t.transactionId+':'+kind+':'+eventTime+':'+percentage,delta);
    run('UPDATE receipt_accounting SET refunded_coins=?,target_percentage=?,snapshot_time=? WHERE receipt=?',targetCoins,percentage,snapshotTime,t.transactionId);
    run('INSERT INTO refund_events(receipt,kind,event_time,percentage,coin_delta,notification_id,transaction_signed_date) VALUES(?,?,?,?,?,?,?)',t.transactionId,kind,eventTime,percentage,delta,notificationId,t.signedDate);
    run('UPDATE receipts SET blocked=?,life_time=?,life_kind=? WHERE id=?',kind==='refund'?1:0,eventTime,kind,t.transactionId);
    if(kind==='refund'){
      // The deduction is posted even when a partial refund requires review.
      if(percentage!==100000)return review(t,'partial:'+t.transactionId+':'+eventTime,'refund-requires-reconciliation');
      return 'refunded';
    }
    // A verified reversal restores only coins actually deducted. When the
    // original purchase was never credited, use the existing one-time grant.
    // Outstanding review holds still block spending and unreviewed grants.
    return r.credited?'reversed':grant(t);
  }
  function submit(verified,authenticatedId){
    const t=validateTransaction(verified);
    if(t.appAccountToken!==authenticatedId)throw new Rejected('account-mismatch',403);
    return atomic(()=>{
      const result=!hasRevocation(t)?grant(t):t.revocationDate==null?review(t,'malformed:'+t.transactionId,'missing-revocation-date'):transition(t,'refund',t.revocationDate);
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
      if(old){
        if(old.fingerprint!==fp)throw new Rejected('notification-conflict',409);
        // v1 may have acknowledged a full refund without debiting. Permit
        // an authenticated replay only for unresolved migrated receipts.
        const accounting=t&&q('SELECT target_percentage FROM receipt_accounting WHERE receipt=?',t.transactionId);
        if(accounting?.target_percentage===null&&['REFUND','REVOKE','REFUND_REVERSED'].includes(type)){
          return transition(t,type==='REFUND_REVERSED'?'reversal':'refund',type==='REFUND_REVERSED'?note.signedDate:t.revocationDate,id,note.signedDate);
        }
        return old.result;
      }
      let result;
      if(type==='TEST')result='test-acknowledged';
      else if(['REFUND','REFUND_REVERSED','REVOKE','ONE_TIME_CHARGE'].includes(type)){
        if(!t)throw new Rejected('missing-transaction');
        if(type==='REFUND'||type==='REVOKE'){
          if(!millis(t.revocationDate))throw new Rejected('missing-revocation');
          result=transition(t,'refund',t.revocationDate,id,note.signedDate);
        }else if(type==='REFUND_REVERSED')result=transition(t,'reversal',note.signedDate,id,note.signedDate);
        else result=!hasRevocation(t)?grant(t):t.revocationDate==null?review(t,'malformed:'+t.transactionId,'missing-revocation-date'):transition(t,'refund',t.revocationDate,id,note.signedDate);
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
  return {createAccount,authenticate,revokeSession,challenge,identitySession,snapshot,submit,handleNotification,spend,close:()=>db.close()};
}
