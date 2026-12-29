import {readFileSync, mkdirSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {X509Certificate} from 'node:crypto';
export const BUNDLE='com.farhaaz.novastreak';
export const ENVIRONMENT='Sandbox';
// IDs are reserved design examples, not registered products or real prices.
export const CATALOG=Object.freeze({
  [BUNDLE+'.sandbox.coins500']:500,
  [BUNDLE+'.sandbox.coins2500']:2500
});
export function configuration(env=process.env){
  if(env.NOVA_BACKEND_MODE!=='sandbox-local') throw Error('Explicit sandbox-local mode required; production prohibited');
  if(env.NODE_ENV==='production'||env.NOVA_BACKEND_ENV&&env.NOVA_BACKEND_ENV!==ENVIRONMENT) throw Error('Production prohibited');
  const db=resolve(env.NOVA_SANDBOX_DB||'state/sandbox.sqlite');
  const port=Number(env.NOVA_SANDBOX_PORT||'8787');
  if(!Number.isInteger(port)||port<0||port>65535)throw Error('Invalid port');
  mkdirSync(dirname(db),{recursive:true,mode:0o700});
  return {db,port};
}
export function loadAppleRoots(paths){
  if(typeof paths!=='string'||!paths.trim())throw Error('Provide official Apple PKI root certificate paths');
  return paths.split(',').map(path=>{
    const raw=readFileSync(path.trim());const cert=new X509Certificate(raw);
    if(!cert.ca||!cert.checkIssued(cert)||!cert.verify(cert.publicKey)||!cert.subject.includes('Apple Root CA'))
      throw Error('Expected official Apple root CA certificate; verify its fingerprint independently');
    return cert.raw;
  });
}
