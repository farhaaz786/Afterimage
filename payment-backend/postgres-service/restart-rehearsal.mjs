// Dedicated disposable PostgreSQL crash/restart rehearsal. Not a deployment tool.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFileSync,readFileSync,unlinkSync} from 'node:fs';
import {Client} from 'pg';
import {BUNDLE,CATALOG} from '../src/config.mjs';
import {createPgLedgerLab} from './ledger.mjs';
import {realPostgresFixture} from './test-adapter.mjs';
if(process.env.NOVA_PG_REAL_TEST!=='1'||process.env.NOVA_PG_RESTART_TEST!=='1')throw Error('Explicit disposable crash test required');
const [phase,path]=process.argv.slice(2);
if(!path||!['seed','verify'].includes(phase))throw Error('Use seed or verify with a private temporary state path');
const purchaseJws='e30.cHVyY2hhc2U.fixture',refundJws='e30.cmVmdW5k.fixture',revokedJws='e30.cmV2b2tlZA.fixture';
const fixture=state=>{
 const receipt={transactionId:'987654321000000001',appAccountToken:state.id,bundleId:BUNDLE,environment:'Sandbox',productId:Object.keys(CATALOG)[0],type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200};
 const event={notificationType:'REFUND',notificationUUID:state.notice,signedDate:401,data:{bundleId:BUNDLE,environment:'Sandbox',signedTransactionInfo:revokedJws}};
 return {transaction:async j=>{if(j===purchaseJws)return receipt;if(j===revokedJws)return {...receipt,revocationDate:399,signedDate:400,revocationPercentage:100000,revocationType:'REFUND_FULL'};throw Error('not a fixture');},notification:async j=>{if(j!==refundJws)throw Error('not a fixture');return event;}};
};
if(phase==='seed'){
 // Concurrency suite has already created the isolated schema.
 const db=await realPostgresFixture({resume:true}),state={id:null,notice:randomUUID(),token:null,action:randomUUID()};
 const ledger=await createPgLedgerLab(db,fixture(state),{initialize:false});
 const account=await ledger.createAccount();state.id=account.appAccountToken;state.token=account.recoveryCredential;
 // Recreate verifier with populated account binding.
 const l=await createPgLedgerLab(db,fixture(state),{initialize:false});
 assert.equal((await l.purchase(state.token,purchaseJws)).result,'granted');
 assert.equal((await l.spend(state.token,state.action,'magnet')).wallet.paidCoins,300);
 const c=new Client({host:'127.0.0.1',port:Number(process.env.NOVA_PG_TEST_PORT||5433),database:'nova_payment_fixture',user:'nova_fixture',password:process.env.NOVA_PG_FIXTURE_PASSWORD});
 await c.connect();
 await c.query('BEGIN');
 // Emulate a refund transaction interrupted after journalling and before commit.
 await c.query("INSERT INTO nova_payment_lab.entries(account,event_key,delta) VALUES($1,'restart-uncommitted',-500)",[state.id]);
 await c.query("UPDATE nova_payment_lab.receipt_accounting SET refunded_coins=500,target_percentage=100000 WHERE receipt='987654321000000001'");
 state.postmaster=(await c.query('SELECT pg_postmaster_start_time()::text AS stamp')).rows[0].stamp;
 await db.close();
 // Exclusive file creation, private fixture credential only. Never log or upload it.
 writeFileSync(path,JSON.stringify(state),{mode:0o600,flag:'wx'});
 console.log('Committed purchase and spend; uncommitted refund ready for database crash.');
 let timer;
 await new Promise((resolve,reject)=>{
  timer=setTimeout(()=>reject(Error('Database was not stopped')),60000);
  c.once('error',resolve);c.once('end',resolve);
 }).finally(()=>clearTimeout(timer));
 await c.end().catch(()=>{});
}else{
 const state=JSON.parse(readFileSync(path,'utf8')),db=await realPostgresFixture({resume:true});
 try{
  const l=await createPgLedgerLab(db,fixture(state),{initialize:false});
  await db.transaction(async tx=>{
   assert.notEqual((await tx.query('SELECT pg_postmaster_start_time()::text AS stamp')).rows[0].stamp,state.postmaster,'Database must actually restart');
   assert.equal((await tx.query("SELECT COUNT(*)::int AS n FROM nova_payment_lab.entries WHERE event_key='restart-uncommitted'")).rows[0].n,0);
   assert.equal((await tx.query("SELECT refunded_coins FROM nova_payment_lab.receipt_accounting WHERE receipt='987654321000000001'")).rows[0].refunded_coins,0);
  });
  assert.equal((await l.wallet(state.token)).paidCoins,300);
  assert.equal((await l.purchase(state.token,purchaseJws)).result,'already-granted');
  assert.equal((await l.spend(state.token,state.action,'magnet')).result,'already-spent');
  assert.equal(await l.notification(refundJws),'refunded');
  assert.equal(await l.notification(refundJws),'refunded');
  assert.equal((await l.wallet(state.token)).paidCoins,0);
  await db.transaction(async tx=>{
   const r=await tx.query("SELECT credited_coins,refunded_coins FROM nova_payment_lab.receipt_accounting WHERE receipt='987654321000000001'");
   assert.deepEqual(r.rows[0],{credited_coins:500,refunded_coins:500});
   assert.equal((await tx.query('SELECT balance::text AS n FROM nova_payment_lab.wallet_totals WHERE id=$1',[state.id])).rows[0].n,'-200');
  });
  console.log('PASS: actual PostgreSQL restart, committed journal retained, uncommitted refund rolled back, replay grants/spends/refunds exactly once.');
 }finally{await db.close();unlinkSync(path);}
}
