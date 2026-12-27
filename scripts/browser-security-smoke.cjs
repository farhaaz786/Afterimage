// Disposable loopback browser test. No external site, player data or credentials.
const {spawn,spawnSync}=require("node:child_process"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,label,timeout=15000){
 const end=Date.now()+timeout;let last;
 while(Date.now()<end){try{last=await check();if(last)return last;}catch(e){last=e.message;}await sleep(100);}
 throw Error("Timed out: "+label+" ("+String(last)+")");
}
function browserPath(){
 for(const name of [process.env.CHROME_BIN,"google-chrome","google-chrome-stable","chromium","chromium-browser"].filter(Boolean)){
  const r=spawnSync(name,["--version"],{stdio:"ignore",timeout:5000});if(r.status===0)return name;
 }
 return null;
}
async function main(){
 const chrome=browserPath();
 if(!chrome){console.error("Browser security smoke test unavailable: Chrome/Chromium executable not found.");return process.argv.includes("--required")?1:0;}
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"nova-security-browser-"));
 const server=http.createServer((req,res)=>{
  const loc=new URL(req.url,"http://localhost"),name=loc.pathname==="/"?"/index.html":loc.pathname;
  const file=path.resolve(root,"."+name);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  const mime={".html":"text/html; charset=utf-8",".js":"application/javascript",".png":"image/png",".webmanifest":"application/manifest+json"}[path.extname(file)]||"application/octet-stream";
  res.writeHead(200,{"Content-Type":mime,"Cache-Control":"no-store"});fs.createReadStream(file).pipe(res);
 });
 let child;const sockets=[];
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port+"/";
  const flags=["--headless=new","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+tmp,"about:blank"];
  // CI browser only; never change the security settings of a user's browser.
  if(process.getuid?.()===0)flags.unshift("--no-sandbox");
  child=spawn(chrome,flags,{stdio:"ignore"});
  const port=await until(()=>{const f=path.join(tmp,"DevToolsActivePort");return fs.existsSync(f)&&Number(fs.readFileSync(f,"utf8").split("\n")[0]);},"local Chrome DevTools port");
  const api="http://127.0.0.1:"+port;
  async function tab(){
   const response=await fetch(api+"/json/new?"+encodeURIComponent(url),{method:"PUT"});assert.ok(response.ok);
   const info=await response.json(),socket=new WebSocket(info.webSocketDebuggerUrl);sockets.push(socket);
   await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
   let n=0;const waiting=new Map();
   socket.addEventListener("message",e=>{const msg=JSON.parse(e.data);if(waiting.has(msg.id)){const w=waiting.get(msg.id);waiting.delete(msg.id);msg.error?w.reject(Error(msg.error.message)):w.resolve(msg.result);}});
   function send(method,params={}){return new Promise((resolve,reject)=>{const id=++n;waiting.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
   async function evaluate(expression){const r=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error("Browser expression failed");return r.result.value;}
   return {id:info.id,evaluate,send,wait:async(expression,label)=>until(()=>evaluate(expression),label),close:async()=>{socket.close();await fetch(api+"/json/close/"+info.id);}};
  }
  const a=await tab();await a.wait('typeof walletLockState!=="undefined"&&walletLockState==="held"',"initial save lock");
  assert.equal(await a.evaluate('document.title'),"NOVA STREAK");
  assert.equal(await a.evaluate('typeof window.AFTERIMAGE_AUDIO==="object"'),true);
  assert.equal(await a.evaluate('claimLogin(currentChallengeDay())'),true);
  assert.equal(await a.evaluate('JSON.parse(localStorage.getItem(walletKey)).coins'),15);
  assert.equal(await a.evaluate('startGame()'),true);
  assert.equal(await a.evaluate('state'),"playing");
  await a.evaluate('window.__novaPolicyViolation=false;document.addEventListener("securitypolicyviolation",e=>{if(e.violatedDirective.startsWith("script-src"))window.__novaPolicyViolation=true});const probe=document.createElement("script");probe.textContent="window.__novaInjected=true";document.head.append(probe);undefined');
  await a.wait('window.__novaPolicyViolation===true',"CSP block");
  assert.equal(await a.evaluate('window.__novaInjected===true'),false);
  console.log("Browser smoke: game starts, audio assets load and unsigned inline script is blocked.");
  const b=await tab();await b.wait('typeof walletLockState!=="undefined"&&walletLockState==="blocked"',"second save session blocked");
  assert.equal(await b.evaluate('startGame()'),false);assert.equal(await b.evaluate('claimLogin(currentChallengeDay())'),false);
  await a.close();await sleep(250);await b.send("Page.reload");
  await b.wait('typeof walletLockState!=="undefined"&&walletLockState==="held"',"lock released after tab closed");
  assert.equal(await b.evaluate('profile.coins'),15);assert.equal(await b.evaluate('claimLogin(currentChallengeDay())'),false);
  // Modify only the disposable browser's test record; no real player save is touched.
  await b.evaluate('(()=>{const data=JSON.parse(localStorage.getItem(walletKey));data.coins=0;localStorage.setItem(walletKey,JSON.stringify(data));})()');
  await b.close();await sleep(250);
  const c=await tab();await c.wait('typeof walletLockState!=="undefined"&&walletLockState==="held"',"recovery lock");
  assert.equal(await c.evaluate('profile.coins'),15);assert.equal(await c.evaluate('saveRecovered'),true);
  console.log("Browser smoke: concurrent sessions excluded, reward survives closing a tab, corrupt save recovered.");
  await c.close();return 0;
 }finally{
  for(const s of sockets)try{s.close();}catch{}
  if(child&&child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once("exit",r)),sleep(1000)]);}
  server.closeAllConnections?.();server.close();fs.rmSync(tmp,{recursive:true,force:true});
 }
}
main().then(code=>{process.exitCode=code;}).catch(e=>{console.error("Browser security smoke failed:",e.message);process.exitCode=1;});
