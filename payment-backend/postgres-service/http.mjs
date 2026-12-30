// Isolated loopback-only sandbox HTTP protocol. No deployment entry point.
import {createServer} from 'node:http';
import {Rejected} from '../src/ledger.mjs';
const MAX_BODY=128*1024;
const send=(res,status,value)=>{
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Connection':'close'});
 res.end(JSON.stringify(value));
};
async function body(req,fields){
 if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type']||''))throw new Rejected('json-required',415);
 if(Number(req.headers['content-length'])>MAX_BODY)throw new Rejected('too-large',413);
 const parts=[];let n=0;
 for await(const chunk of req){n+=chunk.length;if(n>MAX_BODY)throw new Rejected('too-large',413);parts.push(chunk);}
 let value;try{value=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw new Rejected('invalid-json',400);}
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==fields.length||!fields.every(k=>Object.hasOwn(value,k)))throw new Rejected('invalid-fields',400);
 return value;
}
export function createPgFixtureHttpService({ledger,serviceName='sandbox-postgres-fixture'}){
 let busy=0;
 return createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  let reserved=false;
  try{
   if(!/^127\.0\.0\.1(?::\d{1,5})?$/.test(req.headers.host||'')||req.headers.origin||
    !['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))throw new Rejected('loopback-only',403);
   if(busy>=4)throw new Rejected('service-busy',503);
   busy++;reserved=true;
   if(req.method==='GET'&&req.url==='/health')return send(res,200,{service:serviceName,production:false});
   if(req.method==='POST'&&req.url==='/v1/apple/notifications'){
    const v=await body(req,['signedPayload']);return send(res,200,{result:await ledger.notification(v.signedPayload)});
   }
   if(req.method==='POST'&&req.url==='/v1/auth/challenge'){await body(req,[]);return send(res,200,await ledger.challenge());}
   if(req.method==='POST'&&req.url==='/v1/auth/apple'){
    const v=await body(req,['challengeId','identityToken']);return send(res,200,await ledger.login(v.challengeId,v.identityToken));
   }
   const token=/^Bearer ([\w-]{43})$/.exec(req.headers.authorization||'')?.[1];
   if(!token)throw new Rejected('authentication-required',401);
   if(req.method==='GET'&&req.url==='/v1/wallet')return send(res,200,await ledger.wallet(token));
   if(req.method==='POST'&&req.url==='/v1/auth/logout'){await body(req,[]);return send(res,200,await ledger.logout(token));}
   if(req.method==='POST'&&req.url==='/v1/purchases'){
    const v=await body(req,['signedTransaction']);return send(res,200,await ledger.purchase(token,v.signedTransaction));
   }
   if(req.method==='POST'&&req.url==='/v1/spend'){
    const v=await body(req,['actionId','item']);return send(res,200,await ledger.spend(token,v.actionId,v.item));
   }
   throw new Rejected('not-found',404);
  }catch(error){
   if(!res.headersSent&&!res.destroyed)send(res,error instanceof Rejected?error.status:503,{error:error instanceof Rejected?error.code:'service-unavailable'});
  }finally{if(reserved)busy--;}
 });
}
