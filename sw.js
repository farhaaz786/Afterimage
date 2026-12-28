// Nova Streak static web build. Each release is cached as one coherent bundle.
const VERSION="nova-streak-launch-6c99e306bec4efec";
const root=new URL(self.registration.scope);
const core=["index.html","compact-ui.js","audio-assets.js","app-icon.png","app-icon-192.png","app-icon-512.png","manifest.webmanifest"];
const urlFor=name=>new URL(name,root).href;
self.addEventListener("install",event=>{
 // Fetch all files fresh. A failed install leaves the previous worker/cache usable.
 // Do not skipWaiting: old tabs must finish before a new bundle becomes active.
 event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(core.map(name=>new Request(urlFor(name),{cache:"reload"})))));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("nova-streak-launch-")&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
 const relative=url.pathname.slice(root.pathname.length);
 const name=req.mode==="navigate"&&(relative===""||relative==="index.html")?"index.html":core.includes(relative)&&relative!=="index.html"?relative:null;
 if(!name)return;
 // Serve the installed release consistently, including during HTTP errors.
 // The browser checks sw.js for updates; a complete new bundle activates only
 // after old controlled clients close. Never overwrite one cached file in place.
 event.respondWith(caches.open(VERSION).then(async cache=>{
  const cached=await cache.match(urlFor(name));
  if(cached)return cached;
  return fetch(req);
 }));
});
