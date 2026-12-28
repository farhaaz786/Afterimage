const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const scope="https://test.example/Afterimage/",events={},cacheMap=new Map(),responseCache=new Map();
let online=true,claimed=false,skipped=false,netRequests=0,networkStatus=200;
const core=["index.html","audio-assets.js","compact-ui.js","app-icon.png","app-icon-192.png","app-icon-512.png","manifest.webmanifest"];
function response(body,type,status=200){return {ok:status===200,status,headers:{get:()=>type},body,clone(){return this}}}
const context=vm.createContext({
 URL,Request,Promise,
 self:{registration:{scope},clients:{claim(){claimed=true;}},skipWaiting(){skipped=true;},addEventListener:(k,f)=>events[k]=f},
 caches:{
  async open(key){if(!cacheMap.has(key))cacheMap.set(key,responseCache);const m=cacheMap.get(key);return {async addAll(requests){assert.equal(requests.length,core.length);for(const req of requests){assert.equal(req.cache,"reload");const file=req.url.slice(scope.length);assert.ok(core.includes(file));assert.ok(fs.existsSync(file));m.set(req.url,response(fs.readFileSync(file),file.endsWith(".html")?"text/html":"application/octet-stream"))}},async match(u){return m.get(u)}}},
  async keys(){return ["nova-streak-launch-previous","another-app-cache",...cacheMap.keys()]},
  async delete(key){assert.equal(key,"nova-streak-launch-previous");return true}
 },
 async fetch(req){netRequests++;if(!online)throw Error("offline");return response(Buffer.from("online "+req.url),"text/html",networkStatus)}
});
vm.runInContext(fs.readFileSync("sw.js","utf8"),context);
async function lifecycle(name){let promise;events[name]({waitUntil(p){promise=p}});await promise;}
function fetchEvent(url,mode="navigate",method="GET"){let p;events.fetch({request:{url,mode,method},respondWith(x){p=x}});return p;}
(async()=>{
 await lifecycle("install");assert.equal(skipped,false);assert.equal(responseCache.size,core.length);
 await lifecycle("activate");assert.ok(claimed);
 online=false;const root=await fetchEvent(scope+"?challenge=123");assert.ok(root.body.toString().includes("NOVA STREAK"));assert.ok((await fetchEvent(scope+"index.html")).body.toString().includes("START"));
 for(const file of core.slice(1)){const cached=await fetchEvent(scope+file,"cors");assert.equal(Buffer.compare(cached.body,fs.readFileSync(file)),0);}
 assert.equal(fetchEvent(scope+"endless-hazards-test.html"),undefined);assert.equal(fetchEvent("https://other.example/index.html"),undefined);assert.equal(fetchEvent(scope,"navigate","POST"),undefined);
 online=true;networkStatus=503;assert.equal((await fetchEvent(scope)).status,200);
 assert.equal(netRequests,0);networkStatus=200;assert.equal((await fetchEvent(scope)).body.toString(),root.body.toString());assert.equal(netRequests,0);
 responseCache.delete(scope+"audio-assets.js");assert.equal((await fetchEvent(scope+"audio-assets.js","cors")).status,200);assert.equal(netRequests,1);
 console.log("Offline cache tests passed: coherent versioned bundle, offline and HTTP outage launch, update waiting, private-demo/external exclusions.");
})().catch(e=>{console.error(e);process.exitCode=1});
