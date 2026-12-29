import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { isolateTestProfile } from './build-web.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const html=readFileSync(root+'index.html','utf8'),harness=readFileSync(root+'ios-test-assets/rewarded-ad-test.js','utf8');
const extract=(src,a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const magnetSource=extract(html,'function advanceMagnetCoin(','// Collect coins using actual player position');
test('magnet pulls from both axes, including below the player, and leaves distant/non-coin drops alone',()=>{
 const c=vm.createContext({});vm.runInContext(magnetSource,c);const step=c.advanceMagnetCoin;
 const above={kind:'coin',x:.25,y:440},below={kind:'coin',x:.75,y:540},distant={kind:'coin',x:.5,y:220},power={kind:'shield',x:.25,y:440};
 step(above,1/60,240,195,500,390,true);step(below,1/60,240,195,500,390,true);
 assert.ok(above.x>.25&&above.y>444);assert.ok(below.x<.75&&below.y<540);
 step(distant,1/60,240,195,500,390,true);step(power,1/60,240,195,500,390,true);
 assert.equal(distant.x,.5);assert.equal(distant.y,224);assert.equal(power.x,.25);assert.equal(power.y,444);
});
test('normal and Rush/Hyperdrive paths use one attraction helper and retain contact-only rewards',()=>{
 const drops=[{kind:'coin',x:.25,y:440},{kind:'coin',x:.75,y:540}];let paid=0,saves=0,visuals=0;
 const c=vm.createContext({loot:drops,magnet:5,W:390,H:844,player:{y:500},playerX:()=>195,bankCoin:()=>paid++,saveProfile:()=>saves++,renderRunWallet:()=>visuals++});
 vm.runInContext(magnetSource+extract(html,'function advanceCoinFlow(','function boostProgress('),c);
 c.advanceCoinFlow(1/60,240);assert.equal(paid,0);
 for(let i=0;i<90;i++)c.advanceCoinFlow(1/60,240);
 assert.equal(paid,2);assert.equal(c.loot.length,0);assert.ok(saves>=1&&visuals>=1);
 assert.ok(extract(html,'function tickLoot(','function drawCoinGlyph(').includes('advanceMagnetCoin(d,dt,speed,playerX(),player.y,W,magnet>0)'));
});
function countdown(nativeInactive=false){
 let count=0,now=0,next=1,resumes=0;const queue=new Map(),vis=new Map(),native=new Map();
 const document={hidden:false,createElement:()=>({isConnected:true,append(){}}),addEventListener:(name,fn)=>vis.set(name,fn),removeEventListener:name=>vis.delete(name)};
 const run={},overlay={replaceChildren(){},append(){},classList:{remove(){}},scrollTop:0};
 const c=vm.createContext({document,window:{addEventListener:(name,fn)=>native.set(name,fn),removeEventListener:name=>native.delete(name)},nativeSceneInactive:nativeInactive,overlay,ledger:{current:run},state:'paused',page:'pause',setTimeout:(fn,delay)=>{const id=next++;queue.set(id,{at:now+delay,fn});return id},clearTimeout:id=>queue.delete(id),addText:(parent,tag,value)=>{const el={textContent:value,setAttribute(){}};if(value==='3')c.counter=el;return el},resumeGame:()=>{resumes++;c.state='playing';return true},showPausePanel:()=>{count++}});
 vm.runInContext(extract(harness,'  function startReviveCountdown(run) {','  function renderRevive(run) {'),c);
 c.startReviveCountdown(run);
 function time(ms){const end=now+ms;while(true){const item=[...queue.entries()].sort((a,b)=>a[1].at-b[1].at)[0];if(!item||item[1].at>end)break;now=item[1].at;queue.delete(item[0]);item[1].fn();}now=end;}
 function hidden(v){document.hidden=v;vis.get('visibilitychange')?.();}
 function foreground(){c.nativeSceneInactive=false;native.get('novaSceneActive')?.();}
 return {c,time,hidden,foreground,get resumes(){return resumes},get fallback(){return count}};
}
test('revive shows 3, 2, 1 then automatically resumes once after three visible seconds',()=>{
 const a=countdown();assert.equal(a.c.counter.textContent,'3');a.time(1000);assert.equal(a.c.counter.textContent,'2');a.time(1000);assert.equal(a.c.counter.textContent,'1');a.time(999);assert.equal(a.resumes,0);a.time(1);assert.equal(a.resumes,1);a.time(10000);assert.equal(a.resumes,1);
});
test('revive stays frozen in background and cancels on a stale run',()=>{
 const a=countdown();a.time(1000);a.hidden(true);a.time(10000);assert.equal(a.resumes,0);a.hidden(false);assert.equal(a.c.counter.textContent,'3');a.time(3000);assert.equal(a.resumes,1);
 const b=countdown();b.c.ledger.current={};b.time(10000);assert.equal(b.resumes,0);
});
test('revive earned while the native scene is inactive waits for foreground and a full countdown',()=>{
 const a=countdown(true);a.time(10000);assert.equal(a.resumes,0);a.foreground();a.time(2999);assert.equal(a.resumes,0);a.time(1);assert.equal(a.resumes,1);
});
test('five power-ups include full-width final score card, and original consent and purchase rules remain',()=>{
 assert.match(harness,/if\(kind==='doubleScore'\)card.classList.add\('nova-power-wide'\)/);
 assert.match(harness,/\.nova-power-card\.nova-power-wide\{grid-column:1\/-1/);
 assert.match(harness,/consent\?\.canRequestAds !== true/);
 assert.match(harness,/if \(removedAds\) policy\.enable\(false\)/);
});
test('earned magnet trial activates 30 seconds only on the next Endless run; regular magnet remains unchanged',()=>{
 const c=vm.createContext({levelRun:null,magnet:0,magnetDuration:0,loot:[],popups:[],W:390,player:{y:500},playerX:()=>195,powerValue:()=>8,canActivate:()=>true,powerCatalog:{magnet:{color:'#fff'}},addStat(){},saveProfile(){},updateRunTools(){},pulse(){},startPowerVisual(){},playCue(){},tactile(){}});
 vm.runInContext(extract(isolateTestProfile(html),'function collectDrop(','// Pull coins in two dimensions'),c);
 assert.equal(c.collectDrop({kind:'magnet'},'trial'),true);
 assert.equal(c.magnet,30);assert.equal(c.magnetDuration,30);assert.match(c.popups[0].text,/30s/);
 c.collectDrop({kind:'magnet'},'stock');assert.equal(c.magnet,8);assert.equal(c.magnetDuration,8);
 assert.match(html,/magnet:\[magnet,magnetDuration\|\|powerValue\("magnet"\)\]/);
 assert.match(harness,/activeTrial = trial.consume\(!levelRun\);\s*if \(activeTrial\?\.kind === 'magnet'\) collectDrop\(\{kind:'magnet'\}, 'trial'\)/);
 assert.match(harness,/Watch ad · 30s Magnet/);
 assert.doesNotMatch(harness,/Start with shield|5-second starting shield/);
});
