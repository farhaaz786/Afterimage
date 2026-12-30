// Explicitly disposable loopback test database only. No production URL support.
import {Pool} from 'pg';
import {PGlite} from '@electric-sql/pglite';
const approved=new WeakSet();
export const isLabAdapter=db=>db instanceof PGlite||approved.has(db);
export async function realPostgresFixture({resume=false,runtime=false,restoreTarget=false}={}){
 if(restoreTarget&&(resume||runtime||process.env.NOVA_PG_OPS_REAL!=='1'))throw Error('Explicit empty restore target required');
 if(runtime&&!resume)throw Error('Runtime role requires initialized fixture');
 if(process.env.NOVA_PG_REAL_TEST!=='1')throw Error('Explicit local PostgreSQL test required');
 const port=Number(process.env.NOVA_PG_TEST_PORT||5433);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid test port');
 const fixturePassword=process.env.NOVA_PG_FIXTURE_PASSWORD;
 if(typeof fixturePassword!=='string'||!fixturePassword)throw Error('Disposable fixture password required');
 const database=restoreTarget?'nova_payment_restore_fixture':'nova_payment_fixture';
 const pool=new Pool({host:'127.0.0.1',port,database,user:'nova_fixture',password:fixturePassword,max:4,connectionTimeoutMillis:5000,application_name:'nova-disposable-fixture'});
 let checked;
 try{checked=await pool.query("SELECT current_database() AS db, current_user AS usr, to_regnamespace('nova_payment_lab') AS existing");}
 catch(e){await pool.end();throw e;}
 if(checked.rows[0].db!==database||checked.rows[0].usr!=='nova_fixture'||(!resume&&checked.rows[0].existing!==null)){await pool.end();throw Error('Refusing non-fixture or nonempty database');}
 if(resume){
  try{
   if(process.env.NOVA_PG_RESTART_TEST!=='1'||!checked.rows[0].existing)throw Error('Explicit restart fixture required');
   const marker=await pool.query("SELECT value FROM nova_payment_lab.metadata WHERE key='environment'");
   if(marker.rows[0]?.value!=='sandbox-transaction-lab-v1')throw Error('Wrong restart fixture environment');
  }catch(e){await pool.end();throw e;}
 }
 const adapter={
  async transaction(fn){
   const c=await pool.connect();try{
    await c.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    if(runtime)await c.query('SET LOCAL ROLE nova_fixture_runtime');
    const value=await fn({query:(s,p)=>c.query(s,p),exec:s=>c.query(s)});
    await c.query('COMMIT');return value;
   }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
  },
  close:()=>pool.end()
 };
 approved.add(adapter);return adapter;
}
