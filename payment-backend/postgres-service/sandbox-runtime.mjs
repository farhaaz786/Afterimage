// Genuine Apple Sandbox local runtime only. Distinct database and role; no remote host.
import {Pool} from 'pg';
import {readFileSync} from 'node:fs';
export const SANDBOX_MARKER='sandbox-apple-local-v1';
const allowed=new WeakSet();
export const isSandboxRuntime=db=>allowed.has(db);
export function sandboxConfiguration(env=process.env){
 if(env.NOVA_BACKEND_MODE!=='sandbox-postgres-local'||env.NOVA_BACKEND_ENV!=='Sandbox'||env.NODE_ENV==='production')throw Error('Explicit local Apple Sandbox mode required');
 if(env.NOVA_PG_REAL_TEST||env.NOVA_PG_RESTART_TEST||env.NOVA_PG_OPS_REAL||env.NOVA_PG_FIXTURE_PASSWORD)throw Error('Fixture configuration cannot be used for genuine Sandbox');
 const port=Number(env.NOVA_SANDBOX_PG_PORT||5432),httpPort=Number(env.NOVA_SANDBOX_PORT||8787);
 if(!Number.isInteger(port)||port<1024||port>65535||!Number.isInteger(httpPort)||httpPort<1024||httpPort>65535)throw Error('Invalid loopback ports');
 const credential=env.NOVA_SANDBOX_PG_PASSWORD;
 if(typeof credential!=='string'||credential.length<24||credential.includes('fixture'))throw Error('Dedicated Sandbox database credential required');
 return {port,httpPort,credential};
}
// Provisioning never runs on application startup. Executed once by separate local owner.
export const sandboxSchema=()=>{
 const sql=readFileSync(new URL('./schema.sql',import.meta.url),'utf8').replace('sandbox-transaction-lab-v1',SANDBOX_MARKER);
 const grants=readFileSync(new URL('./fixture-role.sql',import.meta.url),'utf8').replace(/^CREATE ROLE[^;]+;\s*/m,'').replaceAll('nova_fixture_runtime','nova_sandbox_runtime');
 return sql+'\n'+grants;
};
export async function openSandboxRuntime(env=process.env){
 const config=sandboxConfiguration(env);
 const pool=new Pool({host:'127.0.0.1',port:config.port,database:'nova_payment_sandbox',user:'nova_sandbox_runtime',password:config.credential,max:4,connectionTimeoutMillis:5000,statement_timeout:10000,idle_in_transaction_session_timeout:10000,application_name:'nova-apple-sandbox-local'});
 // Prevent idle socket errors from becoming an unhandled process exception.
 pool.on('error',()=>{});
 try{
  const {rows:[r]}=await pool.query(`SELECT current_user AS usr,current_database() AS db,
   rolsuper,rolcreaterole,rolcreatedb,rolbypassrls,rolreplication,
   (SELECT count(*)::int FROM pg_auth_members WHERE member=pg_roles.oid) AS memberships,
   has_database_privilege(current_user,current_database(),'CREATE') AS dbcreate,
   has_schema_privilege(current_user,'nova_payment_lab','CREATE') AS schemacreate,
   has_schema_privilege(current_user,'public','CREATE') AS publiccreate,
   has_table_privilege(current_user,'nova_payment_lab.entries','UPDATE,DELETE,TRUNCATE') AS journalrewrite
   FROM pg_roles WHERE rolname=current_user`);
  if(r?.usr!=='nova_sandbox_runtime'||r.db!=='nova_payment_sandbox'||r.rolsuper||r.rolcreaterole||r.rolcreatedb||r.rolbypassrls||r.rolreplication||r.memberships||r.dbcreate||r.schemacreate||r.publiccreate||r.journalrewrite)throw Error('Unsafe Sandbox runtime role');
  const {rows:[m]}=await pool.query("SELECT value FROM nova_payment_lab.metadata WHERE key='environment'");
  if(m?.value!==SANDBOX_MARKER)throw Error('Wrong Sandbox database marker');
 }catch(error){await pool.end();throw error;}
 const adapter={
  async transaction(fn){
   const client=await pool.connect();let bad=false;
   try{
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    const value=await fn({query:(s,p)=>client.query(s,p),exec:s=>client.query(s)});
    await client.query('COMMIT');return value;
   }catch(error){try{await client.query('ROLLBACK');}catch{bad=true;}throw error;}finally{client.release(bad);}
  },
  close:()=>pool.end()
 };
 allowed.add(adapter);return adapter;
}
