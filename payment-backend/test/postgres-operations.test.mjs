import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {createPgLedgerLab} from '../postgres-service/ledger.mjs';
import {backupLab,restoreLab,reconcileLab,pruneExpiredLab} from '../postgres-service/operations.mjs';
import {realPostgresFixture} from '../postgres-service/test-adapter.mjs';
import {BUNDLE,CATALOG} from '../src/config.mjs';
const fixture=()=>{
 const map=new Map();let id=0;
 const sign=value=>{const s='e30.'+Buffer.from(String(++id)).toString('base64url')+'.fixture';map.set(s,value);return s;};
 const verify=async s=>{if(!map.has(s))throw Error('Unverified fixture');return structuredClone(map.get(s));};
 return {sign,verifier:{transaction:verify,notification:verify,identity:verify}};
};
const receipt=(a,id)=>({transactionId:String(id),appAccountToken:a.appAccountToken,bundleId:BUNDLE,environment:'Sandbox',productId:Object.keys(CATALOG)[0],type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200});
const refund=(f,r,p=100000)=>f.sign({notificationType:'REFUND',notificationUUID:randomUUID(),signedDate:401,data:{bundleId:BUNDLE,environment:'Sandbox',signedTransactionInfo:f.sign({...r,revocationDate:399,signedDate:400,revocationPercentage:p,revocationType:p===100000?'REFUND_FULL':'REFUND_PRORATED'})}});
test('encrypted PostgreSQL snapshot restores committed financial state, excludes sessions and rejects tampering',async t=>{
 const db=new PGlite(),target=new PGlite();t.after(async()=>{await db.close();await target.close();});
 const f=fixture(),l=await createPgLedgerLab(db,f.verifier),a=await l.createAccount(),r=receipt(a,890001),j=f.sign(r),action=randomUUID();
 await l.purchase(a.recoveryCredential,j);await l.spend(a.recoveryCredential,action,'magnet');
 const note=refund(f,r,50000);await l.notification(note);
 const challenge=await l.challenge(),session=await l.login(challenge.challengeId,f.sign({sub:'backup-fixture',nonce:challenge.nonce}));
 const expiredChallenge=await l.challenge();await l.challenge();
 await db.transaction(async tx=>{
  await tx.query('UPDATE nova_payment_lab.challenges SET expires=0 WHERE id=$1',[expiredChallenge.challengeId]);
  await tx.query('INSERT INTO nova_payment_lab.sessions VALUES($1,$2,0)',['0'.repeat(64),a.appAccountToken]);
 });
 assert.deepEqual(await pruneExpiredLab(db),{sessions:1,challenges:1});
 assert.equal((await l.wallet(session.sessionToken)).appAccountToken,session.wallet.appAccountToken);
 assert.equal((await l.wallet(a.recoveryCredential)).paidCoins,50);
 const key=randomBytes(32),payload=await backupLab(db,key),altered=Buffer.from(payload);altered[20]^=1;
 await assert.rejects(restoreLab(target,key,altered));await assert.rejects(restoreLab(target,randomBytes(32),payload));
 assert.equal((await restoreLab(target,key,payload)).ok,true);
 const restored=await createPgLedgerLab(target,f.verifier,{initialize:false});
 assert.equal((await restored.wallet(a.recoveryCredential)).paidCoins,50);
 assert.equal((await restored.wallet(a.recoveryCredential)).underReview,true);
 assert.equal((await restored.spend(a.recoveryCredential,action,'magnet')).result,'already-spent');
 assert.equal(await restored.notification(note),'review-required');
 await assert.rejects(restored.wallet(session.sessionToken),/authentication-required/);
 const login=await restored.challenge(),recovery=await restored.login(login.challengeId,f.sign({sub:'backup-fixture',nonce:login.nonce}));
 assert.equal(recovery.wallet.appAccountToken,session.wallet.appAccountToken);
 const b=await restored.createAccount();await restored.purchase(b.recoveryCredential,f.sign(receipt(b,890002)));
 assert.equal((await reconcileLab(target)).ok,true); // generated IDs continue after restore
 await assert.rejects(restoreLab(target,key,payload),/already has a ledger/);
 await db.transaction(tx=>tx.query("UPDATE nova_payment_lab.entries SET delta=999 WHERE event_key='grant:890001'"));
 assert.equal((await reconcileLab(db)).discrepancies.receiptAccounting,1);
 await assert.rejects(backupLab(db,key),/reconciliation failed/);
});
test('bounded concurrent payment workload, accounting reconciliation and restricted database operations',async t=>{
 const real=process.env.NOVA_PG_OPS_REAL==='1';
 const owner=real?await realPostgresFixture({resume:true}):new PGlite();t.after(()=>owner.close());
 const f=fixture();
 const ownerLedger=await createPgLedgerLab(owner,f.verifier,{initialize:!real});
 await owner.transaction(tx=>tx.exec(readFileSync(new URL('../postgres-service/fixture-role.sql',import.meta.url),'utf8')));
 const runtime=real?await realPostgresFixture({resume:true,runtime:true}):owner;
 if(real)t.after(()=>runtime.close());
 const l=real?await createPgLedgerLab(runtime,f.verifier,{initialize:false}):ownerLedger;
 const start=performance.now();
 const accounts=await Promise.all(Array.from({length:12},()=>l.createAccount()));
 const receipts=accounts.map((a,i)=>receipt(a,990000+i)),tokens=receipts.map(f.sign);
 const grants=await Promise.all(accounts.flatMap((a,i)=>Array.from({length:8},()=>l.purchase(a.recoveryCredential,tokens[i]))));
 assert.equal(grants.filter(r=>r.result==='granted').length,12);
 const actions=accounts.map(()=>randomUUID());
 const spends=await Promise.all(accounts.flatMap((a,i)=>Array.from({length:4},()=>l.spend(a.recoveryCredential,actions[i],'magnet'))));
 assert.equal(spends.filter(x=>x.result==='spent').length,12);
 const notes=receipts.map(r=>refund(f,r));
 await Promise.all(notes.flatMap(n=>[l.notification(n),l.notification(n)]));
 assert.ok((await Promise.all(accounts.map(a=>l.wallet(a.recoveryCredential)))).every(w=>w.paidCoins===0&&w.underReview));
 const end=performance.now();
 const report=await reconcileLab(owner);assert.equal(report.ok,true);assert.ok(report.negativeBalances>=12);
 // Test actual role even when embedded: must not modify accounting journal or schema.
 for(const sql of [
  'UPDATE nova_payment_lab.entries SET delta=1',
  'DELETE FROM nova_payment_lab.entries',
  'DELETE FROM nova_payment_lab.receipts',
  'UPDATE nova_payment_lab.metadata SET value=\'bad\'',
  'ALTER TABLE nova_payment_lab.entries ADD COLUMN unauthorized integer',
  'TRUNCATE nova_payment_lab.entries',
  'CREATE TABLE nova_payment_lab.unauthorized (id integer)'
 ])await assert.rejects(owner.transaction(async tx=>{await tx.exec('SET LOCAL ROLE nova_fixture_runtime');await tx.exec(sql);}),/permission denied|must be owner/i);
 // Genuine server path: exercise the encrypted export against standalone PG too.
 const key=randomBytes(32),snapshot=await backupLab(owner,key);assert.ok(snapshot.length>28);
 if(real){
  const restored=await realPostgresFixture({restoreTarget:true});
  try{
   assert.deepEqual(await restoreLab(restored,key,snapshot),report);
   const service=await createPgLedgerLab(restored,f.verifier,{initialize:false});
   for(let i=0;i<accounts.length;i++){
    assert.equal((await service.wallet(accounts[i].recoveryCredential)).paidCoins,0);
    assert.equal((await service.spend(accounts[i].recoveryCredential,actions[i],'magnet')).result,'already-spent');
    assert.equal(await service.notification(notes[i]),'refunded');
   }
   assert.deepEqual(await reconcileLab(restored),report);
  }finally{await restored.close();}
 }
 t.diagnostic((real?'Standalone PostgreSQL':'Embedded PostgreSQL')+' 192 concurrent/replayed purchase, spend, refund and wallet calls: '+Math.round(end-start)+' ms; 12 accounts reconciled. Not a production capacity benchmark.');
});
