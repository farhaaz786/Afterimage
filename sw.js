// Nova Streak static web build. No player data or remote APIs are cached.
const VERSION="nova-streak-launch-v1";
const root=new URL(self.registration.scope);
const core=["index.html","audio-assets.js","app-icon.png","app-icon-192.png","app-icon-512.png","manifest.webmanifest"];
const urlFor=name=>new URL(name,root).href;
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(core.map(urlFor))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("nova-streak-launch-")&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
 // Never cache authenticated private demo pages or arbitrary requests.
 const relative=url.pathname.slice(root.pathname.length);
 if(req.mode==="navigate"&&(relative===""||relative==="index.html")){
  event.respondWith(fetch(req).then(async response=>{
   if(response.ok&&response.headers.get("content-type")?.includes("text/html")){
    const cache=await caches.open(VERSION);await cache.put(urlFor("index.html"),response.clone()).catch(()=>{});
   }
   return response;
  }).catch(()=>caches.open(VERSION).then(cache=>cache.match(urlFor("index.html")))));
  return;
 }
 if(core.includes(relative)&&relative!=="index.html"){
  event.respondWith(caches.open(VERSION).then(async cache=>(await cache.match(urlFor(relative)))||fetch(req)));
 }
});
