const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const html=fs.readFileSync('index.html','utf8'), script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
let count=0;
function ck(v,msg){assert.ok(v,msg);count++;}
function eq(a,b,msg){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),msg);count++;}
function boot(now,previous,existing,reduce=false){
 class Element{
  constructor(text=''){this.textContent=text;this.attrs={};this.children={};this.handlers={};this.innerHTML='';this.disabled=false;this.classes=new Set();this.style={setProperty:(k,v)=>{this.style[k]=v}};this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),contains:k=>this.classes.has(k)}}
  querySelector(k){return this.children[k]}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]??null}
  addEventListener(k,f){this.handlers[k]=f}
  getContext(){return new Proxy({}, {get:(t,k)=>t[k]??((...a)=>({addColorStop(){}}))})}
 }
 const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 for(const m of html.matchAll(/<button id="(use[^"]+)".*?class="powerGlyph" aria-hidden="true">([^<]+)<\/span><span class="powerCount">([^<]+)<\/span><\/span><span class="powerLabel">([^<]+)/g))ids[m[1]].children={'.powerGlyph':new Element(m[2]),'.powerCount':new Element(m[3]),'.powerLabel':new Element(m[4])};
 const storage=existing||new Map(previous?[['afterimage.progress.v1',JSON.stringify(previous)]]:[]);
 let time=Date.parse(now);
 class TestDate extends Date{static now(){return time;}}
 const sandbox={Date:TestDate,document:{getElementById:id=>ids[id]??null,addEventListener(){}},window:{matchMedia:()=>({matches:reduce}),innerWidth:390,innerHeight:844,devicePixelRatio:2,addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame(){},setInterval(){},console};
 const ctx=vm.createContext(sandbox);
 const run=s=>vm.runInContext(s,ctx);
 run(script);
 return {run,storage,ids,setTime:s=>{time=Date.parse(s)}};
}

let b=boot('2026-12-26T09:00:00Z'),r=b.run;
eq(r('settings.music'),true);eq(r('settings.sound'),true);eq(r('settings.reducedMotion'),false);
eq(r('setSetting("not-real")'),false);
ck(r('setSetting("music")'));ck(r('setSetting("sound")'));ck(r('setSetting("haptics")'));ck(r('setSetting("reducedMotion")'));
const saved=JSON.parse(b.storage.get("afterimage.settings.v1"));eq(saved,{music:false,sound:false,haptics:false,reducedMotion:true});
let restored=boot('2026-12-26T09:00:00Z',null,b.storage);r=restored.run;
eq(r('settings'),saved);ck(r('overlay.classList.contains("reduceMotion")'));
let reduced=boot('2026-12-26T09:00:00Z',null,null,true);ck(reduced.run('settings.reducedMotion'));
r('startGame();pulse(50,50,"#fff");addParticles(30,30,"#fff",1000)');eq(r('pulseRings.length'),0);eq(r('particles.length'),70);
r('gameOver(true)');eq(r('deathFx'),null);eq(r('particles.length'),0);
r('setSetting("reducedMotion");startGame();for(let i=0;i<50;i++)pulse(50,50,"#fff");addParticles(30,30,"#fff",1000)');
eq(r('pulseRings.length'),16);eq(r('particles.length'),180);
r('tickPolish(.4)');eq(r('pulseRings.length'),0);
r('score=500;let before=profile.stats.runs;gameOver(true)');
eq(r('state'),"over");ck(r('!!deathFx'));ck(r('overlay.innerHTML.includes("NEW PERSONAL BEST")'));eq(r('profile.stats.runs-before'),1);
r('tickPolish(.7)');eq(r('deathFx'),null);eq(r('particles.length'),0);
r('startGame();profile.stock.shield=1;usePower("shield");pauseGame();showPanel("settings")');eq(r('state'),"paused");eq(r('page'),"settings");ck(r('overlay.innerHTML.includes("Reduced motion")'));
r('let beforeShield=shield;update(5);setSetting("music");showPausePanel()');eq(r('shield'),r('beforeShield'));eq(r('page'),"pause");ck(r('resumeGame()'));eq(r('state'),"playing");eq(r('page'),"");
r('showHome();showPanel("guide")');ck(r('overlay.innerHTML.includes("25")')||r('overlay.innerHTML.includes("finish line")'));
r('startGame();audioUnlock();playCue("coin");syncGameAudio()');eq(r('state'),"playing"); // No WebAudio on this device; gameplay still works.

// Founder-selected collision and collection audio must never fire on shielded impacts.
r=boot("2026-12-26T09:00:00Z").run;
r('let heard=[];playCue=kind=>heard.push(kind);startGame();profile.stock.shield=1;usePower("shield");heard=[];obstacles=[{type:"triangle",xRatio:player.xRatio,y:player.y,size:20,passed:false}];updateStep(.001)');
eq(r('state'),"playing");eq(r('heard.includes("impact")'),false);eq(r('heard.includes("shield")'),false);eq(r('obstacles.length'),0);
r('shield=0;heard=[];obstacles=[{type:"triangle",xRatio:player.xRatio,y:player.y,size:20,passed:false}];updateStep(.001)');
eq(r('state'),"over");eq(r('heard.filter(c=>c==="impact").length'),1);
r('gameOver(true)');eq(r('heard.filter(c=>c==="impact").length'),1);
r('startGame();heard=[];bankCoin({x:player.xRatio,y:player.y});');eq(r('heard'),["coin"]);

console.log(count+' premium polish assertions passed.');
