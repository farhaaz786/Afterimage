import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {createAppleVerifier} from '../src/apple-verifier.mjs';
import {configuration,loadAppleRoots,BUNDLE,CATALOG} from '../src/config.mjs';
import {openLedger} from '../src/ledger.mjs';
import {createHttpService} from '../src/http.mjs';
const product=Object.keys(CATALOG)[0];
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'nova-sandbox-'));let ledger=openLedger(join(dir,'sandbox.sqlite'));
 const a=ledger.createAccount(),b=ledger.createAccount();
 const receipt=(overrides={})=>({transactionId:'10000000000000000001',appAccountToken:a.appAccountToken,bundleId:BUNDLE,
  environment:'Sandbox',productId:product,type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200,...overrides});
 const note=(type,signedDate=300,overrides={})=>({notificationUUID:randomUUID(),notificationType:type,signedDate,data:{bundleId:BUNDLE,environment:'Sandbox'},...overrides});
 t.after(()=>{ledger.close();rmSync(dir,{recursive:true,force:true})});
 return {a,b,dir,receipt,note,get ledger(){return ledger},restart(){ledger.close();ledger=openLedger(join(dir,'sandbox.sqlite'));}};
}
test('server modes fail closed; local data not opened in production',()=>{
 assert.throws(()=>configuration({}),/sandbox-local/);
 assert.throws(()=>configuration({NOVA_BACKEND_MODE:'sandbox-local',NODE_ENV:'production'}),/prohibited/);
 assert.throws(()=>configuration({NOVA_BACKEND_MODE:'sandbox-local',NOVA_BACKEND_ENV:'Production'}),/prohibited/);
 assert.throws(()=>loadAppleRoots(''),/official Apple/);
 assert.throws(()=>createAppleVerifier([]),/roots/);
});
test('reject an existing unrelated database without modifying its tables',t=>{
 const dir=mkdtempSync(join(tmpdir(),'nova-unrelated-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'other.sqlite');const db=new DatabaseSync(path);db.exec('CREATE TABLE unrelated(id INTEGER)');db.close();
 assert.throws(()=>openLedger(path),/non-sandbox/);const check=new DatabaseSync(path);
 assert.deepEqual(check.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name),['unrelated']);check.close();
});
test('Apple verification library rejects a forged unsigned JWS, and non-Apple CA configuration is rejected',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'nova-ca-test-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const key=join(dir,'fixture.key'),cert=join(dir,'fixture.pem'),der=join(dir,'fixture.der');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=Invalid Test Root','-addext','basicConstraints=critical,CA:TRUE'],{stdio:'ignore'});
 execFileSync('openssl',['x509','-in',cert,'-outform','DER','-out',der],{stdio:'ignore'});
 assert.throws(()=>loadAppleRoots(der),/Apple root/);
 // Deliberately invalid trust root ONLY in this test fixture; actual process
 // requires Apple roots. The official verifier must never accept an unsigned JWS.
 const v=createAppleVerifier([readFileSync(der)]);
 const token=[{alg:'none'},{bundleId:BUNDLE,environment:'Sandbox'}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.x';
 await assert.rejects(v.transaction(token));
 await assert.rejects(v.notification(token));
});
test('recover exact paid balance using opaque credential after restart, not a JS balance',t=>{
 const m=setup(t);const {a,receipt}=m;
 assert.equal(m.ledger.authenticate(a.recoveryCredential),a.appAccountToken);
 assert.equal(m.ledger.authenticate(a.appAccountToken),null);
 assert.equal(m.ledger.submit(receipt({amount:999999}),a.appAccountToken).result,'granted');
 m.restart();assert.equal(m.ledger.authenticate(a.recoveryCredential),a.appAccountToken);
 assert.equal(m.ledger.snapshot(a.appAccountToken).paidCoins,500);
 assert.equal(m.ledger.submit(receipt(),a.appAccountToken).result,'already-granted');
 assert.equal(m.ledger.snapshot(a.appAccountToken).paidCoins,500);
 const read=new DatabaseSync(join(m.dir,'sandbox.sqlite'));
 assert.notEqual(read.prepare('SELECT token_hash FROM accounts WHERE id=?').get(a.appAccountToken).token_hash,a.recoveryCredential);read.close();
});
test('receipt bound to correct authenticated account, catalog, app, environment, type and quantity',t=>{
 const {ledger,a,b,receipt}=setup(t);
 for(const changes of [{environment:'Production'},{environment:'Xcode'},{environment:'LocalTesting'},{bundleId:'other'},{productId:'localtest.coins500'},{quantity:2},{quantity:undefined},{type:'Non-Consumable'},{inAppOwnershipType:'FAMILY_SHARED'},{transactionId:123},{appAccountToken:undefined},{signedDate:50},{revocationDate:500}]){
  assert.throws(()=>ledger.submit(receipt(changes),a.appAccountToken));
 }
 assert.throws(()=>ledger.submit(receipt(),b.appAccountToken),/account-mismatch/);
 assert.equal(ledger.submit(receipt(),a.appAccountToken).result,'granted');
 assert.throws(()=>ledger.submit(receipt({appAccountToken:b.appAccountToken}),b.appAccountToken),/receipt-conflict/);
 assert.throws(()=>ledger.submit(receipt({productId:Object.keys(CATALOG)[1]}),a.appAccountToken),/receipt-conflict/);
 assert.equal(ledger.snapshot(b.appAccountToken).paidCoins,0);
});
test('verified full refund is durable, retries and delayed old receipt cannot re-credit',t=>{
 const m=setup(t);const {a,receipt,note}=m;
 m.ledger.submit(receipt(),a.appAccountToken);
 const refund=receipt({revocationDate:250,signedDate:280,revocationPercentage:100000,revocationType:'REFUND_FULL'});
 const n=note('REFUND');
 assert.equal(m.ledger.handleNotification(n,refund),'refunded');
 m.restart();assert.equal(m.ledger.handleNotification(n,refund),'refunded');
 assert.equal(m.ledger.submit(receipt(),a.appAccountToken).result,'revoked');
 assert.equal(m.ledger.snapshot(a.appAccountToken).paidCoins,0);
 assert.throws(()=>m.ledger.handleNotification({...n,notificationType:'REFUND_REVERSED'},receipt()),/notification-conflict/);
});
test('refund before receipt cannot create coins; reversal credits once and stale refund is ignored',t=>{
 const {ledger,a,receipt,note}=setup(t);
 const refund=receipt({revocationDate:250,signedDate:280});
 const n=note('REFUND');assert.equal(ledger.handleNotification(n,refund),'refunded');
 assert.equal(ledger.submit(receipt(),a.appAccountToken).result,'revoked');
 const reversal=note('REFUND_REVERSED',400);
 assert.equal(ledger.handleNotification(reversal,receipt({signedDate:390})),'granted');
 assert.equal(ledger.handleNotification(note('REFUND',500),refund),'stale');
 assert.equal(ledger.submit(receipt(),a.appAccountToken).result,'already-granted');
 assert.equal(ledger.snapshot(a.appAccountToken).paidCoins,500);
});
test('reversal after credited full refund restores exact balance once; repeated reversals do not mint',t=>{
 const {ledger,a,receipt,note}=setup(t);
 ledger.submit(receipt(),a.appAccountToken);
 ledger.handleNotification(note('REFUND'),receipt({revocationDate:250,signedDate:280}));
 assert.equal(ledger.handleNotification(note('REFUND_REVERSED',400),receipt({signedDate:390})),'reversed');
 assert.equal(ledger.handleNotification(note('REFUND_REVERSED',500),receipt({signedDate:490})),'reversed');
 assert.equal(ledger.snapshot(a.appAccountToken).paidCoins,500);
});
test('partial refund and unsupported notifications require review rather than guessing a monetary adjustment',t=>{
 const {ledger,a,receipt,note}=setup(t);
 ledger.submit(receipt(),a.appAccountToken);
 assert.equal(ledger.handleNotification(note('REFUND'),receipt({revocationDate:250,signedDate:280,revocationPercentage:50000,revocationType:'REFUND_PRORATED'})),'review-required');
 assert.equal(ledger.snapshot(a.appAccountToken).underReview,true);
 assert.throws(()=>ledger.spend(a.appAccountToken,randomUUID(),'magnet'),/wallet-under-review/);
 assert.equal(ledger.handleNotification(note('CONSUMPTION_REQUEST'),receipt()),'review-required');
});
test('purchases use server price, atomic stock and scoped idempotency, not client-supplied balance',t=>{
 const {ledger,a,receipt}=setup(t);const id=randomUUID();
 ledger.submit(receipt(),a.appAccountToken);
 assert.equal(ledger.spend(a.appAccountToken,id,'magnet').result,'spent');
 assert.equal(ledger.spend(a.appAccountToken,id,'magnet').result,'already-spent');
 assert.throws(()=>ledger.spend(a.appAccountToken,id,'shield'),/order-conflict/);
 assert.throws(()=>ledger.spend(a.appAccountToken,randomUUID(),'shield'),/insufficient/);
 assert.equal(ledger.snapshot(a.appAccountToken).paidCoins,300);
 assert.equal(ledger.snapshot(a.appAccountToken).inventory[0].count,1);
 ledger.submit(receipt({transactionId:'2',productId:Object.keys(CATALOG)[1]}),a.appAccountToken);
 for(let i=0;i<8;i++)ledger.spend(a.appAccountToken,randomUUID(),'magnet');
 assert.throws(()=>ledger.spend(a.appAccountToken,randomUUID(),'magnet'),/inventory-full/);
 assert.equal(ledger.snapshot(a.appAccountToken).inventory[0].count,9);
});
test('refund after spending locks sandbox spending while showing no negative spendable balance',t=>{
 const {ledger,a,receipt,note}=setup(t);
 ledger.submit(receipt(),a.appAccountToken);ledger.spend(a.appAccountToken,randomUUID(),'shield');
 ledger.handleNotification(note('REFUND'),receipt({revocationDate:250,signedDate:280}));
 assert.equal(ledger.snapshot(a.appAccountToken).paidCoins,0);assert.equal(ledger.snapshot(a.appAccountToken).underReview,true);
 assert.throws(()=>ledger.spend(a.appAccountToken,randomUUID(),'magnet'),/wallet-under-review/);
});
test('HTTP end-to-end with controlled verifier fixture: authentication, parallel replay, recovery and signed notifications',async t=>{
 const m=setup(t),{a,b,receipt,note}=m;
 // DI belongs in tests only. start.mjs irreversibly selects Apple verifier.
 const v={transaction:async payload=>{
   if(payload==='buy.fixture.valid')return receipt();
   if(payload==='refund.fixture.valid')return receipt({revocationDate:250,signedDate:280});
   throw Object.assign(Error('fixture reject'),{status:1});},
  notification:async payload=>{if(payload==='notice.fixture.valid')return note('REFUND',300,{data:{bundleId:BUNDLE,environment:'Sandbox',signedTransactionInfo:'refund.fixture.valid'}});
   throw Object.assign(Error('fixture reject'),{status:1});}};
 const s=createHttpService({ledger:m.ledger,verifier:v});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>s.close(resolve)));
 const base='http://127.0.0.1:'+s.address().port;
 const request=(path,cred,data,extra={})=>fetch(base+path,{method:data===undefined?'GET':'POST',headers:{...(cred?{Authorization:'Bearer '+cred}:{}),...(data===undefined?{}:{'content-type':'application/json'}),...extra},...(data===undefined?{}:{body:JSON.stringify(data)})});
 assert.equal((await request('/v1/wallet')).status,401);
 assert.equal((await request('/v1/wallet',a.recoveryCredential,undefined,{Origin:'https://other.example'})).status,403);
 assert.equal((await request('/v1/purchases',a.recoveryCredential,{signedTransaction:'buy.fixture.valid',coins:99999})).status,400);
 assert.equal((await request('/v1/purchases',b.recoveryCredential,{signedTransaction:'buy.fixture.valid'})).status,403);
 assert.equal((await request('/v1/purchases',a.recoveryCredential,{signedTransaction:'bad.fake.token'})).status,422);
 const results=await Promise.all(Array.from({length:4},()=>request('/v1/purchases',a.recoveryCredential,{signedTransaction:'buy.fixture.valid'})));
 const parsed=await Promise.all(results.map(x=>x.json()));assert.equal(parsed.filter(x=>x.result==='granted').length,1);
 assert.equal((await (await request('/v1/wallet',a.recoveryCredential)).json()).paidCoins,500);
 assert.equal((await request('/v1/apple/notifications',null,{signedPayload:'bad.fake.token'})).status,422);
 assert.equal((await request('/v1/apple/notifications',null,{signedPayload:'notice.fixture.valid'})).status,200);
 assert.equal((await (await request('/v1/wallet',a.recoveryCredential)).json()).paidCoins,0);
 assert.equal((await request('/v1/account',a.recoveryCredential,{})).status,404);
});

