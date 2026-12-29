import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import {openLedgerModel} from '../tests/payment-ledger-model.mjs';
import {assets} from './build-web.mjs';
// HMAC fixture only; never claim this is Apple JWS or a prod verifier.
function fixtures(){
 const key=randomBytes(32);
 const sign=fields=>{const payload=JSON.stringify(fields);return {payload,signature:createHmac('sha256',key).update(payload).digest('hex')}};
 const verify=s=>{
  if(typeof s?.payload!=='string'||typeof s?.signature!=='string'||!/^[a-f0-9]{64}$/.test(s.signature))return null;
  const actual=createHmac('sha256',key).update(s.payload).digest();
  if(!timingSafeEqual(actual,Buffer.from(s.signature,'hex')))return null;
  return JSON.parse(s.payload);
 };
 const tx=(overrides={})=>sign({id:'sim_1',environment:'OFFLINE_MODEL',bundle:'model.nova',account:'playerA',product:'model.coins500',kind:'purchase',...overrides});
 return {tx,verify};
}
function setup(t) {
 const dir=mkdtempSync(join(tmpdir(),'nova-ledger-model-')); const path=join(dir,'model.sqlite');
 const {tx,verify}=fixtures();let db=openLedgerModel(path,verify);
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true})});
 return {tx,get db(){return db},restart(){db.close();db=openLedgerModel(path,verify)}};
}
test('offline ledger model: durable one-time grant and no duplicate credit after reopening',t=>{
 const m=setup(t);
 assert.equal(m.db.apply(m.tx(),'playerA'),'granted'); assert.equal(m.db.balance('playerA'),500);
 m.restart();assert.equal(m.db.apply(m.tx(),'playerA'),'already-granted');assert.equal(m.db.balance('playerA'),500);
});
test('offline ledger model: rejects unauthenticated and fabricated data, wrong environment, product, bundle or account',t=>{
 const {db,tx}=setup(t);
 for(const bad of [{verified:true}, {...tx(),signature:'a'.repeat(64)},tx({environment:'Production'}),tx({bundle:'other'}),tx({product:'coins500'}),tx({id:'123456'}),tx({kind:'pending'}),tx({account:'playerB'})]){
  assert.equal(db.apply(bad,'playerA'),'rejected');
 }
 assert.equal(db.balance('playerA'),0);
});
test('offline ledger model: client amount ignored and receipt binding cannot change',t=>{
 const {db,tx}=setup(t);
 assert.equal(db.apply(tx({amount:999999}),'playerA'),'granted');
 assert.equal(db.balance('playerA'),500);
 assert.equal(db.apply(tx({account:'playerB'}),'playerB'),'conflict');
 assert.equal(db.apply(tx({product:'model.coins2500'}),'playerA'),'conflict');
 assert.equal(db.balance('playerB'),0);assert.equal(db.balance('playerA'),500);
});
test('offline ledger model: simulated crash rolls back event AND receipt; retry grants once',t=>{
 const m=setup(t);
 assert.throws(()=>m.db.apply(m.tx(),'playerA',()=>{throw Error('interrupted')}));
 m.restart();assert.equal(m.db.balance('playerA'),0);
 assert.equal(m.db.apply(m.tx(),'playerA'),'granted');
 assert.equal(m.db.apply(m.tx(),'playerA'),'already-granted');assert.equal(m.db.balance('playerA'),500);
});
test('offline ledger model: refund before purchase creates tombstone, later credit rejected',t=>{
 const m=setup(t);
 assert.equal(m.db.apply(m.tx({kind:'refund'}),'playerA'),'refunded');
 m.restart();assert.equal(m.db.apply(m.tx(),'playerA'),'revoked');assert.equal(m.db.balance('playerA'),0);
 assert.equal(m.db.apply(m.tx({kind:'refund'}),'playerA'),'already-refunded');
});
test('offline ledger model: spending is idempotent and refund after spend cannot mint more',t=>{
 const m=setup(t);
 assert.equal(m.db.apply(m.tx(),'playerA'),'granted');
 assert.equal(m.db.modelSpend('playerA','action1',400),'spent');
 assert.equal(m.db.modelSpend('playerA','action1',400),'already-spent');
 assert.equal(m.db.modelSpend('playerA','action1',500),'conflict');
 assert.equal(m.db.modelSpend('playerA','action2',101),'insufficient');
 assert.equal(m.db.apply(m.tx({kind:'refund'}),'playerA'),'refunded');
 m.restart();assert.equal(m.db.balance('playerA'),-400);
 assert.equal(m.db.apply(m.tx({kind:'refund'}),'playerA'),'already-refunded');
 assert.equal(m.db.apply(m.tx(),'playerA'),'revoked');
 assert.equal(m.db.modelSpend('playerA','action3',1),'insufficient');
});
test('offline ledger model never bundled; native release safety guard remains',()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 assert.ok(assets.every(x=>!x.includes('test')&&!x.includes('ledger')));
 const swift=readFileSync(join(root,'ios/App/App/SceneDelegate.swift'),'utf8');
 assert.match(swift,/#if !DEBUG\s+#error/);
 assert.doesNotMatch(swift,/OFFLINE_MODEL|payment-ledger-model/);
 assert.doesNotMatch(readFileSync(join(root,'index.html'),'utf8'),/OFFLINE_MODEL|payment-ledger-model/);
});
