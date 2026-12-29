import {createRemoteJWKSet,jwtVerify} from 'jose';
import {BUNDLE} from './config.mjs';
const issuer='https://appleid.apple.com';
// Only the test runner may inject a key resolver. start.mjs uses the fixed
// Apple-hosted JWKS, never a URL or key supplied by a client.
export function identityVerifierForKeys(keys){
  return async token=>{
    const {payload}=await jwtVerify(token,keys,{issuer,audience:BUNDLE,algorithms:['RS256'],
      requiredClaims:['iss','sub','aud','exp','iat','nonce'],maxTokenAge:'5m',clockTolerance:5});
    if(typeof payload.sub!=='string'||!payload.sub||payload.sub.length>255||
      typeof payload.nonce!=='string'||!(/^[a-f0-9]{64}$/.test(payload.nonce)))throw Error('Invalid identity');
    return {sub:payload.sub,nonce:payload.nonce};
  };
}
export function createAppleIdentityVerifier(){
  return identityVerifierForKeys(createRemoteJWKSet(new URL(issuer+'/auth/keys'),{timeoutDuration:5000}));
}
