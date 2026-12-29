// Positive cryptographic pipeline fixtures using locally generated EC CA/leaf.
// These are not Apple certificates, genuine receipts, or production trust roots.
// Only the test-only SignedDataVerifier instance disables OCSP because the
// private synthetic CA has no responder. The real service factory remains unchanged.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {randomUUID,sign,X509Certificate} from 'node:crypto';
import {SignedDataVerifier,Environment} from '@apple/app-store-server-library';
import {BUNDLE,CATALOG,loadAppleRoots} from '../src/config.mjs';
import {createAppleVerifier} from '../src/apple-verifier.mjs';
import {createHttpService} from '../src/http.mjs';
import {openLedger} from '../src/ledger.mjs';
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
function certificates(t){
 const dir=mkdtempSync(join(tmpdir(),'nova-cert-fixture-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const openssl=(...args)=>execFileSync('openssl',args,{cwd:dir,stdio:'ignore'});
 const key=name=>openssl('ecparam','-name','prime256v1','-genkey','-noout','-out',name+'.key');
 const csr=(name,cn)=>{key(name);openssl('req','-new','-key',name+'.key','-out',name+'.csr','-subj','/CN='+cn);};
 key('root');openssl('req','-new','-x509','-key','root.key','-out','root.pem','-days','2','-subj','/CN=Nova fixture root','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign');
 csr('intermediate','Nova fixture intermediate');
 writeFileSync(join(dir,'intermediate.ext'),'basicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\n1.2.840.113635.100.6.2.1=ASN1:NULL\n');
 openssl('x509','-req','-in','intermediate.csr','-CA','root.pem','-CAkey','root.key','-CAcreateserial','-out','intermediate.pem','-days','2','-extfile','intermediate.ext');
 for(const name of ['leaf','badleaf']){
  csr(name,'Nova fixture '+name);
  writeFileSync(join(dir,name+'.ext'),'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\n'+(name==='leaf'?'1.2.840.113635.100.6.11.1=ASN1:NULL\n':''));
  openssl('x509','-req','-in',name+'.csr','-CA','intermediate.pem','-CAkey','intermediate.key','-CAcreateserial','-out',name+'.pem','-days','2','-extfile',name+'.ext');
 }
 const der=name=>new X509Certificate(readFileSync(join(dir,name+'.pem'))).raw;
 const root=der('root');
 const jws=(payload,{leaf='leaf',signer=leaf,chain=[der(leaf),der('intermediate'),root]}={})=>{
  const signed=b64({alg:'ES256',x5c:chain.map(x=>x.toString('base64'))})+'.'+b64(payload);
  return signed+'.'+sign('sha256',Buffer.from(signed),{key:readFileSync(join(dir,signer+'.key')),dsaEncoding:'ieee-p1363'}).toString('base64url');
 };
 return {dir,root,der,jws};
}
const fixtureReceipt=(account,changes={})=>({transactionId:'10000000000000202422',appAccountToken:account,bundleId:BUNDLE,environment:'Sandbox',productId:Object.keys(CATALOG)[0],type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:Date.now()-1000,signedDate:Date.now(),...changes});
test('official verifier validates local synthetic certificate chain, signed receipt and signed refund through actual HTTP ledger',async t=>{
 const f=certificates(t),l=openLedger(join(f.dir,'ledger.sqlite')),a=l.createAccount(),baseReceipt=fixtureReceipt(a.appAccountToken);
 const fixture=new SignedDataVerifier([f.root],false,Environment.SANDBOX,BUNDLE);
 assert.throws(()=>loadAppleRoots(join(f.dir,'root.pem')),/approved SHA-256 fingerprint/);
 // Production factory enables online checks: synthetic root lacks OCSP and must fail.
 await assert.rejects(createAppleVerifier([f.root]).transaction(f.jws(baseReceipt)));
 const server=createHttpService({ledger:l,verifier:{transaction:j=>fixture.verifyAndDecodeTransaction(j),notification:j=>fixture.verifyAndDecodeNotification(j)}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>server.close(r));l.close();});
 const url='http://127.0.0.1:'+server.address().port;
 const post=async(path,body)=>fetch(url+path,{method:'POST',headers:{authorization:'Bearer '+a.recoveryCredential,'content-type':'application/json'},body:JSON.stringify(body)});
 const jws=f.jws(baseReceipt);
 for(let i=0;i<2;i++){const result=await post('/v1/purchases',{signedTransaction:jws});assert.equal(result.status,200);const json=await result.json();assert.equal(json.wallet.paidCoins,500);assert.equal(json.ack.transactionId,baseReceipt.transactionId);}
 const makeRefund=(pct,time)=>f.jws({notificationType:'REFUND',notificationUUID:randomUUID(),version:'2.0',signedDate:time+1,data:{bundleId:BUNDLE,environment:'Sandbox',signedTransactionInfo:f.jws({...baseReceipt,revocationDate:time,signedDate:time,revocationPercentage:pct,revocationType:pct===100000?'REFUND_FULL':'REFUND_PRORATED'})}});
 const partial=makeRefund(50000,Date.now()+100);
 assert.equal((await post('/v1/apple/notifications',{signedPayload:partial})).status,200);assert.equal(l.snapshot(a.appAccountToken).paidCoins,250);
 const full=makeRefund(100000,Date.now()+200);
 for(let i=0;i<2;i++){assert.equal((await post('/v1/apple/notifications',{signedPayload:full})).status,200);assert.equal(l.snapshot(a.appAccountToken).paidCoins,0);}
});
test('official verifier rejects wrong key, altered body, missing extension, wrong environment and wrong app; no genuine credentials needed',async t=>{
 const f=certificates(t),fixture=new SignedDataVerifier([f.root],false,Environment.SANDBOX,BUNDLE),r=fixtureReceipt(randomUUID());
 const good=f.jws(r),parts=good.split('.');
 const attacks=[
  f.jws(r,{signer:'badleaf'}),
  [parts[0],b64({...r,productId:Object.keys(CATALOG)[1]}),parts[2]].join('.'),
  f.jws(r,{leaf:'badleaf'}),
  f.jws({...r,environment:'Production'}),
  f.jws({...r,bundleId:'invalid.bundle'}),
  f.jws(r,{chain:[f.der('leaf'),f.root]}),
  f.jws({...r,signedDate:Date.now()-86400000*20})
 ];
 for(const jws of attacks)await assert.rejects(fixture.verifyAndDecodeTransaction(jws));
 assert.equal((await fixture.verifyAndDecodeTransaction(good)).transactionId,r.transactionId);
});
