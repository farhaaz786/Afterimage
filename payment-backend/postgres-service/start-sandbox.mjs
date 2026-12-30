// Main entry point for genuine local Apple Sandbox; never test-receipt fixtures.
import {sandboxConfiguration,openSandboxRuntime} from './sandbox-runtime.mjs';
import {loadAppleRoots} from '../src/config.mjs';
import {createAppleVerifier} from '../src/apple-verifier.mjs';
import {createPgLedgerLab} from './ledger.mjs';
import {createPgFixtureHttpService} from './http.mjs';
process.umask(0o077);
try{
 const config=sandboxConfiguration();
 const verifier=createAppleVerifier(loadAppleRoots(process.env.NOVA_SANDBOX_APPLE_ROOTS));
 const db=await openSandboxRuntime();
 try{
  const ledger=await createPgLedgerLab(db,verifier,{initialize:false});
  const server=createPgFixtureHttpService({ledger,serviceName:'apple-sandbox-postgres-local'});
  server.on('error',async()=>{console.error('Sandbox listener unavailable');await db.close();process.exitCode=1;});
  server.listen(config.httpPort,'127.0.0.1',()=>console.log('Apple Sandbox PostgreSQL loopback service ready'));
  for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>server.close(()=>db.close()));
 }catch(error){await db.close();throw error;}
}catch{console.error('Sandbox startup refused: inspect local mode, approved Apple roots and least-privilege database setup.');process.exitCode=1;}
