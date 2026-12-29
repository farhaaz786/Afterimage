import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {Worker} from 'node:worker_threads';
import {BUNDLE,CATALOG} from '../src/config.mjs';
import {openLedger} from '../src/ledger.mjs';
import {createHttpService} from '../src/http.mjs';

function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'nova-refunds-')),path=join(dir,'ledger.sqlite');
 let ledger=openLedger(path);const a=ledger.createAccount();
 const purchase={transactionId:'10000000000000000001',appAccountToken:a.appAccountToken,bundleId:BUNDLE,
  environment:'Sandbox',productId:Object.keys(CATALOG)[0],type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200};
 const refund=(percentage,date,overrides={})=>({...purchase,revocationDate:date,signedDate:date+1,
  revocationPercentage:percentage,revocationType:percentage===100000?'REFUND_FULL':'REFUND_PRORATED',...overrides});
 const note=(type,date,overrides={})=>({notificationUUID:randomUUID(),notificationType:type,signedDate:date,data:{bundleId:BUNDLE,environment:'Sandbox'},...overrides});
 t.after(()=>{ledger.close();rmSync(dir,{recursive:true,force:true})});
 return {a,path,purchase,refund,note,get ledger(){return ledger}, restart(){ledger.close();ledger=openLedger(path);},
  buy(){return ledger.submit(purchase,a.appAccountToken);},
  apply(p,date){return ledger.handleNotification(note('REFUND',date+2),refund(p,date));},
  reverse(date){return ledger.handleNotification(note('REFUND_REVERSED',date),{...purchase,signedDate:date-1});},
  wallet(){return ledger.snapshot(a.appAccountToken);},
  read(sql,...args){const d=new DatabaseSync(path);try{return d.prepare(sql).all(...args)}finally{d.close()}},
  row(){return this.read('SELECT credited_coins,refunded_coins,target_percentage FROM receipt_accounting WHERE receipt=?',purchase.transactionId)[0];}
 };
}
function amounts(m,balance,credited,refunded,percentage){
 assert.equal(m.wallet().paidCoins,balance);
 assert.deepEqual({...m.row()},{credited_coins:credited,refunded_coins:refunded,target_percentage:percentage});
 const sum=m.read('SELECT COALESCE(SUM(delta),0) AS n FROM entries WHERE account=?',m.a.appAccountToken)[0].n;
 assert.equal(m.wallet().paidCoins,Math.max(0,sum));
}
test('reproduction regression: 500 -> 250 after partial -> 0 after full; journal delta amounts',t=>{
 const m=setup(t);m.buy();amounts(m,500,500,0,0);
 assert.equal(m.apply(50000,250),'review-required');amounts(m,250,500,250,50000);
 assert.equal(m.apply(100000,350),'refunded');amounts(m,0,500,500,100000);
 assert.deepEqual(m.read('SELECT coin_delta FROM refund_events ORDER BY id').map(x=>x.coin_delta),[-250,-250]);
 assert.equal(m.wallet().underReview,true);
});
test('multiple proportional snapshots use absolute targets and floor fractional coins, not addition',t=>{
 const m=setup(t);m.buy();m.apply(15001,250);amounts(m,425,500,75,15001);
 m.apply(60001,350);amounts(m,200,500,300,60001);
 assert.equal(m.apply(40000,450),'review-required');amounts(m,200,500,300,60001);
 m.apply(100000,550);amounts(m,0,500,500,100000);
});
test('duplicate partial and full refund notifications, including different UUIDs and new signing times',t=>{
 const m=setup(t);m.buy();
 for(const [p,date,expected] of [[40000,250,300],[100000,350,0]]){
  const n=m.note('REFUND',date+2),r=m.refund(p,date);
  m.ledger.handleNotification(n,r);m.ledger.handleNotification(n,r);
  m.ledger.handleNotification(m.note('REFUND',date+5),{...r,signedDate:date+4});
  assert.equal(m.wallet().paidCoins,expected);
 }
 assert.deepEqual(m.read('SELECT coin_delta FROM refund_events ORDER BY id').map(x=>x.coin_delta),[-200,-300]);
});
test('partial reversal restores actual debit only; duplicate and later reversal cannot mint',t=>{
 const m=setup(t);m.buy();m.apply(40000,250);amounts(m,300,500,200,40000);
 const n=m.note('REFUND_REVERSED',350),r={...m.purchase,signedDate:349};
 m.ledger.handleNotification(n,r);amounts(m,500,500,0,0);
 m.ledger.handleNotification(n,r);m.reverse(450);amounts(m,500,500,0,0);
 m.apply(100000,550);amounts(m,0,500,500,100000);
 m.reverse(650);m.reverse(750);amounts(m,500,500,0,0);
 assert.deepEqual(m.read('SELECT coin_delta FROM refund_events ORDER BY id').map(x=>x.coin_delta),[-200,200,0,-500,500,0]);
});
test('out-of-order snapshots and old direct receipts cannot restore or over-debit coins',t=>{
 const m=setup(t);m.buy();m.apply(100000,350);amounts(m,0,500,500,100000);
 assert.equal(m.apply(50000,250),'stale');amounts(m,0,500,500,100000);
 m.reverse(450);assert.equal(m.apply(100000,350),'stale');
 m.ledger.submit(m.refund(50000,300),m.a.appAccountToken);amounts(m,500,500,0,0);
 m.apply(50000,550);amounts(m,250,500,250,50000);
 assert.equal(m.reverse(450),'stale');amounts(m,250,500,250,50000);
});
test('same-time conflicting refund and reversal cannot create extra coins',t=>{
 const m=setup(t);m.buy();m.apply(40000,250);
 m.apply(100000,250);amounts(m,0,500,500,100000);
 assert.equal(m.reverse(250),'stale');amounts(m,0,500,500,100000);
 assert.equal(m.apply(30000,250),'review-required');amounts(m,0,500,500,100000);
});
test('partial refund before purchase grants only remaining coins, once; full before purchase grants none',t=>{
 const m=setup(t);m.apply(40000,250);amounts(m,0,0,0,40000);
 m.buy();m.buy();amounts(m,300,500,200,40000);
 m.apply(100000,350);m.buy();amounts(m,0,500,500,100000);
});
test('refund after spending records entire effective debt and holds spending',t=>{
 const m=setup(t);m.buy();m.ledger.spend(m.a.appAccountToken,randomUUID(),'shield');
 m.apply(40000,250);amounts(m,0,500,200,40000);
 m.apply(100000,350);amounts(m,0,500,500,100000);
 assert.equal(m.read('SELECT SUM(delta) AS n FROM entries')[0].n,-450);
 assert.equal(m.wallet().underReview,true);
 assert.throws(()=>m.ledger.spend(m.a.appAccountToken,randomUUID(),'magnet'),/wallet-under-review/);
 m.reverse(450);amounts(m,50,500,0,0);
});
test('atomic refund rollback including accounting, event and notification; restart and retry',t=>{
 const m=setup(t);m.buy();m.apply(40000,250);
 const d=new DatabaseSync(m.path);
 d.exec("CREATE TRIGGER fail_refund BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'refund interruption'); END");
 const n=m.note('REFUND',352),r=m.refund(100000,350);
 assert.throws(()=>m.ledger.handleNotification(n,r),/refund interruption/);
 amounts(m,300,500,200,40000);assert.equal(m.read('SELECT COUNT(*) AS n FROM refund_events')[0].n,1);
 assert.equal(m.read('SELECT COUNT(*) AS n FROM notifications WHERE id=?',n.notificationUUID)[0].n,0);
 d.exec('DROP TRIGGER fail_refund');d.close();m.restart();
 assert.equal(m.ledger.handleNotification(n,r),'refunded');m.restart();
 m.ledger.handleNotification(n,r);amounts(m,0,500,500,100000);
});
test('independent worker connections concurrently process partial/full and duplicates',async t=>{
 const m=setup(t);m.buy();
 const cases=[[40000,250],[100000,350],[40000,250],[100000,350]];
 const moduleURL=new URL('../src/ledger.mjs',import.meta.url).href;
 const source=`const {workerData,parentPort}=require('node:worker_threads'); (async()=>{const {openLedger}=await import(workerData.moduleURL);const l=openLedger(workerData.path);try{parentPort.postMessage(l.handleNotification(workerData.note,workerData.receipt));}finally{l.close()}})().catch(e=>{throw e})`;
 await Promise.all(cases.map(([p,date])=>new Promise((resolve,reject)=>{
  const w=new Worker(source,{eval:true,workerData:{moduleURL,path:m.path,note:m.note('REFUND',date+2),receipt:m.refund(p,date)}});
  w.on('error',reject);w.on('exit',code=>code===0?resolve():reject(Error('worker exited '+code)));
 })));
 amounts(m,0,500,500,100000);
 assert.equal(m.read('SELECT SUM(coin_delta) AS n FROM refund_events')[0].n,-500);
});
test('invalid percentages, inconsistent full fields, unsupported types and malformed reversal never mint',t=>{
 const m=setup(t);m.buy();
 for(const r of [m.refund(-1,250),m.refund(100001,250),m.refund(50000,250,{revocationType:'REFUND_FULL'}),m.refund(50000,250,{revocationType:'FAMILY_REVOKE'})]){
  assert.equal(m.ledger.handleNotification(m.note('REFUND',252),r),'review-required');amounts(m,500,500,0,0);
 }
 m.apply(50000,350);
 assert.equal(m.ledger.handleNotification(m.note('REFUND_REVERSED',452),m.refund(50000,450)),'review-required');
 amounts(m,250,500,250,50000);
 for(const env of ['Production','Xcode','LocalTesting'])assert.throws(()=>m.ledger.handleNotification(m.note('REFUND',500),m.refund(100000,450,{environment:env})));
 assert.throws(()=>m.ledger.handleNotification(m.note('REFUND',500,{data:{bundleId:BUNDLE,environment:'Production'}}),m.refund(100000,450)));
 amounts(m,250,500,250,50000);
});
test('HTTP rejects unauthenticated notification signatures and mismatched nested signed data',async t=>{
 const m=setup(t);m.buy();
 const v={notification:async token=>{if(token==='bad.outer.token')throw Object.assign(Error('bad'),{status:1});
  return m.note('REFUND',352,{data:{bundleId:BUNDLE,environment:'Sandbox',signedTransactionInfo:token==='bad.inner.token'?'bad.tx.token':'prod.tx.token'}})},
  transaction:async token=>{if(token==='bad.tx.token')throw Object.assign(Error('bad'),{status:1});
    return m.refund(100000,350,{environment:'Production'});}};
 const server=createHttpService({ledger:m.ledger,verifier:v});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 for(const signedPayload of ['bad.outer.token','bad.inner.token','valid.outer.token']){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/v1/apple/notifications',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({signedPayload})});
  assert.equal(r.status,422);
 }amounts(m,500,500,0,0);
});
// Rebuild the historical schema shape using the original journal/receipt
// fields, without shipping vulnerable code or fabricating real purchases.
test('v1 compatibility: retain balances, journal, inventory and old notifications; verified replay repairs missed debit',t=>{
 const m=setup(t);m.buy();m.ledger.spend(m.a.appAccountToken,randomUUID(),'magnet');
 const n=m.note('REFUND',352),r=m.refund(100000,350),id=m.purchase.transactionId;
 const fingerprint=createHash('sha256').update(JSON.stringify(['REFUND',n.signedDate,id,r.productId,r.appAccountToken,r.revocationDate,r.revocationPercentage,r.revocationType])).digest('hex');
 const d=new DatabaseSync(m.path);
 d.exec("DROP TABLE refund_events; DROP TABLE receipt_accounting; DELETE FROM metadata WHERE key='refund-accounting'");
 d.prepare("UPDATE receipts SET blocked=1,life_time=350,life_kind='refund' WHERE id=?").run(id);
 d.prepare('INSERT INTO review VALUES(?,?,?,?)').run('partial:'+id+':250','refund-requires-reconciliation',id,m.a.appAccountToken);
 d.prepare('INSERT INTO notifications VALUES(?,?,?)').run(n.notificationUUID,fingerprint,'refunded');d.close();
 m.restart();amounts(m,300,500,0,null);
 assert.equal(m.wallet().inventory[0].count,1);assert.equal(m.wallet().underReview,true);
 assert.equal(m.ledger.authenticate(m.a.recoveryCredential),m.a.appAccountToken);
 assert.equal(m.ledger.handleNotification(n,r),'refunded');amounts(m,0,500,500,100000);
 m.restart();m.ledger.handleNotification(n,r);amounts(m,0,500,500,100000);
 assert.equal(m.read('SELECT COUNT(*) AS n FROM notifications')[0].n,1);
 assert.equal(m.read('SELECT COUNT(*) AS n FROM entries')[0].n,3);
});
test('v1 correctly refunded and reversed receipts preserve accounting through migration',t=>{
 const m=setup(t);m.buy();
 const d=new DatabaseSync(m.path),id=m.purchase.transactionId;
 d.exec("DROP TABLE refund_events; DROP TABLE receipt_accounting; DELETE FROM metadata WHERE key='refund-accounting'");
 d.prepare("UPDATE receipts SET blocked=1,life_time=350,life_kind='refund' WHERE id=?").run(id);
 d.prepare('INSERT INTO entries(account,event_key,delta) VALUES(?,?,-500)').run(m.a.appAccountToken,'refund:'+id+':350');d.close();
 m.restart();amounts(m,0,500,500,100000);m.reverse(450);amounts(m,500,500,0,0);
 m.restart();m.reverse(550);amounts(m,500,500,0,0);
});
test('process exits after durable refund but before acknowledgement; restart/retry preserves one debit',async t=>{
 const {spawnSync}=await import('node:child_process');
 const m=setup(t);m.buy();m.apply(40000,250);
 const n=m.note('REFUND',352),r=m.refund(100000,350),moduleURL=new URL('../src/ledger.mjs',import.meta.url).href;
 const source=`import {openLedger} from ${JSON.stringify(moduleURL)}; const l=openLedger(process.argv[1]);l.handleNotification(JSON.parse(process.argv[2]),JSON.parse(process.argv[3]));process.exit(17);`;
 const child=spawnSync(process.execPath,['--input-type=module','-e',source,m.path,JSON.stringify(n),JSON.stringify(r)],{encoding:'utf8'});
 assert.equal(child.status,17,child.stderr);m.restart();amounts(m,0,500,500,100000);
 m.ledger.handleNotification(n,r);amounts(m,0,500,500,100000);
 assert.equal(m.read('SELECT notification_id FROM refund_events WHERE percentage=100000')[0].notification_id,n.notificationUUID);
});
test('process termination with uncommitted journal entries is rolled back by SQLite on restart',async t=>{
 const {spawnSync}=await import('node:child_process');
 const m=setup(t);m.buy();m.apply(40000,250);
 const source=`import {DatabaseSync} from 'node:sqlite';const d=new DatabaseSync(process.argv[1]);d.exec('BEGIN IMMEDIATE');d.prepare('INSERT INTO entries(account,event_key,delta) VALUES(?,?,?)').run(process.argv[2],'uncommitted-refund',-300);d.prepare('UPDATE receipt_accounting SET refunded_coins=500,target_percentage=100000 WHERE receipt=?').run(process.argv[3]);process.exit(18);`;
 const child=spawnSync(process.execPath,['--input-type=module','-e',source,m.path,m.a.appAccountToken,m.purchase.transactionId],{encoding:'utf8'});
 assert.equal(child.status,18,child.stderr);m.restart();amounts(m,300,500,200,40000);
 m.apply(100000,350);amounts(m,0,500,500,100000);
});
test('v1 already reversed receipt migration retains original grant, debit and reversal, no extra credit',t=>{
 const m=setup(t);m.buy();
 const d=new DatabaseSync(m.path),id=m.purchase.transactionId;
 d.exec("DROP TABLE refund_events; DROP TABLE receipt_accounting; DELETE FROM metadata WHERE key='refund-accounting'");
 d.prepare("UPDATE receipts SET blocked=0,life_time=450,life_kind='reversal' WHERE id=?").run(id);
 d.prepare('INSERT INTO entries(account,event_key,delta) VALUES(?,?,-500)').run(m.a.appAccountToken,'refund:'+id+':350');
 d.prepare('INSERT INTO entries(account,event_key,delta) VALUES(?,?,500)').run(m.a.appAccountToken,'reversal:'+id+':450');d.close();
 m.restart();amounts(m,500,500,0,0);m.reverse(550);amounts(m,500,500,0,0);
 assert.equal(m.read('SELECT COUNT(*) AS n FROM entries')[0].n,3);
});

test('signed snapshot ordering rejects old outer snapshots and contradictory stale nested reversal',t=>{
 const m=setup(t);m.buy();
 const first=m.note('REFUND',400);
 m.ledger.handleNotification(first,m.refund(50000,250));amounts(m,250,500,250,50000);
 // The second notification has a later revocation time but an older snapshot.
 assert.equal(m.ledger.handleNotification(m.note('REFUND',350),m.refund(100000,300)),'stale');
 amounts(m,250,500,250,50000);
 assert.equal(m.ledger.handleNotification(m.note('REFUND_REVERSED',450),m.purchase),'review-required');
 amounts(m,250,500,250,50000);
 m.ledger.handleNotification(m.note('REFUND',500),m.refund(100000,480));amounts(m,0,500,500,100000);
 m.reverse(550);amounts(m,500,500,0,0);
});
