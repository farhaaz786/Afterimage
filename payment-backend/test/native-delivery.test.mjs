import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openLedger} from '../src/ledger.mjs';
import {createHttpService} from '../src/http.mjs';
import {BUNDLE,CATALOG} from '../src/config.mjs';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'nova-native-delivery-')),path=join(dir,'ledger.sqlite');
 let ledger=openLedger(path);
 const a=ledger.createAccount(),b=ledger.createAccount(),productId=Object.keys(CATALOG)[0];
 const receipt={transactionId:'10000000000000000123',productId,appAccountToken:a.appAccountToken,bundleId:BUNDLE,environment:'Sandbox',type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200};
 const verifier={transaction:async jws=>{
  switch(jws){
   case 'purchase.fixture.signed':return receipt;
   case 'refund.fixture.signed':return {...receipt,revocationDate:250,signedDate:300,revocationType:'REFUND_FULL',revocationPercentage:100000};
   case 'partial.fixture.signed':return {...receipt,revocationDate:250,signedDate:300,revocationType:'REFUND_PRORATED',revocationPercentage:50000};
   case 'wrong.env.signed':return {...receipt,environment:'Production'};
   case 'local.env.signed':return {...receipt,environment:'Xcode'};
   default:throw Object.assign(Error('invalid'),{status:1});
  }
 }};
 let server,base;
 async function start(){server=createHttpService({ledger,verifier});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;}
 await start();
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));ledger.close();rmSync(dir,{recursive:true,force:true})});
 const request=async (path,credential,body)=>{
  const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+credential,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  return {status:response.status,payload:await response.json()};
 };
 return {a,b,receipt,get ledger(){return ledger},request,purchase:(credential,signedTransaction)=>request('/v1/purchases',credential,{signedTransaction}),
  async restart(){await new Promise(resolve=>server.close(resolve));ledger.close();ledger=openLedger(path);await start();}};
}
test('durable acknowledgement is bound to verified transaction, product, account and Sandbox, replay remains once',async t=>{
 const m=await setup(t),credential=m.a.recoveryCredential;
 const first=await m.purchase(credential,'purchase.fixture.signed');
 assert.equal(first.status,200);assert.equal(first.payload.result,'granted');
 assert.deepEqual(first.payload.ack,{transactionId:m.receipt.transactionId,productId:m.receipt.productId,appAccountToken:m.a.appAccountToken,environment:'Sandbox'});
 assert.equal(first.payload.wallet.paidCoins,500);
 // A native process may lose the response before finishing StoreKit.
 await m.restart();
 const repeat=await m.purchase(credential,'purchase.fixture.signed');
 assert.equal(repeat.payload.result,'already-granted');assert.deepEqual(repeat.payload.ack,first.payload.ack);
 assert.equal(repeat.payload.wallet.paidCoins,500);
});
test('invalid signature, production/Xcode, wrong account and invented coin fields cannot receive delivery acknowledgement',async t=>{
 const m=await setup(t);
 for(const jws of ['invalid.fixture.signed','wrong.env.signed','local.env.signed']){
  const r=await m.purchase(m.a.recoveryCredential,jws);assert.notEqual(r.status,200);assert.equal(r.payload.ack,undefined);
 }
 const wrong=await m.purchase(m.b.recoveryCredential,'purchase.fixture.signed');
 assert.equal(wrong.status,403);assert.equal(wrong.payload.ack,undefined);
 const extra=await m.request('/v1/purchases',m.a.recoveryCredential,{signedTransaction:'purchase.fixture.signed',coins:99999});
 assert.equal(extra.status,400);assert.equal(extra.payload.ack,undefined);
 assert.equal((await m.request('/v1/wallet',m.a.recoveryCredential)).payload.paidCoins,0);
});
test('refund and review responses cannot be confused with successful delivery',async t=>{
 const m=await setup(t),secret=m.a.recoveryCredential;
 await m.purchase(secret,'purchase.fixture.signed');
 const part=await m.purchase(secret,'partial.fixture.signed');
 assert.equal(part.payload.wallet.paidCoins,250);assert.equal(part.payload.ack,null);
 const repeated=await m.purchase(secret,'purchase.fixture.signed');
 assert.equal(repeated.payload.ack,null);
 const full=await m.purchase(secret,'refund.fixture.signed');
 // Same effective timestamp but larger refund snapshot must still reconcile.
 assert.equal(full.payload.wallet.paidCoins,0);assert.equal(full.payload.ack,null);
 const obsolete=await m.purchase(secret,'purchase.fixture.signed');
 assert.equal(obsolete.payload.wallet.paidCoins,0);assert.equal(obsolete.payload.ack,null);
});
test('concurrent callbacks acknowledge one durable grant and identical transaction only',async t=>{
 const m=await setup(t);
 const replies=await Promise.all(Array.from({length:6},()=>m.purchase(m.a.recoveryCredential,'purchase.fixture.signed')));
 assert.equal(replies.filter(x=>x.payload.result==='granted').length,1);
 for(const reply of replies){assert.equal(reply.status,200);assert.equal(reply.payload.ack.transactionId,m.receipt.transactionId);assert.equal(reply.payload.wallet.paidCoins,500);}
 assert.equal(m.ledger.snapshot(m.a.appAccountToken).paidCoins,500);
});
test('HTTP connection lost during verification: durable result retries once without an extra grant',async t=>{
 const ledger=openLedger(':memory:');
 const account=ledger.createAccount(),p=Object.keys(CATALOG)[0];
 const receipt={transactionId:'99991',productId:p,appAccountToken:account.appAccountToken,bundleId:BUNDLE,environment:'Sandbox',type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200};
 let release,entered;const started=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 const verifier={transaction:async()=>{entered();await gate;return receipt}};
 const server=createHttpService({ledger,verifier});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));ledger.close()});
 const url='http://127.0.0.1:'+server.address().port+'/v1/purchases',controller=new AbortController();
 const req=signal=>fetch(url,{method:'POST',signal,headers:{Authorization:'Bearer '+account.recoveryCredential,'content-type':'application/json'},body:JSON.stringify({signedTransaction:'buy.fixture.signed'})});
 const original=req(controller.signal);const rejected=assert.rejects(original,{name:'AbortError'});
 await started;controller.abort();await rejected;
 release();
 for(let i=0;i<100&&ledger.snapshot(account.appAccountToken).paidCoins===0;i++)await new Promise(r=>setTimeout(r,5));
 const retry=await req(undefined),reply=await retry.json();
 assert.equal(retry.status,200);assert.equal(reply.result,'already-granted');assert.equal(reply.wallet.paidCoins,500);
 assert.equal(reply.ack.transactionId,receipt.transactionId);
});
