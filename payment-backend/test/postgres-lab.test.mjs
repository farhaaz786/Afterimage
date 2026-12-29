import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {openLedger} from '../src/ledger.mjs';
import {BUNDLE,CATALOG} from '../src/config.mjs';
import {rehearseMigration} from '../postgres-lab/rehearse.mjs';
const setup=async t=>{
 const dir=mkdtempSync(join(tmpdir(),'nova-pg-lab-')),file=join(dir,'ledger.sqlite'),l=openLedger(file),pg=new PGlite();
 t.after(async()=>{l.close();await pg.close();rmSync(dir,{recursive:true,force:true});});
 const a=l.createAccount(),b=l.createAccount(),r={transactionId:'10000000000000000001',appAccountToken:a.appAccountToken,bundleId:BUNDLE,environment:'Sandbox',productId:Object.keys(CATALOG)[0],type:'Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:100,signedDate:200};
 l.submit(r,a.appAccountToken);l.spend(a.appAccountToken,randomUUID(),'magnet');
 l.handleNotification({notificationUUID:randomUUID(),notificationType:'REFUND',signedDate:300,data:{bundleId:BUNDLE,environment:'Sandbox'}},{...r,revocationDate:250,signedDate:280,revocationType:'REFUND_FULL',revocationPercentage:100000});
 return {file,l,pg,a,b};
};
test('PostgreSQL rehearsal preserves exact ledger, deficit, transaction IDs, inventory and excludes credentials',async t=>{
 const {file,pg,a,b}=await setup(t);
 await assert.rejects(rehearseMigration(file,{transaction(){throw Error('should never connect');}}),/remote database prohibited/);
 assert.deepEqual(await rehearseMigration(file,pg),{accounts:2,receipts:1,entries:3,refundEvents:1,orders:1});
 const wallets=(await pg.query('SELECT id,balance::text AS balance FROM nova_sandbox_shadow.wallet_totals ORDER BY id')).rows;
 assert.equal(wallets.find(w=>w.id===a.appAccountToken).balance,'-200');
 assert.equal(wallets.find(w=>w.id===b.appAccountToken).balance,'0');
 assert.equal((await pg.query('SELECT id FROM nova_sandbox_shadow.receipts')).rows[0].id,'10000000000000000001');
 assert.equal((await pg.query('SELECT count FROM nova_sandbox_shadow.inventory')).rows[0].count,1);
 assert.deepEqual((await pg.query("SELECT column_name FROM information_schema.columns WHERE table_schema='nova_sandbox_shadow' AND table_name='accounts'")).rows,[{column_name:'id'}]);
 await assert.rejects(rehearseMigration(file,pg),/already exists/);
 assert.equal((await pg.query('SELECT count(*)::int AS n FROM nova_sandbox_shadow.entries')).rows[0].n,3);
});
test('PostgreSQL refuses corrupt financial accounting before import',async t=>{
 const {file,pg}=await setup(t);
 const db=new DatabaseSync(file);db.exec('UPDATE receipt_accounting SET refunded_coins=0');db.close();
 await assert.rejects(rehearseMigration(file,pg),/accounting mismatch/);
 assert.equal((await pg.query("SELECT count(*)::int AS n FROM information_schema.schemata WHERE schema_name='nova_sandbox_shadow'")).rows[0].n,0);
});
test('PostgreSQL import fails atomically on invalid stock and price, no partial schema',async t=>{
 const {file,pg}=await setup(t);
 const db=new DatabaseSync(file);db.exec("UPDATE orders SET price=1");db.close();
 await assert.rejects(rehearseMigration(file,pg),/check constraint/);
 assert.equal((await pg.query("SELECT count(*)::int AS n FROM information_schema.schemata WHERE schema_name='nova_sandbox_shadow'")).rows[0].n,0);
});
