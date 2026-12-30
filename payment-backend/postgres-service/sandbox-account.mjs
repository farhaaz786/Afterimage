// Test-account creation by local operator; no HTTP endpoint. Output is sensitive.
import {openSandboxRuntime} from './sandbox-runtime.mjs';
import {createPgLedgerLab} from './ledger.mjs';
import {createAppleVerifier} from '../src/apple-verifier.mjs';
import {loadAppleRoots} from '../src/config.mjs';
import {writeFileSync} from 'node:fs';
process.umask(0o077);
try{
 const path=process.argv[2];if(!path)throw Error('Private output file required');
 const verifier=createAppleVerifier(loadAppleRoots(process.env.NOVA_SANDBOX_APPLE_ROOTS));
 const db=await openSandboxRuntime();
 try{
  const ledger=await createPgLedgerLab(db,verifier,{initialize:false});
  const account=await ledger.createAccount();
  // Exclusive private file, never echo a recovery credential; an existing path is refused.
  writeFileSync(path,JSON.stringify(account),{mode:0o600,flag:'wx'});
  console.log('Sandbox test account created in private file.');
 }finally{await db.close();}
}catch{console.error('Sandbox account creation refused. Check configuration and unique private output path.');process.exitCode=1;}
