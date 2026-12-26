const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const html=fs.readFileSync('index.html','utf8'), script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
let count=0;
function ck(v,msg){assert.ok(v,msg);count++;}
function eq(a,b,msg){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),msg);count++;}
function boot(now,previous,existing){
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
 const sandbox={Date:TestDate,document:{getElementById:id=>ids[id]??null,addEventListener(){}},window:{innerWidth:390,innerHeight:844,devicePixelRatio:2,addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame(){},setInterval(){},console};
 const ctx=vm.createContext(sandbox);
 const run=s=>vm.runInContext(s,ctx);
 run(script);
 return {run,storage,ids,setTime:s=>{time=Date.parse(s)}};
}
let b=boot('2026-12-26T23:59:59Z',{coins:321,total:100,owned:[0,1],skin:1,ownedTrails:[0,1],trail:1,stock:{boost:2,magnet:3},claimed:[0],longest:550,clearedLevels:2});
let r=b.run;
eq(r('profile.coins'),321);eq(r('profile.skin'),1);eq(r('profile.trail'),1);eq(r('profile.stock.boost'),2);eq(r('profile.clearedLevels'),2);
eq(r('profile.normal[0].tier'),1);eq(r('profile.normal[0].progress'),0);eq(r('normalProgress(1)'),500);
ck(!r('claimNormal(0,0)'),'migration cannot replay old reward');
eq(r('profile.daily.day'),'2026-12-26');eq(r('profile.daily.progress'),[0,0,0]);eq(r('resetCountdown()'),'00:00:01');
ck(r('claimNormal(1,0)'));eq(r('profile.coins'),371);eq(r('profile.normal[1].tier'),1);eq(r('profile.normal[1].progress'),0);
ck(!r('claimNormal(1,0)'),'stale double-tap');
r('challengeEvent("coins",1000)');
eq(r('profile.normal[1].progress'),r('normalDefinition(1,1).goal'));
ck(r('claimNormal(1,1)'));eq(r('profile.normal[1].tier'),2);eq(r('profile.normal[1].progress'),0);
ck(r('claimDaily(0,"2026-12-26")'));ck(!r('claimDaily(0,"2026-12-26")'));eq(r('profile.daily.claimed[0]'),true);
let before=r('profile.coins');
let normalState=r('JSON.stringify(profile.normal)');
b.setTime('2026-12-27T00:00:00Z');
ck(r('syncDaily()'));eq(r('profile.daily.day'),'2026-12-27');eq(r('profile.daily.progress'),[0,0,0]);eq(r('profile.daily.claimed'),[false,false,false]);eq(r('profile.coins'),before);eq(r('JSON.stringify(profile.normal)'),normalState);
ck(!r('claimDaily(0,"2026-12-26")'));ck(!r('syncDaily()'));
b.setTime('2026-12-26T23:00:00Z');ck(!r('syncDaily()'));eq(r('profile.daily.day'),'2026-12-27');
b.setTime('2026-12-27T02:00:00Z');r('challengeEvent("coins",3)');
let b2=boot('2026-12-27T02:01:00Z',null,b.storage);
eq(b2.run('profile.daily.progress[0]'),3);eq(b2.run('JSON.stringify(profile.normal)'),normalState);
ck(b2.run('showPanel("tasks");overlay.innerHTML.includes("Daily challenges")&&overlay.innerHTML.includes("Normal challenges")&&overlay.innerHTML.includes("dailyCountdown")'));
eq(b2.run('(overlay.innerHTML.match(/class="task challengeTask"/g)||[]).length'),9);
// DST and New Year boundaries: London midnight, not device-local timezone.
for(const [iso,day,next] of [
 ['2026-06-15T22:59:59Z','2026-06-15','2026-06-15T23:00:00.000Z'],
 ['2026-06-15T23:00:00Z','2026-06-16','2026-06-16T23:00:00.000Z'],
 ['2026-03-29T00:00:00Z','2026-03-29','2026-03-29T23:00:00.000Z'],
 ['2026-10-24T23:00:00Z','2026-10-25','2026-10-26T00:00:00.000Z'],
 ['2026-12-31T23:59:59Z','2026-12-31','2027-01-01T00:00:00.000Z']
]){
 const t=boot(iso);eq(t.run('profile.daily.day'),day);eq(t.run('new Date(nextLondonMidnight()).toISOString()'),next);
}
b=boot('2026-07-10T13:00:00Z');r=b.run;
eq(r('dailyDefinitions(profile.daily.day).length'),3);ck(r('JSON.stringify(dailyDefinitions("2026-07-10"))!==JSON.stringify(dailyDefinitions("2026-07-11"))'));
r('startGame();bankCoin({x:.5,y:player.y})');eq(r('profile.daily.progress[0]'),1);eq(r('profile.coins'),1);eq(r('profile.total'),1);
r('collectDrop({kind:"doubleCoins"});bankCoin({x:.5,y:player.y})');eq(r('profile.daily.progress[0]'),3);
r('awardPass({crossingOffset:40,type:"spinner"})');ck(r('score>0'));
r('metres=500;score=650;gameOver()');eq(r('profile.longest'),500);
ck(r('state==="over"'));
r('showHome();startLevel(0);levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true;completeLevel()');eq(r('profile.clearedLevels'),1);ck(r('state==="celebrating"'));
for(let i=0;i<6;i++)for(let tier=1;tier<=72;tier++){const d=r('normalDefinition('+i+','+tier+')');ck(d.goal>0&&d.reward>0&&typeof d.label==='string');}
console.log(count+' daily and replacement challenge assertions passed.');
