// CI only, against its disposable loopback cluster. Creates isolated names,
// never drops or overwrites an existing database or role.
import {Client} from 'pg';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
if(process.env.NOVA_PG_REAL_TEST!=='1'||!process.env.NOVA_PG_FIXTURE_PASSWORD)throw Error('Explicit disposable PostgreSQL fixture required');
const port=Number(process.env.NOVA_PG_TEST_PORT||5433);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid fixture port');
const owner=new Client({host:'127.0.0.1',port,database:'nova_payment_fixture',user:'nova_fixture',password:process.env.NOVA_PG_FIXTURE_PASSWORD});
const runtime= randomBytes(32).toString('hex');
await owner.connect();
try{
 const {rows:[check]}=await owner.query('SELECT current_database() AS db,current_user AS usr');
 if(check.db!=='nova_payment_fixture'||check.usr!=='nova_fixture')throw Error('Wrong fixture');
 // Credential is generated hex and never printed; no input is interpolated.
 await owner.query("CREATE ROLE nova_sandbox_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD '"+runtime+"'");
 await owner.query('CREATE DATABASE nova_payment_sandbox OWNER nova_fixture');
}finally{await owner.end();}
const sandboxEnv={PATH:process.env.PATH,NOVA_BACKEND_MODE:'sandbox-postgres-local',NOVA_BACKEND_ENV:'Sandbox',NOVA_SANDBOX_PG_PORT:String(port),NOVA_SANDBOX_PG_PASSWORD:runtime,NOVA_SANDBOX_PG_OWNER:'nova_fixture',NOVA_SANDBOX_PG_OWNER_PASSWORD:process.env.NOVA_PG_FIXTURE_PASSWORD};
const provision=spawnSync(process.execPath,[new URL('../postgres-service/provision-sandbox.mjs',import.meta.url).pathname],{env:sandboxEnv,stdio:'inherit'});
if(provision.status!==0)throw Error('Sandbox provisioning rehearsal failed');
const repeat=spawnSync(process.execPath,[new URL('../postgres-service/provision-sandbox.mjs',import.meta.url).pathname],{env:sandboxEnv,stdio:'inherit'});
if(repeat.status!==1)throw Error('Existing schema should be refused');
const run=spawnSync(process.execPath,['--test',new URL('./postgres-sandbox-runtime.test.mjs',import.meta.url).pathname],{env:{PATH:process.env.PATH,NOVA_PG_GENUINE_TEST:'1',NOVA_TEST_GENUINE_PORT:String(port),NOVA_TEST_GENUINE_RUNTIME_PASSWORD:runtime,NOVA_PG_FIXTURE_PASSWORD:process.env.NOVA_PG_FIXTURE_PASSWORD},stdio:'inherit'});
if(run.status!==0)throw Error('Sandbox integration rehearsal failed');
