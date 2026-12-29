import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createPgLedgerLab} from '../postgres-service/ledger.mjs';
import {realPostgresFixture} from '../postgres-service/test-adapter.mjs';
import {BUNDLE,CATALOG} from '../src/config.mjs';
// The real Postgres CI run uses the same scenario, plus independent pooled
// connections; default suite uses actual embedded PostgreSQL SQL engine.
const encode=(id)=>'e30.'+Buffer.from(String(id)).toString('base64url')+'.fixture';
const fixture=()=>{
 const map=new Map();let i=0;
 const sign=(value)=>{const j=encode(++i);map.set(j,value);return j;};
 const verified=async j=>{if(!map.has(j))throw Error('unverified fixture');return structuredClone(map.get(j));};
 return {sign,verifier:{transaction:verified,notification:verified,identity:verified}};
};
const sku=Object.keys(CATALOG);
function receipt(account,changes={}){return {transactionId:'10000000000000000001',appAccountToken:account,bundleId:BUNDLE,environment:'Sandbox',productId:sku[0],type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200,...changes};}
async function scenario(db,t){
 const f=fixture(),l=await createPgLedgerLab(db,f.verifier);
 const a=await l.createAccount(),b=await l.createAccount(),r=receipt(a.appAccountToken),j=f.sign(r);
 const pay=()=>l.purchase(a.recoveryCredential,j);
 const refund=(r,p,stamp)=>({...r,revocationDate:stamp-1,signedDate:stamp,revocationPercentage:p,revocationType:p===100000?'REFUND_FULL':'REFUND_PRORATED'});
 const notify=(type,tx,stamp,id=randomUUID())=>f.sign({notificationType:type,notificationUUID:id,signedDate:stamp,data:{bundleId:BUNDLE,environment:'Sandbox',signedTransactionInfo:f.sign(tx)}});
 await assert.rejects(l.purchase(b.recoveryCredential,j),/account-mismatch/);
 await assert.rejects(l.purchase(a.recoveryCredential,encode('bogus')),/unverified/);
 for(const changes of [{environment:'Production'},{environment:'Xcode'},{bundleId:'wrong'},{quantity:2},{productId:'invented'}])
  await assert.rejects(l.purchase(a.recoveryCredential,f.sign({...r,...changes})),/transaction-not-eligible/);
 // Competing attempts use distinct transactions; real adapter uses separate pool clients.
 const grants=await Promise.all(Array.from({length:8},pay));
 assert.equal(grants.filter(g=>g.result==='granted').length,1);
 assert.ok(grants.every(g=>g.ack?.transactionId===r.transactionId));
 assert.equal((await l.wallet(a.recoveryCredential)).paidCoins,500);
 await assert.rejects(l.purchase(b.recoveryCredential,f.sign({...r,appAccountToken:b.appAccountToken})),/receipt-conflict/);
 const p=notify('REFUND',refund(r,50000,300),301),full=notify('REFUND',refund(r,100000,400),401);
 assert.equal(await l.notification(p),'review-required');assert.equal((await l.wallet(a.recoveryCredential)).paidCoins,250);
 assert.equal(await l.notification(full),'refunded');assert.equal((await l.wallet(a.recoveryCredential)).paidCoins,0);
 assert.equal(await l.notification(p),'review-required');assert.equal(await l.notification(full),'refunded');
 assert.equal(await l.notification(notify('REFUND',refund(r,50000,300),501)),'stale');
 const reversed=notify('REFUND_REVERSED',{...r,signedDate:550},551);
 assert.equal(await l.notification(reversed),'reversed');assert.equal(await l.notification(reversed),'reversed');
 assert.equal((await l.wallet(a.recoveryCredential)).paidCoins,500);
 // Concurrent partial and full refunds must converge regardless of arrival order.
 const concurrent=await l.createAccount(),cr=receipt(concurrent.appAccountToken,{transactionId:'6'});
 await l.purchase(concurrent.recoveryCredential,f.sign(cr));
 const partialNotice=notify('REFUND',refund(cr,25000,300),301),fullNotice=notify('REFUND',refund(cr,100000,400),401);
 await Promise.all([l.notification(partialNotice),l.notification(fullNotice),l.notification(fullNotice)]);
 assert.equal((await l.wallet(concurrent.recoveryCredential)).paidCoins,0);
 await db.transaction(async tx=>{
  const q=await tx.query("SELECT credited_coins,refunded_coins FROM nova_payment_lab.receipt_accounting WHERE receipt='6'");
  assert.deepEqual(q.rows[0],{credited_coins:500,refunded_coins:500});
 });
 // Two competing 450-coin spend requests against 500 coins: exactly one succeeds.
 const rb=receipt(b.appAccountToken,{transactionId:'2'});await l.purchase(b.recoveryCredential,f.sign(rb));
 const actions=[randomUUID(),randomUUID()];
 const spends=await Promise.allSettled(actions.map(x=>l.spend(b.recoveryCredential,x,'shield')));
 assert.equal(spends.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(spends.filter(x=>x.status==='rejected'&&x.reason.message==='insufficient-coins').length,1);
 const k=actions[spends.findIndex(x=>x.status==='fulfilled')];
 assert.equal((await l.spend(b.recoveryCredential,k,'shield')).result,'already-spent');
 await assert.rejects(l.spend(b.recoveryCredential,k,'magnet'),/order-conflict/);
 assert.equal((await l.wallet(b.recoveryCredential)).paidCoins,50);
 await l.notification(notify('REFUND',refund(rb,100000,600),601));
 assert.equal((await l.wallet(b.recoveryCredential)).paidCoins,0);assert.equal((await l.wallet(b.recoveryCredential)).underReview,true);
 await assert.rejects(l.spend(b.recoveryCredential,randomUUID(),'magnet'),/wallet-under-review/);
 // A full refund before delivery cannot credit a stale purchase.
 const c=await l.createAccount(),rc=receipt(c.appAccountToken,{transactionId:'3'});
 await l.notification(notify('REFUND',refund(rc,100000,600),601));
 assert.equal((await l.purchase(c.recoveryCredential,f.sign(rc))).ack,null);
 assert.equal((await l.wallet(c.recoveryCredential)).paidCoins,0);
 const rd=receipt(c.appAccountToken,{transactionId:'4'});
 await l.notification(notify('REFUND',refund(rd,50000,600),601));
 assert.equal((await l.purchase(c.recoveryCredential,f.sign(rd))).ack,null);
 assert.equal((await l.wallet(c.recoveryCredential)).paidCoins,250);
 // Roll back any failure after credit but before receipt accounting update.
 const d=await l.createAccount(),rr=receipt(d.appAccountToken,{transactionId:'5'}),jr=f.sign(rr);
 await db.transaction(async tx=>{await tx.exec("CREATE FUNCTION nova_payment_lab.fail_fixture() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.receipt='5' THEN RAISE EXCEPTION 'fixture rollback'; END IF; RETURN NEW; END $$; CREATE TRIGGER fixture_failure BEFORE UPDATE ON nova_payment_lab.receipt_accounting FOR EACH ROW EXECUTE FUNCTION nova_payment_lab.fail_fixture();");});
 await assert.rejects(l.purchase(d.recoveryCredential,jr),/fixture rollback/);assert.equal((await l.wallet(d.recoveryCredential)).paidCoins,0);
 await db.transaction(async tx=>tx.exec('DROP TRIGGER fixture_failure ON nova_payment_lab.receipt_accounting; DROP FUNCTION nova_payment_lab.fail_fixture();'));
 assert.equal((await l.purchase(d.recoveryCredential,jr)).wallet.paidCoins,500);
 const e=await l.challenge(),first=await l.login(e.challengeId,f.sign({sub:'fixture-subject',nonce:e.nonce}));
 await assert.rejects(l.login(e.challengeId,f.sign({sub:'fixture-subject',nonce:e.nonce})),/challenge-expired/);
 const secondChallenge=await l.challenge(),second=await l.login(secondChallenge.challengeId,f.sign({sub:'fixture-subject',nonce:secondChallenge.nonce}));
 assert.equal(second.wallet.appAccountToken,first.wallet.appAccountToken);
 await l.logout(first.sessionToken);await assert.rejects(l.wallet(first.sessionToken),/authentication-required/);
 assert.equal((await l.wallet(second.sessionToken)).paidCoins,0);
 const reconnect=await createPgLedgerLab(db,f.verifier,{initialize:false});
 assert.equal((await reconnect.wallet(d.recoveryCredential)).paidCoins,500);
 assert.equal((await reconnect.purchase(d.recoveryCredential,jr)).result,'already-granted');
 // Audit actual journal/receipt totals, not just API-returned balance.
 await db.transaction(async tx=>{
  const q=await tx.query('SELECT balance::text AS n FROM nova_payment_lab.wallet_totals WHERE id=$1',[b.appAccountToken]);assert.equal(q.rows[0].n,'-450');
  const r=await tx.query("SELECT credited_coins,refunded_coins FROM nova_payment_lab.receipt_accounting WHERE receipt='2'");assert.deepEqual(r.rows[0],{credited_coins:500,refunded_coins:500});
 });
}
test('PostgreSQL transactional payment lifecycle, concurrent spending, rollback, identity recovery and reconnect',async t=>{
 const db=process.env.NOVA_PG_REAL_TEST==='1'?await realPostgresFixture():new PGlite();
 t.after(()=>db.close());await scenario(db,t);
});
test('database service refuses arbitrary adapters and unsigned purchase payloads',async t=>{
 const f=fixture();await assert.rejects(createPgLedgerLab({transaction(){throw Error('should not be reached');}},f.verifier),/approved disposable/);
 const db=new PGlite();t.after(()=>db.close());const l=await createPgLedgerLab(db,f.verifier),a=await l.createAccount();
 await assert.rejects(l.purchase(a.recoveryCredential,'not signed'),/invalid-signed-payload/);
});