test('database failure between event and receipt commit rolls back both, retry safely grants once',t=>{
 const m=setup(t);const {a,receipt}=m;
 const fault=new DatabaseSync(join(m.dir,'sandbox.sqlite'));
 fault.exec("CREATE TRIGGER simulate_failure BEFORE UPDATE OF credited ON receipts BEGIN SELECT RAISE(ABORT,'simulated write failure'); END;");
 assert.throws(()=>m.ledger.submit(receipt(),a.appAccountToken),/simulated write failure/);
 assert.equal(m.ledger.snapshot(a.appAccountToken).paidCoins,0);
 assert.equal(fault.prepare('SELECT COUNT(*) AS n FROM receipts').get().n,0);
 assert.equal(fault.prepare('SELECT COUNT(*) AS n FROM entries').get().n,0);
 fault.exec('DROP TRIGGER simulate_failure');fault.close();
 m.restart();assert.equal(m.ledger.submit(receipt(),a.appAccountToken).result,'granted');
 assert.equal(m.ledger.submit(receipt(),a.appAccountToken).result,'already-granted');
 assert.equal(m.ledger.snapshot(a.appAccountToken).paidCoins,500);
});
test('a revoked receipt received directly prevents subsequent old receipt from minting; malformed outer event rejected',t=>{
 const {ledger,a,receipt,note}=setup(t);
 const revoked=receipt({revocationDate:250,signedDate:280});
 assert.equal(ledger.submit(revoked,a.appAccountToken).result,'refunded');
 assert.equal(ledger.submit(receipt(),a.appAccountToken).result,'revoked');
 assert.equal(ledger.snapshot(a.appAccountToken).paidCoins,0);
 assert.throws(()=>ledger.handleNotification(note('REFUND',300,{data:{bundleId:'wrong',environment:'Sandbox'}}),revoked),/notification-mismatch/);
 assert.throws(()=>ledger.handleNotification(note('REFUND'),null),/missing-transaction/);
});

