import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {Client} from 'pg';
import {sandboxConfiguration,openSandboxRuntime,sandboxSchema,SANDBOX_MARKER} from '../postgres-service/sandbox-runtime.mjs';
import {createPgLedgerLab} from '../postgres-service/ledger.mjs';
const base={NOVA_BACKEND_MODE:'sandbox-postgres-local',NOVA_BACKEND_ENV:'Sandbox',NOVA_SANDBOX_PG_PASSWORD:randomBytes(32).toString('hex')};
test('genuine sandbox startup requires explicit environment, separate credentials and official roots',()=>{
 assert.equal(sandboxConfiguration(base).httpPort,8787);
 for(const change of [{NODE_ENV:'production'},{NOVA_BACKEND_ENV:'Production'},{NOVA_BACKEND_MODE:'sandbox-local'},{NOVA_PG_REAL_TEST:'1'},{NOVA_PG_FIXTURE_PASSWORD:'test'},{NOVA_SANDBOX_PG_PASSWORD:'short'},{NOVA_SANDBOX_PG_PORT:'0'}])assert.throws(()=>sandboxConfiguration({...base,...change}));
 assert.match(sandboxSchema(),new RegExp(SANDBOX_MARKER));assert.doesNotMatch(sandboxSchema(),/sandbox-transaction-lab-v1|CREATE ROLE nova_fixture_runtime/);
 const noRoots=spawnSync(process.execPath,[new URL('../postgres-service/start-sandbox.mjs',import.meta.url).pathname],{env:{...base,PATH:process.env.PATH},encoding:'utf8'});
 assert.equal(noRoots.status,1);assert.match(noRoots.stderr,/startup refused/);
});
test('direct-login sandbox runtime rejects fixture markers and owner privileges, and preserves ledger', {skip:process.env.NOVA_PG_GENUINE_TEST!=='1'}, async t=>{
 // A separately provisioned disposable sandbox database, never use real account data.
 const env={...base,NOVA_SANDBOX_PG_PORT:process.env.NOVA_TEST_GENUINE_PORT||'5433',NOVA_SANDBOX_PG_PASSWORD:process.env.NOVA_TEST_GENUINE_RUNTIME_PASSWORD};
 const owner=new Client({host:'127.0.0.1',port:Number(env.NOVA_SANDBOX_PG_PORT),database:'nova_payment_sandbox',user:'nova_fixture',password:process.env.NOVA_PG_FIXTURE_PASSWORD});
 await owner.connect();t.after(()=>owner.end());
 const changeMarker=val=>owner.query("UPDATE nova_payment_lab.metadata SET value=$1 WHERE key='environment'",[val]);
 await changeMarker('sandbox-transaction-lab-v1');
 await assert.rejects(openSandboxRuntime(env),/Wrong Sandbox database marker/);
 await changeMarker(SANDBOX_MARKER);
 await owner.query('GRANT UPDATE ON nova_payment_lab.entries TO nova_sandbox_runtime');
 await assert.rejects(openSandboxRuntime(env),/Unsafe Sandbox runtime role/);
 await owner.query('REVOKE UPDATE ON nova_payment_lab.entries FROM nova_sandbox_runtime');
 const db=await openSandboxRuntime(env);t.after(()=>db.close());
 const reject=async()=>{throw Error('No genuine receipt supplied');};
 const v={transaction:reject,notification:reject};
 await assert.rejects(createPgLedgerLab(db,v),/cannot initialize schema/);
 const ledger=await createPgLedgerLab(db,v,{initialize:false});
 const a=await ledger.createAccount();assert.equal((await ledger.wallet(a.recoveryCredential)).paidCoins,0);
 await assert.rejects(ledger.purchase(a.recoveryCredential,'e30.YQ.fixture'),/No genuine receipt supplied/);
 assert.equal((await ledger.wallet(a.recoveryCredential)).paidCoins,0);
});
