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
// Legacy profile migration must preserve the game economy and all previous saves.
let b=boot('2026-12-26T09:00:00Z',{coins:20000,total:400,longest:700,chain:3,jets:2,high:1500,owned:[0,1,15],skin:15,ownedTrails:[0,1],trail:1,stock:{boost:3,magnet:3,shield:3,doubleCoins:3,doubleScore:3},clearedLevels:10,claimed:[0]});
let r=b.run;
for(const [query,value] of [['profile.coins',20000],['profile.total',400],['profile.longest',700],['profile.high',1500],['profile.skin',15],['profile.trail',1],['profile.stock.boost',3],['profile.clearedLevels',10],['profile.normal[0].tier',1],['profile.stats.levelClears',10],['profile.stats.normalClaims',1],['profile.xp',1090]])eq(r(query),value);
eq(r('catalog.length'),88);eq(r('catalog[15][0]'),'Starship Rocket');eq(r('Object.values(profile.upgrades)'),[0,0,0,0,0]);
ck(r('profile.owned.includes(18)'));ck(!r('profile.owned.includes(19)'));ck(!r('equip(19)'));eq(r('profile.coins'),20000);
ck(r('equip(18)'));eq(r('profile.coins'),20000);
for(const [i,x] of [[1,0],[2,100],[5,520],[10,1620],[50,28420]]){
 eq(r('playerRank(xpThreshold('+i+')).level'),i);if(i>1)eq(r('playerRank(xpThreshold('+i+')-1).level'),i-1);
}
eq(r('playerRank(0).rank'),'Cadet');eq(r('playerRank(xpThreshold(50)).rank'),'Ascendant');
r('profile.coins=100000;profile.xp=0;profile.stats.nearMisses=49;saveProfile()');
ck(!r('profile.owned.includes(16)'));
r('startGame();awardPass({type:"spinner",crossingOffset:40})');eq(r('profile.stats.nearMisses'),50);eq(r('profile.xp'),4);ck(r('profile.owned.includes(16)'));
ck(r('runUnlocks.includes(16)'));r('gameOver()');eq(r('profile.stats.runs'),1);
r('grantXP(xpThreshold(10));saveProfile()');ck(r('profile.owned.includes(17)'));
r('profile.clearedLevels=25;saveProfile()');ck(r('profile.owned.includes(19)'));ck(r('equip(19)'));
// Upgrade each power from base to maximum. Every purchase costs exactly its tier price.
r('profile.coins=100000');
for(const [key,base,max] of [['boost',350,500],['magnet',8,15],['shield',10,15],['doubleCoins',30,45],['doubleScore',30,45]]){
 eq(r('powerValue("'+key+'")'),base);
 for(let tier=0;tier<5;tier++){
  const balance=r('profile.coins'),cost=r('upgradeCatalog.'+key+'.costs['+tier+']');
  ck(r('buyUpgrade("'+key+'",'+tier+')'));eq(r('profile.coins'),balance-cost);
  eq(r('profile.upgrades.'+key),tier+1);
  ck(!r('buyUpgrade("'+key+'",'+tier+')'),'stale click rejected');
 }
 eq(r('powerValue("'+key+'")'),max);ck(!r('buyUpgrade("'+key+'",5)'));
}
ck(!r('buyUpgrade("rush",0)'));ck(!r('buyUpgrade("unknown",0)'));
let b2=boot('2026-12-26T12:00:00Z',null,b.storage);r=b2.run;eq(r('powerValue("boost")'),500);eq(r('powerValue("magnet")'),15);eq(r('powerValue("shield")'),15);eq(r('powerValue("doubleCoins")'),45);eq(r('powerValue("doubleScore")'),45);
// Stored and random power-ups use the same limits and update progress rings.
r('startGame();usePower("boost")');eq(r('jet.distance'),500);ck(r('jet.duration>2.35'));eq(r('profile.stock.boost'),2);eq(b2.ids.useBoost.style['--remaining'],'100%');
r('let startingMetres=jet.start,startingScore=score;tickJet(jet.duration/2)');ck(r('metres>startingMetres&&metres<startingMetres+500'));eq(r('score-startingScore'),250);
r('tickJet(10)');eq(r('metres-startingMetres'),500);eq(r('jet'),null);ck(r('popups.some(p=>p.text==="+500 POINTS")'));eq(r('score-startingScore'),500);
r('resetGame(null);collectDrop({kind:"magnet"})');eq(r('magnet'),15);eq(b2.ids.useMagnet.style['--remaining'],'100%');r('tickMagnet(7.5);renderPowerTimers()');eq(b2.ids.useMagnet.style['--remaining'],'50%');
r('resetGame(null);collectDrop({kind:"shield"})');eq(r('shield'),15);eq(b2.ids.useShield.style['--remaining'],'100%');
r('resetGame(null);collectDrop({kind:"doubleCoins"});collectDrop({kind:"doubleScore"})');eq(r('doubleCoins'),45);eq(r('doubleScore'),45);
r('tickMultipliers(22.5);renderPowerTimers()');eq(b2.ids.useDoubleCoins.style['--remaining'],'50%');eq(b2.ids.useDoubleScore.style['--remaining'],'50%');
r('pauseGame();update(10);resumeGame()');eq(r('doubleCoins'),22.5);ck(!r('buyUpgrade("boost",0)'));
r('resetGame(0);levelRun.next=3;levelRun.cleared=1');ck(!r('collectDrop({kind:"boost"})'));ck(!r('usePower("boost")'));eq(r('levelRun.next'),3);eq(r('jet'),null);eq(r('profile.stock.boost'),2);eq(r('levelRun.cleared'),1);
r('resetGame(null);let oldXP=profile.xp,oldDistance=profile.stats.totalDistance,oldRuns=profile.stats.runs;bankCoin({x:.5,y:player.y});metres=120;gameOver()');eq(r('profile.xp-oldXP'),13);eq(r('profile.stats.totalDistance-oldDistance'),120);eq(r('profile.stats.runs-oldRuns'),1);
r('gameOver()');eq(r('profile.stats.runs-oldRuns'),1);
r('showHome();startLevel(0);levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true;let oldClears=profile.stats.levelClears;completeLevel()');eq(r('profile.stats.levelClears-oldClears'),1);ck(!r('completeLevel()'));
r('showLevelResult()');ck(r('overlay.innerHTML.includes("XP")'));
// Fresh saves, insufficient funds and login reward streaks across DST.
b=boot('2026-06-15T22:59:59Z');r=b.run;
ck(!r('buyUpgrade("boost",0)'));eq(r('profile.coins'),0);
eq(r('loginStatus().step'),1);ck(r('claimLogin("2026-06-15")'));eq(r('profile.coins'),15);ck(!r('claimLogin("2026-06-15")'));
b.setTime('2026-06-15T23:00:00Z');eq(r('loginStatus().step'),2);ck(r('claimLogin("2026-06-16")'));eq(r('profile.coins'),35);
for(let i=17;i<=21;i++){b.setTime('2026-06-'+i+'T11:00:00Z');eq(r('loginStatus().step'),i-14);ck(r('claimLogin("2026-06-'+i+'")'));}
eq(r('profile.coins'),300);eq(r('profile.login.streak'),7);
b.setTime('2026-06-22T11:00:00Z');eq(r('loginStatus().step'),1);ck(r('claimLogin("2026-06-22")'));eq(r('profile.login.streak'),8);
b.setTime('2026-06-24T11:00:00Z');eq(r('loginStatus().step'),1);ck(r('claimLogin("2026-06-24")'));eq(r('profile.login.streak'),1);
b.setTime('2026-06-23T11:00:00Z');ck(!r('loginStatus().available'));ck(!r('claimLogin("2026-06-23")'));
let reload=boot('2026-06-24T12:00:00Z',null,b.storage);eq(reload.run('profile.login.claims'),9);ck(!reload.run('loginStatus().available'));
for(const tab of ['profile','achievements','rewards','shop','powers','tasks','levels','trails']){reload.run('showPanel("'+tab+'")');ck(reload.run('overlay.innerHTML.length>300'),tab);}
ck(reload.run('showPanel("profile");overlay.innerHTML.includes("Total distance")&&overlay.innerHTML.includes("Player level")'));
ck(reload.run('showPanel("rewards");overlay.innerHTML.includes("CLAIMED TODAY")&&overlay.innerHTML.includes("Day 7")'));
ck(reload.run('showPanel("achievements");overlay.innerHTML.includes("Ghostblade")&&overlay.innerHTML.includes("Ascendant")'));
ck(reload.run('showPanel("powers");overlay.innerHTML.includes("Permanent upgrade")'));
console.log(count+' progression assertions passed.');