test('signed identity, one-time nonce, expiry and repeat login recover the same wallet',async t=>{
 const {generateKeyPair,exportJWK,createLocalJWKSet,SignJWT}=await import('jose');
 const {identityVerifierForKeys}=await import('../src/identity.mjs');
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const keys=createLocalJWKSet({keys:[{...await exportJWK(publicKey),kid:'fixture',alg:'RS256'}]});
 const verify=identityVerifierForKeys(keys);
 const m=setup(t);
 const s=createHttpService({ledger:m.ledger,verifier:{},identityVerifier:verify});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>s.close(resolve)));
 const base='http://127.0.0.1:'+s.address().port;
 const post=(path,data)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 const challenge=async()=>await (await post('/v1/auth/challenge',{})).json();
 const token=(nonce,{aud=BUNDLE,iss='https://appleid.apple.com',sub='fixture-user',exp='5m'}={})=>new SignJWT({nonce}).setProtectedHeader({alg:'RS256',kid:'fixture'}).setIssuer(iss).setAudience(aud).setSubject(sub).setIssuedAt().setExpirationTime(exp).sign(privateKey);
 const c=await challenge();
 for(const opts of [{aud:'other-app'},{iss:'https://wrong.example'},{exp:1}]){
  assert.equal((await post('/v1/auth/apple',{challengeId:c.challengeId,identityToken:await token(c.nonce,opts)})).status,401);
 }
 assert.equal((await post('/v1/auth/apple',{challengeId:c.challengeId,identityToken:await token('a'.repeat(64))})).status,401);
 const signed=await token(c.nonce);
 const login=await post('/v1/auth/apple',{challengeId:c.challengeId,identityToken:signed});
 assert.equal(login.status,200);const auth=await login.json();
 assert.equal(m.ledger.authenticate(auth.sessionToken),auth.wallet.appAccountToken);
 assert.equal((await post('/v1/auth/apple',{challengeId:c.challengeId,identityToken:signed})).status,401);
 m.ledger.submit(m.receipt({appAccountToken:auth.wallet.appAccountToken}),auth.wallet.appAccountToken);
 const c2=await challenge();
 const again=await (await post('/v1/auth/apple',{challengeId:c2.challengeId,identityToken:await token(c2.nonce)})).json();
 assert.equal(again.wallet.appAccountToken,auth.wallet.appAccountToken);assert.equal(again.wallet.paidCoins,500);
 const c3=await challenge();
 const other=await (await post('/v1/auth/apple',{challengeId:c3.challengeId,identityToken:await token(c3.nonce,{sub:'other-user'})})).json();
 assert.notEqual(other.wallet.appAccountToken,auth.wallet.appAccountToken);assert.equal(other.wallet.paidCoins,0);
 const db=new DatabaseSync(join(m.dir,'sandbox.sqlite'));
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM identities WHERE subject_hash=?').get('fixture-user').n,0);
 db.exec('UPDATE sessions SET expires=0');db.close();
 assert.equal(m.ledger.authenticate(auth.sessionToken),null);
});
