// Sandbox-only transactional PostgreSQL service core. No listener, remote URL,
// live product IDs or production switch. All money-facing input must be verified.
import {readFileSync} from 'node:fs';
import {isLabAdapter} from './test-adapter.mjs';
import {isSandboxRuntime,SANDBOX_MARKER} from './sandbox-runtime.mjs';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {BUNDLE,CATALOG,ENVIRONMENT} from '../src/config.mjs';
import {Rejected,validateTransaction} from '../src/ledger.mjs';
const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const validToken=s=>typeof s==='string'&&/^[\w-]{43}$/.test(s);
const millis=n=>Number.isSafeInteger(n)&&n>0;
const items=Object.freeze({magnet:200,shield:450});
const hasRevocation=t=>t.revocationDate!=null||t.revocationPercentage!=null||t.revocationType!=null;
const refundPercentage=t=>{
 const p=t.revocationPercentage,kind=t.revocationType;
 if(!millis(t.revocationDate))return null;
 if(kind==='REFUND_PRORATED')return Number.isInteger(p)&&p>=0&&p<=100000?p:null;
 if(kind==='REFUND_FULL')return p==null||p===100000?100000:null;
 if(kind==null)return p==null||p===100000?100000:Number.isInteger(p)&&p>=0&&p<100000?p:null;
 return null;
};
const time=()=>Date.now();
const secret=()=>randomBytes(32).toString('base64url');
const number=n=>{const x=Number(n);if(!Number.isSafeInteger(x))throw Error('Ledger value exceeds safe integer');return x;};
const signed=s=>typeof s==='string'&&s.length<=120000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(s);
// This function is internal to isolated tests. Adapter must run each callback
// in a real READ COMMITTED transaction. Never expose this factory to a client.
export async function createPgLedgerLab(db,verifier,{initialize=true}={}){
 const genuine=isSandboxRuntime(db);
 if(!genuine&&!isLabAdapter(db))throw Error('Only approved disposable PostgreSQL test adapters permitted');
 if(genuine&&initialize)throw Error('Sandbox runtime cannot initialize schema');
 if(!verifier||typeof verifier.transaction!=='function'||typeof verifier.notification!=='function')throw Error('Trusted verifier required');
 if(initialize)await db.transaction(async tx=>{await tx.exec(schema);});
 async function atomic(fn){
  return db.transaction(async tx=>{
   // Conservative global transactional lock provides correctness across
   // independent connections; later shard by account only after deadlock
   // and notification/receipt uniqueness tests. Released on commit/rollback.
   await tx.query('SELECT pg_advisory_xact_lock(920001,1)');
   await tx.exec('SET LOCAL search_path TO nova_payment_lab, pg_catalog');
   const q=async(sql,...params)=>(await tx.query(sql,params)).rows[0];
   const all=async(sql,...params)=>(await tx.query(sql,params)).rows;
   const run=(sql,...params)=>tx.query(sql,params);
   if((await q("SELECT value FROM metadata WHERE key='environment'"))?.value!==(genuine?SANDBOX_MARKER:'sandbox-transaction-lab-v1'))throw Error('Wrong database environment');
   const accountExists=async id=>!!await q('SELECT 1 FROM accounts WHERE id=$1',id);
   const balance=async id=>number((await q('SELECT COALESCE(SUM(delta),0)::text AS n FROM entries WHERE account=$1',id)).n);
   const snapshot=async id=>{
    if(!await accountExists(id))throw new Rejected('unknown-account',401);
    const total=await balance(id);
    return {paidCoins:Math.max(total,0),underReview:total<0||!!await q('SELECT 1 FROM review WHERE account=$1',id),inventory:await all('SELECT item,count FROM inventory WHERE account=$1 ORDER BY item',id),appAccountToken:id};
   };
   const createAccount=async()=>{const id=randomUUID(),token=secret();await run('INSERT INTO accounts VALUES($1,$2)',id,hash(token));return {appAccountToken:id,recoveryCredential:token};};
   const authenticate=async token=>{
    if(!validToken(token))throw new Rejected('authentication-required',401);
    const digest=hash(token),account=(await q('SELECT account AS id FROM sessions WHERE token_hash=$1 AND expires>$2',digest,time()))?.id||(await q('SELECT id FROM accounts WHERE token_hash=$1',digest))?.id;
    if(!account)throw new Rejected('authentication-required',401);return account;
   };
   const entry=(account,key,delta)=>run('INSERT INTO entries(account,event_key,delta) VALUES($1,$2,$3)',account,key,delta);
   async function ensure(t){
    if(!await accountExists(t.appAccountToken))throw new Rejected('unknown-account',409);
    const old=await q('SELECT * FROM receipts WHERE id=$1',t.transactionId);
    if(old&&(old.account!==t.appAccountToken||old.product!==t.productId||old.amount!==CATALOG[t.productId]))throw new Rejected('receipt-conflict',409);
    if(!old){await run("INSERT INTO receipts VALUES($1,$2,$3,$4,false,false,0,'none')",t.transactionId,t.appAccountToken,t.productId,CATALOG[t.productId]);await run('INSERT INTO receipt_accounting VALUES($1,0,0,0,0)',t.transactionId);}
    return old||await q('SELECT * FROM receipts WHERE id=$1',t.transactionId);
   }
   async function review(t,id,reason){await run('INSERT INTO review VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING',id,reason,t?.transactionId??null,t?.appAccountToken??null);return 'review-required';}
   async function grant(t){
    const r=await ensure(t),a=await q('SELECT * FROM receipt_accounting WHERE receipt=$1',t.transactionId);
    if(r.blocked&&(a.target_percentage===null||a.target_percentage===100000))return 'revoked';
    const partial=r.blocked&&a.target_percentage!==null&&a.target_percentage<100000;
    if(!partial&&await q('SELECT 1 FROM review WHERE receipt=$1',t.transactionId))return 'review-required';
    if(r.credited)return partial?'review-required':'already-granted';
    await entry(t.appAccountToken,'grant:'+t.transactionId,r.amount);
    const deduction=partial?Math.floor(r.amount*a.target_percentage/100000):0;
    if(deduction)await entry(t.appAccountToken,'refund-v2:'+t.transactionId+':late-grant:'+r.life_time+':'+a.target_percentage,-deduction);
    await run('UPDATE receipts SET credited=true WHERE id=$1',t.transactionId);
    await run('UPDATE receipt_accounting SET credited_coins=$1,refunded_coins=$2 WHERE receipt=$3',r.amount,deduction,t.transactionId);
    return partial?'review-required':'granted';
   }
   async function transition(t,kind,eventTime,notice=null,snapshotTime=t.signedDate){
    const r=await ensure(t),a=await q('SELECT * FROM receipt_accounting WHERE receipt=$1',t.transactionId);
    const life=number(r.life_time),watermark=number(a.snapshot_time);
    if(!millis(eventTime)||eventTime<t.purchaseDate||!millis(snapshotTime)||snapshotTime<eventTime||snapshotTime<t.signedDate)throw new Rejected('invalid-event-time');
    if(snapshotTime<watermark||eventTime<life)return 'stale';
    if(kind==='reversal'&&r.life_kind==='refund'&&t.signedDate<life)return review(t,'stale-reversal:'+t.transactionId+':'+eventTime,'reversal-snapshot-conflict');
    const p=kind==='refund'?refundPercentage(t):hasRevocation(t)?null:0;
    if(p===null)return review(t,'invalid:'+t.transactionId+':'+eventTime,'refund-requires-reconciliation');
    if(eventTime===life){
     if(r.life_kind!==kind)return review(t,'conflict:'+t.transactionId+':'+eventTime,'conflicting-lifecycle-event');
     if(a.target_percentage===p){await run('UPDATE receipt_accounting SET snapshot_time=$1 WHERE receipt=$2',snapshotTime,t.transactionId);return 'already-applied';}
     if(a.target_percentage!==null&&p<a.target_percentage)return review(t,'conflict:'+t.transactionId+':'+eventTime,'conflicting-refund-percentage');
    }
    if(kind==='refund'&&a.target_percentage!==null&&p<a.target_percentage)return review(t,'decrease:'+t.transactionId+':'+eventTime,'decreasing-refund-percentage');
    const target=Math.floor(a.credited_coins*p/100000),delta=a.refunded_coins-target;
    if(kind==='refund'&&delta>0)return review(t,'inconsistent:'+t.transactionId+':'+eventTime,'refund-would-credit-coins');
    if(delta)await entry(t.appAccountToken,'refund-v2:'+t.transactionId+':'+kind+':'+eventTime+':'+p,delta);
    await run('UPDATE receipt_accounting SET refunded_coins=$1,target_percentage=$2,snapshot_time=$3 WHERE receipt=$4',target,p,snapshotTime,t.transactionId);
    await run('INSERT INTO refund_events(receipt,kind,event_time,percentage,coin_delta,notification_id,transaction_signed_date) VALUES($1,$2,$3,$4,$5,$6,$7)',t.transactionId,kind,eventTime,p,delta,notice,t.signedDate);
    await run('UPDATE receipts SET blocked=$1,life_time=$2,life_kind=$3 WHERE id=$4',kind==='refund',eventTime,kind,t.transactionId);
    if(kind==='refund')return p===100000?'refunded':review(t,'partial:'+t.transactionId+':'+eventTime,'refund-requires-reconciliation');
    return r.credited?'reversed':grant(t);
   }
   async function applyReceipt(t){
    return !hasRevocation(t)?grant(t):t.revocationDate==null?review(t,'malformed:'+t.transactionId,'missing-revocation-date'):transition(t,'refund',t.revocationDate);
   }
   async function submit(t,token){
    const id=await authenticate(token);
    if(t.appAccountToken!==id)throw new Rejected('account-mismatch',403);
    const result=await applyReceipt(t),wallet=await snapshot(id);
    const ack=['granted','already-granted'].includes(result)&&!wallet.underReview?{transactionId:t.transactionId,productId:t.productId,appAccountToken:id,environment:ENVIRONMENT}:null;
    return {result,wallet,ack};
   }
   async function notification(note,t){
    const id=note.notificationUUID.toLowerCase(),type=note.notificationType;
    const fp=hash(JSON.stringify([type,note.signedDate,t?.transactionId,t?.productId,t?.appAccountToken,t?.revocationDate,t?.revocationPercentage,t?.revocationType]));
    const old=await q('SELECT * FROM notifications WHERE id=$1',id);
    if(old){if(old.fingerprint!==fp)throw new Rejected('notification-conflict',409);return old.result;}
    let result;
    if(type==='TEST')result='test-acknowledged';
    else if(['REFUND','REVOKE','REFUND_REVERSED','ONE_TIME_CHARGE'].includes(type)){
     if(!t)throw new Rejected('missing-transaction');
     if(type==='REFUND'||type==='REVOKE'){
      if(!millis(t.revocationDate))throw new Rejected('missing-revocation');
      result=await transition(t,'refund',t.revocationDate,id,note.signedDate);
     }else if(type==='REFUND_REVERSED')result=await transition(t,'reversal',note.signedDate,id,note.signedDate);
     else result=await applyReceipt(t);
    }else result=await review(t,'notice:'+id,'unsupported-notification:'+type.slice(0,80));
    await run('INSERT INTO notifications VALUES($1,$2,$3)',id,fp,result);
    return result;
   }
   async function spend(token,action,item){
    const id=await authenticate(token);
    if(!uuid(action)||typeof item!=='string'||!Object.hasOwn(items,item))throw new Rejected('invalid-order');
    action=action.toLowerCase();
    const old=await q('SELECT item FROM orders WHERE account=$1 AND action=$2',id,action);
    if(old){if(old.item!==item)throw new Rejected('order-conflict',409);return {result:'already-spent',wallet:await snapshot(id)};}
    if((await snapshot(id)).underReview)throw new Rejected('wallet-under-review',409);
    if(await balance(id)<items[item])throw new Rejected('insufficient-coins',409);
    if(((await q('SELECT count FROM inventory WHERE account=$1 AND item=$2',id,item))?.count??0)>=9)throw new Rejected('inventory-full',409);
    await run('INSERT INTO orders VALUES($1,$2,$3,$4)',id,action,item,items[item]);
    await entry(id,'spend:'+id+':'+action,-items[item]);
    await run('INSERT INTO inventory VALUES($1,$2,1) ON CONFLICT(account,item) DO UPDATE SET count=inventory.count+1',id,item);
    return {result:'spent',wallet:await snapshot(id)};
   }
   async function challenge(){
    const now=time();await run('DELETE FROM challenges WHERE expires<=$1',now);
    if(number((await q('SELECT COUNT(*) AS n FROM challenges')).n)>=100)throw new Rejected('challenge-limit',429);
    const id=randomUUID(),nonce=randomBytes(32).toString('hex');await run('INSERT INTO challenges VALUES($1,$2,$3)',id,hash(nonce),now+300000);return {challengeId:id,nonce};
   }
   async function identitySession(challengeId,identity){
    if(!uuid(challengeId)||typeof identity?.sub!=='string'||!identity.sub||identity.sub.length>255||typeof identity.nonce!=='string'||!(/^[a-f0-9]{64}$/.test(identity.nonce)))throw new Rejected('invalid-identity',401);
    const now=time(),c=await q('SELECT * FROM challenges WHERE id=$1',challengeId);
    if(!c||number(c.expires)<=now||c.nonce_hash!==hash(identity.nonce))throw new Rejected('challenge-expired-or-mismatch',401);
    await run('DELETE FROM challenges WHERE id=$1',challengeId);
    const subjectHash=hash('apple:'+BUNDLE+':'+identity.sub);
    let account=(await q('SELECT account FROM identities WHERE subject_hash=$1',subjectHash))?.account;
    if(!account){account=(await createAccount()).appAccountToken;await run('INSERT INTO identities VALUES($1,$2)',subjectHash,account);}
    await run('DELETE FROM sessions WHERE expires<=$1',now);
    const token=secret();await run('INSERT INTO sessions VALUES($1,$2,$3)',hash(token),account,now+3600000);
    return {sessionToken:token,expiresAt:now+3600000,wallet:await snapshot(account)};
   }
   async function logout(token){const id=await authenticate(token);const row=await q('DELETE FROM sessions WHERE token_hash=$1 AND account=$2 RETURNING account',hash(token),id);if(!row)throw new Rejected('identity-session-required',409);return {result:'signed-out'};}
   return fn({createAccount,authenticate,snapshot,submit,notification,spend,challenge,identitySession,logout});
  });
 }
 async function verified(kind,value){
  if(!signed(value))throw new Rejected('invalid-signed-payload',400);
  return verifier[kind](value);
 }
 return {
  createAccount:()=>atomic(x=>x.createAccount()),
  wallet:token=>atomic(async x=>x.snapshot(await x.authenticate(token))),
  challenge:()=>atomic(x=>x.challenge()),
  login:async(challenge,identityToken)=>{if(typeof verifier.identity!=='function')throw new Rejected('identity-unavailable',503);const identity=await verified('identity',identityToken);return atomic(x=>x.identitySession(challenge,identity));},
  logout:token=>atomic(x=>x.logout(token)),
  spend:(token,action,item)=>atomic(x=>x.spend(token,action,item)),
  purchase:async(token,jws)=>{const t=validateTransaction(await verified('transaction',jws));return atomic(x=>x.submit(t,token));},
  notification:async(jws)=>{
   const note=await verified('notification',jws);
   if(!uuid(note?.notificationUUID)||!millis(note.signedDate)||typeof note.notificationType!=='string')throw new Rejected('invalid-notification');
   const t=note.data?.signedTransactionInfo?validateTransaction(await verified('transaction',note.data.signedTransactionInfo)):null;
   if(t&&(!note.data||note.data.environment!==ENVIRONMENT||note.data.bundleId!==BUNDLE||t.signedDate>note.signedDate))throw new Rejected('notification-mismatch');
   return atomic(x=>x.notification(note,t));
  }
 };
}
