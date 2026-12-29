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
// Apple-published SHA-256 fingerprints; a self-signed lookalike name is not trust.
// Apple Support 105116, Apple Root CA / G2 / G3. Rotation requires review.
const APPLE_ROOT_SHA256=new Set([
  'B0B1730ECBC7FF4505142C49F1295E6EDA6BCAED7E2C68C5BE91B5A11001F024',
  'C2B9B042DD57830E7D117DAC55AC8AE19407D38E41D88F3215BC3A890444A050',
  '63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179'
]);
export function loadAppleRoots(paths){
  if(typeof paths!=='string'||!paths.trim())throw Error('Provide official Apple PKI root certificate paths');
  return paths.split(',').map(path=>{
    const raw=readFileSync(path.trim());const cert=new X509Certificate(raw);
    if(!cert.ca||!cert.checkIssued(cert)||!cert.verify(cert.publicKey)||!APPLE_ROOT_SHA256.has(cert.fingerprint256.replaceAll(':','')) || Date.parse(cert.validFrom)>Date.now() || Date.parse(cert.validTo)<=Date.now())
      throw Error('Expected official Apple root CA certificate with an approved SHA-256 fingerprint');
    return cert.raw;
  });
}
