// One-time local sandbox schema provisioning; never overwrites an existing schema.
import {Client} from 'pg';
import {sandboxConfiguration,sandboxSchema} from './sandbox-runtime.mjs';
try{
 const config=sandboxConfiguration();
 const user=process.env.NOVA_SANDBOX_PG_OWNER;
 const credential=process.env.NOVA_SANDBOX_PG_OWNER_PASSWORD;
 if(!/^[a-z][a-z0-9_]{0,62}$/.test(user||'')||user==='nova_sandbox_runtime'||typeof credential!=='string'||credential.length<24||credential===config.credential)throw Error('Separate local owner credentials required');
 const client=new Client({host:'127.0.0.1',port:config.port,database:'nova_payment_sandbox',user,password:credential,connectionTimeoutMillis:5000});
 await client.connect();
 try{
  await client.query('BEGIN');
  const {rows:[r]}=await client.query("SELECT current_database() AS db,current_user AS usr, to_regnamespace('nova_payment_lab') AS existing, (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()) AS owner");
  if(r.db!=='nova_payment_sandbox'||r.usr!==user||r.owner!==user||r.existing!==null)throw Error('Refusing nonempty or non-owner sandbox database');
  const {rows:[role]}=await client.query("SELECT rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='nova_sandbox_runtime'");
  if(!role?.rolcanlogin||role.rolsuper||role.rolcreatedb||role.rolcreaterole||role.rolreplication||role.rolbypassrls)throw Error('Restricted runtime role required');
  await client.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC; REVOKE ALL ON DATABASE nova_payment_sandbox FROM PUBLIC; GRANT CONNECT ON DATABASE nova_payment_sandbox TO nova_sandbox_runtime;');
  await client.query(sandboxSchema());
  await client.query('COMMIT');console.log('Initialized dedicated Apple Sandbox database.');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{await client.end();}
}catch{console.error('Sandbox database initialization refused; existing data not overwritten.');process.exitCode=1;}
