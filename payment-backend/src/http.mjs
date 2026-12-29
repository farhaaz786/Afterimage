import {createServer} from 'node:http';
import {VerificationStatus} from '@apple/app-store-server-library';
import {Rejected} from './ledger.mjs';
const MAX_BODY=128*1024;
const jws=s=>typeof s==='string'&&s.length<=120000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(s);
function send(res,status,payload){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Connection':'close'});
  res.end(JSON.stringify(payload));
}
async function body(req,fields){
  if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type']||''))throw new Rejected('json-required',415);
  if(Number(req.headers['content-length'])>MAX_BODY)throw new Rejected('too-large',413);
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)throw new Rejected('too-large',413);chunks.push(chunk);}
  let value;
  try{value=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new Rejected('invalid-json',400);}
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==fields.length||!fields.every(k=>Object.hasOwn(value,k)))throw new Rejected('invalid-fields',400);
  return value;
}
export function createHttpService({ledger,verifier,identityVerifier=null}){
  let verifying=0;
  async function verify(kind,value){
    if(!jws(value))throw new Rejected('invalid-signed-payload',400);
    if(verifying>=4)throw new Rejected('verification-busy',503);
    verifying++;
    try{return await verifier[kind](value);}
    catch(error){
      if([VerificationStatus.RETRYABLE_VERIFICATION_FAILURE,VerificationStatus.FAILURE].includes(error?.status)||error?.status==null)
        throw new Rejected('verification-unavailable',503);
      throw new Rejected('signature-rejected',422);
    }finally{verifying--;}
  }
  return createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
    try{
      // This development service intentionally has no remote or browser access,
      // no CORS, no admin/user-creation HTTP route, and no production mode.
      if(!/^127\.0\.0\.1(?::\d{1,5})?$/.test(req.headers.host||'')||req.headers.origin||
        !['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))
        throw new Rejected('loopback-only',403);
      if(req.method==='GET'&&req.url==='/health')return send(res,200,{service:'sandbox-local',production:false});
      if(req.method==='POST'&&req.url==='/v1/apple/notifications'){
        const {signedPayload}=await body(req,['signedPayload']);
        const note=await verify('notification',signedPayload);
        const t=note.data?.signedTransactionInfo?await verify('transaction',note.data.signedTransactionInfo):null;
        const result=ledger.handleNotification(note,t);
        return send(res,200,{result});
      }
      if(identityVerifier&&req.method==='POST'&&req.url==='/v1/auth/challenge'){
        await body(req,[]);return send(res,200,ledger.challenge());
      }
      if(identityVerifier&&req.method==='POST'&&req.url==='/v1/auth/apple'){
        const {challengeId,identityToken}=await body(req,['challengeId','identityToken']);
        if(!jws(identityToken))throw new Rejected('invalid-identity-token',400);
        if(verifying>=4)throw new Rejected('verification-busy',503);
        verifying++;
        let identity;
        try{identity=await identityVerifier(identityToken);}
        catch{throw new Rejected('identity-verification-failed',401);}
        finally{verifying--;}
        return send(res,200,ledger.identitySession(challengeId,identity));
      }
      const bearer=/^Bearer ([\w-]{43})$/.exec(req.headers.authorization||'')?.[1];
      const account=ledger.authenticate(bearer);
      if(!account)throw new Rejected('authentication-required',401);
      if(req.method==='POST'&&req.url==='/v1/auth/logout'){
        await body(req,[]);
        if(!ledger.revokeSession(bearer,account))throw new Rejected('identity-session-required',409);
        return send(res,200,{result:'signed-out'});
      }
      if(req.method==='GET'&&req.url==='/v1/wallet') return send(res,200,ledger.snapshot(account));
      if(req.method==='POST'&&req.url==='/v1/purchases'){
        const {signedTransaction}=await body(req,['signedTransaction']);
        const t=await verify('transaction',signedTransaction);
        if(ledger.authenticate(bearer)!==account)throw new Rejected('authentication-required',401);
        const result=ledger.submit(t,account);
        // A native client can finish only a receipt that the durable ledger
        // has granted to this exact account. Review/revocation is NOT delivery.
        const ack=['granted','already-granted'].includes(result.result)&&!result.wallet.underReview
          ?{transactionId:t.transactionId,productId:t.productId,appAccountToken:account,environment:'Sandbox'}:null;
        return send(res,200,{...result,ack});
      }
      if(req.method==='POST'&&req.url==='/v1/spend'){
        const {actionId,item}=await body(req,['actionId','item']);
        if(ledger.authenticate(bearer)!==account)throw new Rejected('authentication-required',401);
        return send(res,200,ledger.spend(account,actionId,item));
      }
      throw new Rejected('not-found',404);
    }catch(error){
      // No receipt, credentials, stack trace, or personal data sent or logged.
      if(!res.headersSent&&!res.destroyed)send(res,error instanceof Rejected?error.status:503,{error:error instanceof Rejected?error.code:'service-unavailable'});
    }
  });
}
