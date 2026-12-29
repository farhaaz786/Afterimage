import {SignedDataVerifier,Environment} from '@apple/app-store-server-library';
import {BUNDLE} from './config.mjs';
export function createAppleVerifier(roots){
  if(!Array.isArray(roots)||roots.length===0||roots.some(r=>!Buffer.isBuffer(r)))throw Error('Trusted Apple DER roots required');
  // Only Apple's official verifier, with revocation/online validity checks enabled.
  // Never decode a token without verification or use Xcode/LocalTesting environment.
  const verifier=new SignedDataVerifier(roots,true,Environment.SANDBOX,BUNDLE);
  return {
    transaction:jws=>verifier.verifyAndDecodeTransaction(jws),
    notification:jws=>verifier.verifyAndDecodeNotification(jws)
  };
}
