const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const html=fs.readFileSync('index.html','utf8'), script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
let count=0;
function ck(v,msg){assert.ok(v,msg);count++;}
function eq(a,b,msg){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),msg);count++;}
function boot(now,previous,existing,reduce=false,href=null){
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
 const windowEvents={},documentEvents={};
 const listen=(events)=>(k,f)=>(events[k]??=[]).push(f);
 const sandbox={URL,Date:TestDate,document:{getElementById:id=>ids[id]??null,hidden:false,addEventListener:listen(documentEvents)},window:{location:href?new URL(href):undefined,matchMedia:()=>({matches:reduce}),innerWidth:390,innerHeight:844,devicePixelRatio:2,addEventListener:listen(windowEvents)},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame(){},setInterval(){},console};
 const ctx=vm.createContext(sandbox);
 const run=s=>vm.runInContext(s,ctx);
 run(script);
 return {run,storage,ids,setTime:s=>{time=Date.parse(s)},fireWindow:(k,e={})=>{for(const f of windowEvents[k]??[])f(e)},visibility:hidden=>{sandbox.document.hidden=hidden;for(const f of documentEvents.visibilitychange??[])f()}};
}

let b=boot('2026-12-26T09:00:00Z'),r=b.run;
eq(r('settings.music'),true);eq(r('settings.sound'),true);eq(r('settings.reducedMotion'),false);
eq(r('setSetting("not-real")'),false);
ck(r('setSetting("music")'));ck(r('setSetting("sound")'));ck(r('setSetting("haptics")'));ck(r('setSetting("reducedMotion")'));
const saved=JSON.parse(b.storage.get("afterimage.settings.v1"));eq(saved,{music:false,sound:false,haptics:false,musicVolume:100,soundVolume:100,reducedMotion:true});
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


// Existing settings migrate without losing toggles; volume channels remain independent.
b=boot("2026-12-26T09:00:00Z",null,new Map([["afterimage.settings.v1",JSON.stringify({music:false,sound:true,haptics:false,reducedMotion:false})]]));r=b.run;
eq(r('settings.music'),false);eq(r('settings.musicVolume'),100);eq(r('settings.soundVolume'),100);
ck(r('setVolume("musicVolume",35)'));ck(r('setVolume("soundVolume",80)'));
eq(r('settings.musicVolume'),35);eq(r('settings.soundVolume'),80);ck(!r('setVolume("music",40)'));ck(!r('setVolume("soundVolume",NaN)'));ck(!r('setSetting("musicVolume")'));
r('setVolume("musicVolume",-5);setVolume("soundVolume",115)');eq(r('settings.musicVolume'),0);eq(r('settings.soundVolume'),100);
r('setVolume("musicVolume",35);setVolume("soundVolume",80);setSetting("music")');r('musicGain={gain:{value:1}};sfxBus={gain:{value:1}};syncAudioVolumes()');eq(r('musicGain.gain.value'),.105);eq(r('sfxBus.gain.value'),.8);
r('setSetting("sound")');eq(r('sfxBus.gain.value'),0);eq(r('musicGain.gain.value'),.105);
let v=boot("2026-12-26T09:00:00Z",null,b.storage);eq(v.run('settings.soundVolume'),80);eq(v.run('settings.musicVolume'),35);
r('showPanel("settings")');ck(r('overlay.innerHTML.includes("Music volume")&&overlay.innerHTML.includes("Sound effect volume")'));
b=boot("2026-12-26T09:00:00Z");r=b.run;
r('let sounds=[];playCue=kind=>sounds.push(kind);profile.coins=100000;saveProfile()');
for(const kind of ["boost","magnet","shield","rush","doubleCoins","doubleScore"]){
 r('resetGame(null);sounds=[];collectDrop("'+kind+'"==="rush"?{kind:"rush"}:{kind:"'+kind+'"})');
 eq(r('sounds'),[kind],kind);ck(r('powerFlashes.some(f=>f.kind==="'+kind+'")'));r('drawPowerEffects();tickPolish(.7)');eq(r('powerFlashes.length'),0);
}
r('resetGame(null);for(let i=0;i<50;i++)bankCoin({x:.5,y:player.y},false)');eq(r('coinFlights.length'),8);eq(r('runCoins'),50);eq(r('pendingCoinVisuals()'),50);r('tickPolish(.7)');eq(r('coinFlights.length'),0);eq(r('visualRunCoinCount()'),50);
r('setSetting("reducedMotion");resetGame(null);collectDrop({kind:"magnet"});bankCoin({x:.5,y:player.y});');eq(r('powerFlashes.length'),0);eq(r('coinFlights.length'),0);
r('showHome();let firstCost=cosmeticPrice("skin",1),firstBalance=profile.coins;noticeQueue=[];equip(1)');eq(r('profile.coins'),r('firstBalance-firstCost'));eq(r('noticeQueue.filter(n=>n.label==="PURCHASE COMPLETE").length'),1);
r('equip(1)');eq(r('noticeQueue.filter(n=>n.label==="PURCHASE COMPLETE").length'),1);
r('profile.stats.nearMisses=50;saveProfile();saveProfile()');eq(r('noticeQueue.filter(n=>n.index===16&&n.label==="ACHIEVEMENT UNLOCKED").length'),1);
r('noticeQueue=[];let rewardBalance=profile.coins;claimLogin(currentChallengeDay())');eq(r('profile.coins-rewardBalance'),15);eq(r('rewardPending.amount'),15);ck(!r('claimLogin(currentChallengeDay())'));eq(r('profile.coins-rewardBalance'),15);eq(r('rewardPending.amount'),15);
r('showPanel("shop")');ck(r('overlay.innerHTML.includes("lockerPreview")'));r('showPanel("trails")');ck(r('overlay.innerHTML.includes("lockerPreview")'));
r('finishBoot()');ck(r('bootShown'));r('finishBoot()');ck(r('bootShown'));
const assets=JSON.parse(fs.readFileSync("audio-assets.js","utf8").split("window.AFTERIMAGE_AUDIO=")[1].trim().replace(/;$/,""));
for(const k of ["boostActivation","magnetActivation","shieldActivation","rushActivation"])ck(typeof assets[k]==="string"&&assets[k].startsWith("data:audio/mpeg;base64,")&&assets[k].length>1000);
eq(new Set(["boostActivation","magnetActivation","shieldActivation","rushActivation"].map(k=>assets[k])).size,4);

// A coin is banked and saved immediately; the visible wallet counts it only on arrival.
b=boot("2026-12-26T09:00:00Z");r=b.run;r('profile.coins=100;saveProfile();startGame();bankCoin({x:.5,y:player.y})');
eq(r('profile.coins'),101);eq(JSON.parse(b.storage.get("afterimage.progress.v1")).coins,101);
eq(r('visualCoinBalance()'),100);eq(r('visualRunCoinCount()'),0);eq(b.ids.runWalletBalance.textContent,"100");eq(b.ids.runWalletEarned.textContent,"+0");
r('tickPolish(.32)');eq(r('visualCoinBalance()'),100);r('tickPolish(.34)');eq(r('visualCoinBalance()'),101);eq(b.ids.runWalletBalance.textContent,"101");eq(b.ids.runWalletEarned.textContent,"+1");ck(b.ids.runWallet.classList.contains("coinArrival"));
r('collectDrop({kind:"doubleCoins"});bankCoin({x:.5,y:player.y})');eq(r('profile.coins'),103);eq(r('pendingCoinVisuals()'),2);eq(r('visualCoinBalance()'),101);
r('pauseGame();tickPolish(1)');eq(r('pendingCoinVisuals()'),2);ck(b.ids.runWallet.classList.contains("hidden"));
r('resumeGame();tickPolish(.7)');eq(r('visualCoinBalance()'),103);eq(r('visualRunCoinCount()'),3);
r('bankCoin({x:.5,y:player.y});setSetting("reducedMotion")');eq(r('pendingCoinVisuals()'),0);eq(r('visualCoinBalance()'),105);
r('bankCoin({x:.5,y:player.y})');eq(r('visualCoinBalance()'),107);eq(r('coinFlights.length'),0);
r('setSetting("reducedMotion");bankCoin({x:.5,y:player.y});gameOver(true)');eq(r('profile.coins'),109);eq(r('coinFlights.length'),0);ck(b.ids.runWallet.classList.contains("hidden"));
r('startGame()');eq(r('visualCoinBalance()'),109);eq(r('visualRunCoinCount()'),0);

// Ordinary menu navigation and settings should never make a click or haptic cue.
b=boot("2026-12-26T09:00:00Z");r=b.run;r('let menuSounds=[],menuHaptics=[];playCue=kind=>menuSounds.push(kind);tactile=kind=>menuHaptics.push(kind)');
function tap(go){b.ids.overlay.handlers.click({target:{closest:()=>({disabled:false,dataset:{go}})}});}
for(const go of ["shop","trails","powers","tasks","profile","achievements","rewards","levels","guide","settings","setting-music","setting-sound","setting-haptics","setting-reducedMotion"]){tap(go);eq(r('menuSounds.length'),0,go);eq(r('menuHaptics.length'),0,go);}
b.ids.overlay.handlers.input({target:{dataset:{volume:"soundVolume"},value:"50"}});eq(r('settings.soundVolume'),50);eq(r('menuSounds.length'),0);
tap("back");r('startGame();bankCoin({x:player.xRatio,y:player.y});gameOver(true)');eq(r('menuSounds'),["coin","impact"]);eq(r('menuHaptics'),["impact"]);
// Live personal best follows actual score, saves safely and celebrates once per endless run.
b=boot("2026-12-26T09:00:00Z",null,new Map([["afterimageWeaveBest","100"]]));r=b.run;
r('let milestonesHeard=[];playCue=kind=>milestonesHeard.push(kind);startGame()');
eq(r('runRecordBase'),100);eq(b.ids.runBestValue.textContent,"100");ck(!b.ids.runBest.classes.has("hidden"));
for(const value of [99.9,100,100.9]){r('score='+value+';updateLiveRecord(.1)');eq(r('best'),100);eq(r('milestonesHeard'),[]);}
r('score=101;updateLiveRecord(.1)');eq(r('best'),101);eq(b.ids.runBestValue.textContent,"101");ck(b.ids.runBest.classes.has("recordActive"));eq(b.ids.milestoneTitle.textContent,"NEW PERSONAL BEST");eq(r('milestonesHeard'),["record"]);eq(b.storage.get("afterimageWeaveBest"),"101");
r('score=110;updateLiveRecord(.1);score=120;updateLiveRecord(.1)');eq(r('best'),120);eq(b.ids.runBestValue.textContent,"120");eq(r('milestonesHeard'),["record"]);eq(b.storage.get("afterimageWeaveBest"),"101");
r('pauseGame()');eq(b.storage.get("afterimageWeaveBest"),"120");ck(b.ids.runBest.classes.has("hidden"));ck(b.ids.milestoneToast.classes.has("hidden"));
r('let remainingNotice=activeMilestone.life;tickPolish(5)');eq(r('activeMilestone.life'),r('remainingNotice'));
r('resumeGame();tickPolish(2.2);score=135;updateLiveRecord(2)');eq(b.ids.runBestValue.textContent,"135");eq(b.storage.get("afterimageWeaveBest"),"135");eq(r('milestonesHeard'),["record"]);
r('gameOver(true)');ck(r('overlay.innerHTML.includes("NEW PERSONAL BEST")'));eq(r('milestonesHeard'),["record","impact"]);eq(r('profile.high'),135);
r('startGame();score=134;updateLiveRecord(.1);gameOver()');ck(!r('overlay.innerHTML.includes("NEW PERSONAL BEST")'));
r('startGame();score=140;updateLiveRecord(.1)');eq(r('runRecordBase'),135);eq(r('milestonesHeard.filter(k=>k==="record").length'),2);
r('gameOver();startLevel(0);score=15000;updateLiveRecord(2)');eq(r('best'),140);ck(b.ids.runBest.classes.has("hidden"));r('gameOver()');eq(b.storage.get("afterimageWeaveBest"),"140");
b=boot("2026-12-26T09:00:00Z");r=b.run;r('let heard=[];playCue=k=>heard.push(k);startGame();score=8;updateLiveRecord(.1)');eq(r('best'),8);eq(r('heard'),[]);ck(!b.ids.runBest.classes.has("recordActive"));r('gameOver()');ck(r('overlay.innerHTML.includes("NEW PERSONAL BEST")'));
b=boot("2026-12-26T09:00:00Z",null,new Map([["afterimageWeaveBest","10"]]));r=b.run;
r('let heard=[];playCue=k=>heard.push(k);profile.xp=99;startGame();score=11;updateLiveRecord(.1);grantXP(1);saveProfile()');
eq(r('playerRank(profile.xp).level'),2);eq(r('heard'),["record"]);eq(r('milestoneQueue.map(x=>x.kind)'),["rank"]);
r('tickPolish(2.2)');eq(r('heard'),["record","rank"]);eq(b.ids.milestoneTitle.textContent,"PLAYER LEVEL UP");eq(b.ids.milestoneDetail.textContent,"Level 2 · Cadet");
r('grantXP(5);tickPolish(2.2)');eq(r('heard'),["record","rank"]);ck(b.ids.milestoneToast.classes.has("hidden"));
r('score=25;updateLiveRecord(2);profile.xp=xpThreshold(3)-1;metres=10;gameOver()');
eq(r('playerRank(profile.xp).level'),3);ck(r('noticeQueue.some(n=>n.kind==="rank"&&n.level===3)'));ck(r('overlay.innerHTML.includes("LEVEL UP!")'));
r('showHome();profile.xp=xpThreshold(4)-1;grantXP(1)');ck(r('noticeQueue.some(n=>n.kind==="rank"&&n.level===4)'));
r('startGame();profile.xp=xpThreshold(5)-1;score=26;updateLiveRecord(.1);grantXP(1);gameOver()');ck(r('noticeQueue.some(n=>n.kind==="rank"&&n.level===5)'));
r('startGame();profile.xp=xpThreshold(50);grantXP(9999)');eq(r('playerRank(profile.xp).level'),50);ck(!r('milestoneQueue.some(n=>n.kind==="rank")'));
b=boot("2026-12-26T09:00:00Z",null,new Map([["afterimageWeaveBest","5"]]),true);r=b.run;r('startGame();score=6;updateLiveRecord(.1)');ck(!b.ids.milestoneToast.classes.has("milestoneIn"));ck(!b.ids.milestoneToast.classes.has("hidden"));
for(const k of ["recordCelebration","rankCelebration"])ck(typeof assets[k]==="string"&&assets[k].startsWith("data:audio/mpeg;base64,")&&assets[k].length>1000);
ck(assets.recordCelebration!==assets.rankCelebration);
// The visible canvas BEST must match SCORE from the same frame on every retry,
 // independently of CSS/DOM painting, including near-miss jumps and 2x scoring.
b=boot("2026-12-26T09:00:00Z",null,new Map([["afterimageWeaveBest","10"]]));r=b.run;
r('let calls=[],heard=[];ctx.fillText=(value,x,y)=>calls.push([String(value),x,y]);playCue=k=>heard.push(k);startGame()');
function hud(){r('calls=[];drawHUD()');const value=r('calls.filter(c=>c[2]===42&&c[1]===W-22).map(c=>c[0])')[0];return /^\d+$/.test(value)?'BEST '+value:value}
eq(hud(),"BEST 10");
for(let attempt=1;attempt<=5;attempt++){
 const target=r('best')+3;
 r('score='+target+';updateLiveRecord(.04)');
 eq(hud(),"BEST "+target);eq(b.ids.runBestValue.textContent,String(target));eq(r('best'),target);
 r('score='+String(target+4)+';updateLiveRecord(.04)');
 eq(hud(),"BEST "+(target+4));
 r('gameOver();retryRun()');
 eq(hud(),"BEST "+(target+4));eq(r('score'),0);eq(r('runRecordBase'),target+4);
}
eq(r('heard.filter(k=>k==="record").length'),5);
// Rendering is guaranteed even before the separate persistence/UI pass.
r('score=best+51');eq(hud(),"BEST "+r('Math.floor(score)'));r('updateLiveRecord(0)');
r('pauseGame();resumeGame()');eq(hud(),"BEST "+r('best'));
r('gameOver();showHome();startGame();spawnTimer=Infinity;sparkTimer=Infinity;score=best-1;update(.3)');eq(hud(),"BEST "+r('Math.floor(score)'));
r('gameOver();startLevel(0);score=999999;updateLiveRecord(.04)');eq(hud(),"LEVEL 1");ck(r('best<999999'));
// Regression: the recorded 431 record, a bonus jump and subsequent frames must
// show identical current score and best, without a second stale score in the toast.
b=boot("2026-12-26T23:28:00Z",null,new Map([["afterimageWeaveBest","431"]]));r=b.run;
r('let calls=[],heard=[];ctx.fillText=(value,x,y)=>calls.push([String(value),x,y]);playCue=k=>heard.push(k);startGame()');
for(const v of [376,396,431,454,456,466,476,536]){
 r('score='+v+';updateLiveRecord(.08)');
 eq(hud(),"BEST "+Math.max(v,431));
 eq(r('calls.find(c=>c[1]===W/2&&c[2]===42)[0]'),String(v));
 ck(r('calls.some(c=>c[0]==="BEST SCORE"&&c[1]===W-22&&c[2]===57)'));
 eq(b.ids.runBestValue.textContent,String(Math.max(431,v)));
 if(v>431)eq(b.ids.milestoneDetail.textContent,"Your best score updates live");
}
eq(r('heard'),["record"]);
r('score=537.9');b.fireWindow('pagehide');eq(b.storage.get("afterimageWeaveBest"),"537");
let reloaded=boot("2026-12-26T23:29:00Z",null,b.storage);eq(reloaded.run('best'),537);
r('score=545.99');b.visibility(true);eq(b.storage.get("afterimageWeaveBest"),"545");eq(r('state'),"paused");b.visibility(false);r('resumeGame()');
r('gameOver();retryRun();score=120;updateLiveRecord(.7)');eq(hud(),"BEST 545");
r('score=560;updateLiveRecord(.04);score=579;updateLiveRecord(.49)');eq(r('best'),579);
r('score=580;updateLiveRecord(.03)');eq(b.storage.get("afterimageWeaveBest"),"580");
r('score=590;showHome();startGame()');eq(hud(),"BEST 590");eq(b.storage.get("afterimageWeaveBest"),"590");
// A second open tab must never erase the larger record or falsely announce a new one.
const shared=new Map([["afterimageWeaveBest","600"]]);
const oldTab=boot("2026-12-26T23:29:00Z",null,shared),newTab=boot("2026-12-26T23:29:00Z",null,shared);
oldTab.run('let heard=[];playCue=k=>heard.push(k);startGame();score=601;updateLiveRecord(.04)');
newTab.run('startGame();score=1000;updateLiveRecord(.04);gameOver()');
eq(shared.get("afterimageWeaveBest"),"1000");
oldTab.run('score=700;updateLiveRecord(.7);gameOver()');eq(shared.get("afterimageWeaveBest"),"1000");eq(oldTab.run('best'),1000);ck(!oldTab.run('overlay.innerHTML.includes("NEW PERSONAL BEST")'));
ck(!oldTab.run("retryRun()"));ck(oldTab.run("saveConflict"));
const reopened=boot("2026-12-26T23:29:00Z",null,shared);
newTab.run('startGame();score=1200;updateLiveRecord(.5)');reopened.fireWindow('storage',{key:"afterimageWeaveBest"});eq(reopened.run('best'),1200);
reopened.run('let heard=[];playCue=k=>heard.push(k);startGame();score=1100;updateLiveRecord(.1)');eq(reopened.run('heard.filter(k=>k==="record").length'),0);
reopened.run('score=1201;updateLiveRecord(.1)');eq(reopened.run('heard.filter(k=>k==="record").length'),1);
reopened.run('gameOver();startLevel(0);score=100000');reopened.fireWindow('pagehide');eq(shared.get("afterimageWeaveBest"),"1201");
// One visible live score in the middle, never metres: reproduce the founder's 470m/630 points.
b=boot("2026-12-26T23:40:00Z",null,new Map([["afterimageWeaveBest","600"]]));r=b.run;
r('let calls=[];ctx.fillText=(value,x,y,max)=>calls.push([String(value),x,y,max??null,ctx.font]);startGame();metres=470;score=630;updateLiveRecord(.04)');
eq(hud(),"BEST 630");eq(r('calls.find(c=>c[1]===W/2&&c[2]===42)[0]'),"630");
eq(r('calls.filter(c=>c[0]==="SCORE").length'),1);
ck(r('calls.some(c=>c[0]==="SCORE"&&c[1]===W/2&&c[2]===57)'));
ck(r('calls.some(c=>c[0]==="630"&&c[1]===W/2&&c[4]==="bold 28px Arial")'));
ck(!r('calls.some(c=>c[0]==="470 m"||c[0]==="470"||c[1]===22||c[1]===23)'));
r('gameOver();retryRun();metres=130;score=120;updateLiveRecord(.04)');eq(hud(),"BEST 630");eq(r('calls.find(c=>c[1]===W/2&&c[2]===42)[0]'),"120");
r('metres=470;score=650;updateLiveRecord(.04)');eq(hud(),"BEST 650");eq(r('calls.find(c=>c[1]===W/2&&c[2]===42)[0]'),"650");
r('gameOver()');ck(!r('overlay.innerHTML.includes("470 m ·")'));eq(r('profile.longest'),470);eq(r('best'),650);
r('startLevel(0);score=80;metres=50;magnet=8;shield=4;doubleScore=12');eq(hud(),"LEVEL 1");
eq(r('calls.find(c=>c[1]===W/2&&c[2]===42)[0]'),"80");ck(!r('calls.some(c=>c[0]==="50 m")'));ck(r('calls.some(c=>c[0]==="M 8s"&&c[2]===119)'));ck(r('calls.some(c=>c[0]==="SHIELD 4s"&&c[2]===135)'));ck(r('calls.some(c=>c[0]==="2× SCORE 12s"&&c[2]===151)'));
eq(r('coinPath({x:12,y:300},1)'),{x:r('W/2'),y:77});
ck(html.includes('#runWallet{position:fixed;left:50%;top:64px;'));
// Results show the true collected amount, actual coin art and "collected".
b=boot("2026-12-27T03:02:00Z");r=b.run;
r('let glyphCalls=[];drawCoinGlyph=(c,x,y)=>glyphCalls.push([x,y]);startGame();runCoins=1644;score=5158;gameOver()');
ck(r('overlay.innerHTML.includes(resultCoinsMarkup())'));ck(r('overlay.innerHTML').includes('<span>1,644</span><canvas id="resultCoinIcon"'));
ck(r('overlay.innerHTML').includes('aria-label="coins">coins</canvas><span>collected</span>'));ck(!r('overlay.innerHTML').includes("+1644 coins"));eq(r('glyphCalls'),[[12,12]]);
r('retryRun();gameOver()');ck(r('overlay.innerHTML').includes('<span>0</span><canvas id="resultCoinIcon"'));eq(r('glyphCalls.length'),2);
r('showHome();startLevel(0);runCoins=12;gameOver()');ck(r('overlay.innerHTML').includes('<span>12</span><canvas id="resultCoinIcon"'));eq(r('glyphCalls.length'),3);
r('showHome();startLevel(0);runCoins=27;levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true;completeLevel();showLevelResult()');ck(r('overlay.innerHTML').includes('<span>27</span><canvas id="resultCoinIcon"'));eq(r('glyphCalls.length'),4);
// Hyperdrive feeds the same live points counter and BEST, not only hidden distance.
b=boot("2026-12-26T23:46:00Z",{stock:{boost:3,doubleScore:3}},new Map([["afterimageWeaveBest","100"],["afterimage.progress.v1",JSON.stringify({stock:{boost:3,doubleScore:3}})]]));r=b.run;
r('let calls=[];ctx.fillText=(v,x,y)=>calls.push([String(v),x,y]);startGame();score=80;metres=60;usePower("boost")');
eq(r('jet.distance'),350);eq(r('profile.stock.boost'),2);
r('update(.6)');ck(r('score>80&&score<430'));const half=r('score');eq(hud(),"BEST "+Math.max(100,half));
r('pauseGame();update(5)');eq(r('score'),half);r('resumeGame();update(jet.duration-jet.time)');
eq(r('score'),430);eq(r('metres'),410);eq(r('best'),430);eq(hud(),"BEST 430");eq(r('calls.find(c=>c[1]===W/2&&c[2]===42)[0]'),"430");
ck(r('popups.some(p=>p.text==="+350 POINTS")'));eq(r('jet'),null);
r('gameOver();retryRun()');eq(hud(),"BEST 430");
r('usePower("doubleScore");usePower("boost");update(jet.duration)');eq(r('score'),700);eq(hud(),"BEST 700");ck(r('popups.some(p=>p.text==="+700 POINTS")'));
r('gameOver();retryRun();collectDrop({kind:"boost"});doubleScore=jet.duration/2;update(jet.duration)');
eq(r('score'),525);eq(hud(),"BEST 700");
r('gameOver();retryRun();collectDrop({kind:"boost"});update(jet.duration)');eq(r('score'),350);eq(r('metres'),350);
r('gameOver();showHome();startLevel(0)');ck(!r('collectDrop({kind:"boost"})'));eq(r('score'),0);
ck(r('upgradedDescription("boost").includes("350 points")'));
// Nova Streak branding is visible in every major surface; legacy save IDs remain compatible.
b=boot("2026-12-26T09:00:00Z",{coins:735,owned:[0,1],skin:1,ownedTrails:[0,1,2],trail:2,clearedLevels:12,stock:{magnet:3}},null);r=b.run;
ck(html.includes("<title>NOVA STREAK</title>"));ck(html.includes('aria-label="Loading NOVA STREAK"'));ck(!/\bAFTERIMAGE\b|\bAfterimage\b/.test(html));
eq(r('profile.coins'),735);eq(r('profile.skin'),1);eq(r('profile.trail'),2);eq(r('profile.clearedLevels'),12);eq(r('profile.stock.magnet'),3);
ck(html.includes('<h1 class="homeBrand">NOVA STREAK</h1>'));
r('showPanel("levels")');ck(r('overlay.innerHTML.includes("Launch Bay")&&overlay.innerHTML.includes("Stellar Apex")'));
r('showPanel("achievements")');ck(r('overlay.innerHTML.includes("Nova Streak Veteran")'));
r('showPanel("profile")');ck(r('overlay.innerHTML.includes("Nova Streak combos")'));
eq(r('weaveTitles[5]'),"NOVA STREAK");eq(r('levels.length'),75);
r('startGame();for(const offset of [40,-40,40,-40,40])awardPass({type:"spinner",crossingOffset:offset});gameOver()');ck(r('overlay.innerHTML.includes("Nova Streak combos: 1")'));

// 50-stage campaign, Endless-only Hyperdrive and expanded cosmetics.
b=boot("2026-12-26T09:00:00Z",{coins:50000,clearedLevels:25,levelBest:Array.from({length:25},(_,i)=>100+i),owned:[0,15,19],skin:15,ownedTrails:[0,1,8],trail:8,stock:{boost:3,magnet:2}});r=b.run;
eq(r('profile.clearedLevels'),25);eq(r('profile.levelBest.length'),75);eq(r('profile.levelBest.slice(0,25)'),Array.from({length:25},(_,i)=>100+i));ck(r('profile.owned.includes(19)'));eq(r('profile.skin'),15);eq(r('profile.trail'),8);
ck(r('levelUnlocked(25)'));ck(!r('levelUnlocked(26)'));ck(r('levels.every(l=>l.route.length&&l.route.every(p=>PATTERNS.includes(p)))'));eq(r('new Set(levels.map(l=>l.name)).size'),75);
for(let i=25;i<75;i++){
 ck(r('levels['+i+'].route.join()!==levels['+(i-1)+'].route.join()'));
 ck(r('levels['+i+'].speed>levels['+(i-1)+'].speed'));
 ck(r('levels['+i+'].interval<levels['+(i-1)+'].interval'));
 ck(r('levels['+i+'].reward>levels['+(i-1)+'].reward'));
}
r('showPanel("levels")');ck(r('overlay.innerHTML.includes("25 / 75 completed")'));ck(r('overlay.innerHTML.includes("Hyperdrive is unavailable in levels")'));
ck(r('startLevel(25)'));ck(b.ids.useBoost.classes.has("hidden"));ck(b.ids.useBoost.disabled);ck(b.ids.runTools.classes.has("levelTools"));
ck(!r('usePower("boost")'));ck(!r('collectDrop({kind:"boost"})'));eq(r('profile.stock.boost'),3);eq(r('jet'),null);
for(const roll of [.01,.25,.36,.6,.9]){r('loot=[];obstacles=[];rareAt=0;nextTrail=nextSingle=999;Math.random=()=>'+roll+';tickLoot(.01,350)');ck(r('loot.some(d=>d.kind!=="coin")'));ck(!r('loot.some(d=>d.kind==="boost")'))}
ck(r('usePower("magnet")'));eq(r('profile.stock.magnet'),1);
r('let prevCoins=profile.coins;levelRun.cleared=levels[25].route.length');ck(!r('completeLevel()'));r('levelRun.finishCrossed=true');ck(r('completeLevel()'));eq(r('profile.coins-prevCoins'),650);eq(r('profile.clearedLevels'),26);ck(!r('completeLevel()'));
r('showLevelResult()');ck(r('overlay.innerHTML.includes("NEXT LEVEL")'));ck(r('levelUnlocked(26)'));
r('showHome();startGame()');ck(!b.ids.useBoost.classes.has("hidden"));ck(!b.ids.runTools.classes.has("levelTools"));ck(r('usePower("boost")'));eq(r('profile.stock.boost'),2);ck(r('jet!==null'));r('tickJet(10);gameOver();showHome()');
r('profile.coins=200000;saveProfile()');for(const [i,name,cost] of [[20,"Basketball",5350],[21,"Football",7350],[22,"UFO",20650]]){eq(r('catalog['+i+'].slice(0,2)'),[name,cost]);r('let cBefore'+i+'=profile.coins');ck(r('equip('+i+')'));eq(r('profile.coins'),r('cBefore'+i+'-cosmeticPrice("skin",'+i+')'));r('drawAvatar(ctx,50,50,'+i+');startGame()');eq(r('player.radius'),11);r('drawPlayer();gameOver();showHome()')}
r('showPanel("shop")');for(const label of ["Basketball","Football","UFO"])ck(r('overlay.innerHTML.includes("'+label+'")'));ck(r('overlay.innerHTML.indexOf("id=\\"look22\\"")<overlay.innerHTML.indexOf("id=\\"look15\\"")'));eq(r('catalog[15][0]'),"Starship Rocket");
eq(r('trailCatalog.length'),56);
for(const [i,cost] of [[9,1800],[10,3200],[11,6500],[12,12000]]){r('let trailBefore'+i+'=profile.coins');ck(r('equipTrail('+i+')'));eq(r('profile.coins'),r('trailBefore'+i+'-cosmeticPrice("trail",'+i+')'));r('drawTrailPreview(ctx,trailCatalog['+i+']);startGame();tickTrail(.04);tickTrail(.04);drawNeonTrail();gameOver();showHome()')}
let switched=boot("2026-12-26T09:00:00Z",null,b.storage);eq(switched.run('profile.skin'),22);eq(switched.run('profile.trail'),12);eq(switched.run('profile.clearedLevels'),26);eq(switched.run('profile.levelBest[0]'),100);eq(switched.run('profile.stock.boost'),2);

// Full-screen Coin Rush: dense immediately, stable row spacing as speed changes,
 // actual pickup credit only, paused timer, rare pickup and finite cleanup.
for(const [width,height] of [[320,568],[390,844],[430,932],[1440,900]]){
 b=boot("2026-12-27T00:01:00Z");r=b.run;
 r('window.innerWidth='+width+';window.innerHeight='+height+';resize();startGame()');
 ck(!r('buyPower("rush")'));ck(r('collectDrop({kind:"rush"})'));eq(r('coinRush'),15);
 eq(r('runCoins'),0);eq(r('profile.coins'),0);
 ck(r('loot.every(d=>d.kind==="coin")'));ck(r('loot.some(d=>d.y>player.y)'));
 ck(r('loot.length>100&&loot.length<1500'));
 ck(r('Math.min(...loot.map(d=>d.x*W))<=13&&Math.max(...loot.map(d=>d.x*W))>=W-13.001'));
 ck(r('Math.min(...loot.map(d=>d.y))===0&&Math.max(...loot.map(d=>d.y))>=H'));
 ck(r('(()=>{const row=loot.filter(d=>d.y===0);return row.every((d,i)=>i===0||(d.x-row[i-1].x)*W<=rushSpacingPx+1e-7)})()'));
 if(width<=430)eq(r('rushSpacingPx'),22);
 r('let initCount=loot.length;update(.5)');ck(r('runCoins>0'));eq(r('profile.coins'),r('runCoins'));eq(r('obstacles.length'),0);
 ck(r('loot.length<1600'));ck(r('rushRowY>=0&&rushRowY<rushSpacingPx'));r('drawLoot()');
 const before=r('coinRush'),coins=r('runCoins');r('pauseGame();update(3)');eq(r('coinRush'),before);eq(r('runCoins'),coins);
 r('resumeGame();doubleCoins=30;profile.stock.magnet=1;updateRunTools();update(.5)');ck(r('runCoins>'+coins));eq(r('profile.coins'),r('runCoins'));
 r('for(let j=0;j<15;j++)if(coinRush>0)tickCoinRush(Math.min(1/60,coinRush),330)');
 ck(r('rushRowY>=0&&rushRowY<rushSpacingPx'));ck(r('loot.length<1600'));
 r('while(coinRush>0)tickCoinRush(Math.min(1/60,coinRush),330)');
 eq(r('coinRush'),0);eq(r('loot.length'),0);eq(r('obstacles.length'),0);eq(r('spawnTimer'),.75);
 ck(r('popups.some(p=>p.text==="RUSH COMPLETE")'));
}
b=boot("2026-12-27T00:02:00Z");r=b.run;
r('let draws=0,created=0;document.createElement=()=>{created++;return {getContext:()=>ctx}};ctx.drawImage=()=>draws++;startGame();collectDrop({kind:"rush"});drawLoot();drawLoot()');eq(r('created'),1);ck(r('draws>500'));
// Rush remains rarer, but purchased/stored magnets can be used during it.
 // A magnet picked up on the track blocks other free power-up stacking.
b=boot("2026-12-27T00:05:00Z",{stock:{magnet:3,doubleCoins:2,doubleScore:2}});r=b.run;
eq(r('Array.from({length:1000},(_,i)=>rarePowerKind((i+.5)/1000,false)).filter(k=>k==="rush").length'),100);
eq(r('Array.from({length:1000},(_,i)=>rarePowerKind((i+.5)/1000,true)).filter(k=>k==="rush").length'),150);
eq(r('Array.from({length:1000},(_,i)=>rarePowerKind((i+.5)/1000,false)).filter(k=>k==="boost").length'),350);
ck(r('Array.from({length:1000},(_,i)=>rarePowerKind((i+.5)/1000,true)).every(k=>k!=="boost")'));
r('startGame();loot.push({kind:"rush",x:.5,y:100},{kind:"coin",x:.5,y:120});collectDrop({kind:"magnet"})');eq(r('magnet'),8);eq(r('profile.stock.magnet'),3);ck(!r('loot.some(d=>d.kind==="rush")'));ck(r('loot.some(d=>d.kind==="coin")'));ck(!r('canActivate("rush")'));ck(!r('collectDrop({kind:"rush"})'));eq(r('coinRush'),0);
r('rareAt=0;nextTrail=nextSingle=999;Math.random=()=>.60;tickLoot(.01,275)');ck(!r('loot.some(d=>d.kind==="rush")'));
r('tickMagnet(10)');ck(r('canActivate("rush")'));ck(r('collectDrop({kind:"rush"})'));eq(r('coinRush'),15);eq(r('magnet'),0);
ck(!r('canActivate("magnet")'));ck(r('canActivate("magnet","stock")'));ck(!b.ids.useMagnet.disabled);
ck(!r('collectDrop({kind:"magnet"})'));eq(r('profile.stock.magnet'),3);eq(r('magnet'),0);
ck(r('usePower("magnet")'));eq(r('magnet'),8);eq(r('profile.stock.magnet'),2);eq(r('coinRush'),15);ck(b.ids.useMagnet.disabled);
ck(!r('usePower("magnet")'));eq(r('profile.stock.magnet'),2);ck(!r('collectDrop({kind:"rush"})'));
ck(r('usePower("doubleCoins")'));ck(r('usePower("doubleScore")'));eq(r('doubleCoins'),30);eq(r('doubleScore'),30);
r('pauseGame();resumeGame()');ck(!r('usePower("magnet")'));ck(b.ids.useMagnet.disabled);
r('for(let i=0;i<9*60;i++)tickCoinRush(1/60,275)');eq(r('magnet'),0);ck(r('coinRush>0'));ck(!b.ids.useMagnet.disabled);ck(r('usePower("magnet")'));eq(r('profile.stock.magnet'),1);
r('while(coinRush>0)tickCoinRush(Math.min(1/60,coinRush),275)');eq(r('coinRush'),0);ck(r('magnet>0'));ck(!r('canActivate("rush")'));r('tickMagnet(10)');ck(r('canActivate("rush")'));
r('gameOver();showHome();startLevel(0);collectDrop({kind:"rush"})');eq(r('coinRush'),15);ck(!r('collectDrop({kind:"magnet"})'));ck(r('usePower("magnet")'));eq(r('magnet'),8);eq(r('profile.stock.magnet'),0);
r('gameOver();showHome();startGame();profile.stock.rush=1');ck(!r('usePower("rush")'));eq(r('profile.stock.rush'),1);
// A stocked magnet started before a Rush blocks new free Rush pickups too.
r('profile.stock.magnet=1;usePower("magnet");rareAt=0;nextTrail=nextSingle=999;Math.random=()=>.60;tickLoot(.01,275)');ck(!r('loot.some(d=>d.kind==="rush")'));ck(!r('collectDrop({kind:"rush"})'));eq(r('coinRush'),0);
// Newly released sports characters and premium effects use append-only cosmetic IDs.
b=boot("2026-12-26T23:52:00Z",{coins:100000,owned:[0,15,22],skin:22,ownedTrails:[0,1,12],trail:12});r=b.run;
eq(r('catalog.length'),88);eq(r('trailCatalog.length'),56);eq(r('profile.skin'),22);eq(r('profile.trail'),12);
for(const [i,name,cost] of [[23,"Tennis Ball",5000],[24,"Baseball",6350]]){
 eq(r('catalog['+i+'].slice(0,2)'),[name,cost]);const before=r('profile.coins'),actual=r('cosmeticPrice("skin",'+i+')');
 ck(r('equip('+i+')'));eq(r('profile.coins'),before-actual);ck(r('equip('+i+')'));eq(r('profile.coins'),before-actual);
 r('drawAvatar(ctx,50,50,'+i+',3.5);startGame();drawPlayer()');eq(r('player.radius'),11);r('gameOver();showHome()');
}
eq(r('catalog[15][0]'),"Starship Rocket");eq(r('catalog[15][1]'),25000);
r('showPanel("shop")');ck(r('overlay.innerHTML.includes("Tennis Ball")'));ck(r('overlay.innerHTML.includes("Baseball")'));
for(const [i,name,cost,style] of [[13,"Fire Trail",30000,"fire"],[14,"Snow Trail",36000,"snow"]]){
 eq(r('[trailCatalog['+i+'][0],trailCatalog['+i+'][1],trailCatalog['+i+'][3]]'),[name,cost,style]);
 ck(r('trailCatalog['+i+'][1]>Math.max(...trailCatalog.slice(0,13).map(t=>t[1]))'));
 const before=r('profile.coins'),actual=r('cosmeticPrice("trail",'+i+')');ck(r('equipTrail('+i+')'));eq(r('profile.coins'),before-actual);
 ck(r('equipTrail('+i+')'));eq(r('profile.coins'),before-actual);
 r('drawTrailPreview(ctx,trailCatalog['+i+']);startGame();for(let k=0;k<20;k++)tickTrail(.04);drawNeonTrail();settings.reducedMotion=true;drawNeonTrail();settings.reducedMotion=false;gameOver();showHome()');
}
r('showPanel("trails")');ck(r('overlay.innerHTML.includes("Fire Trail")'));ck(r('overlay.innerHTML.includes("Snow Trail")'));
let cosmeticReload=boot("2026-12-26T23:53:00Z",null,b.storage);
eq(cosmeticReload.run('profile.skin'),24);eq(cosmeticReload.run('profile.trail'),14);
ck(cosmeticReload.run('profile.owned.includes(23)&&profile.owned.includes(24)&&profile.ownedTrails.includes(13)&&profile.ownedTrails.includes(14)'));
b=boot("2026-12-26T23:53:00Z");r=b.run;ck(!r('equip(23)'));ck(!r('equipTrail(13)'));ck(!r('equipTrail(14)'));eq(r('profile.coins'),0);

// Expert levels append after Nova Streak; completed players unlock level 51, not all 75.
b=boot("2026-12-27T03:10:00Z",{coins:1000,clearedLevels:50,levelBest:Array.from({length:50},(_,i)=>i+10)});r=b.run;
eq(r('levels[49].name'),"Lattice collapse");ck(r('levels[49].route.length>=18'));ck(r('levels[49].speed>400'));
ck(r('levels[50].route.length>=18'));ck(r('levels[74].route.length>=22'));eq(r('levels[74].name'),"Stellar Apex");
eq(r('profile.levelBest.slice(0,50)'),Array.from({length:50},(_,i)=>i+10));eq(r('profile.levelBest.slice(50)'),Array(25).fill(0));
ck(r('levelUnlocked(50)'));ck(!r('levelUnlocked(51)'));ck(!r('levelUnlocked(74)'));
r('showPanel("levels")');ck(r('overlay.innerHTML.includes("50 / 75 completed")'));ck(r('overlay.innerHTML.includes("Stellar Apex")'));
ck(r('startLevel(50)'));ck(!r('collectDrop({kind:"boost"})'));r('levelRun.cleared=levels[50].route.length;levelRun.finishCrossed=true;score=800;completeLevel();showLevelResult()');eq(r('profile.clearedLevels'),51);eq(r('profile.coins'),2550);eq(r('profile.levelBest[50]'),r('levels[50].baseline+800'));ck(r('levelUnlocked(51)'));
let expertReload=boot("2026-12-27T03:10:00Z",null,b.storage);eq(expertReload.run('profile.clearedLevels'),51);eq(expertReload.run('profile.levelBest[50]'),expertReload.run('levels[50].baseline+800'));
// Free Ion Stream starter trail: equip on first launch, preserve saved selections and wallet.
b=boot("2026-12-26T09:00:00Z");r=b.run;
eq(r('profile.ownedTrails'),[0,1]);eq(r('profile.trail'),1);eq(r('trailCatalog[1][1]'),0);eq(r('profile.coins'),0);
r('showPanel("trails")');ck(r('overlay.innerHTML.includes("Ion Stream")&&overlay.innerHTML.includes("Equipped</small>")'));ck(r('overlay.innerHTML.includes("No Trail")&&overlay.innerHTML.includes("Owned</small>")'));
r('startGame();tickTrail(.04);tickTrail(.04)');ck(r('trailHistory.length>=2'));r('drawNeonTrail()');
r('showHome();equipTrail(0);startGame();tickTrail(.04)');eq(r('trailHistory.length'),0);eq(r('profile.trail'),0);eq(r('profile.coins'),0);
let trailReload=boot("2026-12-26T09:00:00Z",null,b.storage);r=trailReload.run;eq(r('profile.trail'),0);eq(r('profile.ownedTrails'),[0,1]);
ck(r('equipTrail(1)'));eq(r('profile.coins'),0);eq(r('profile.trail'),1);ck(!r('equipTrail(2)'));eq(r('profile.coins'),0);
r('profile.coins=2000;saveProfile();let emberTrailBalance=2000-cosmeticPrice("trail",2)');ck(r('equipTrail(2)'));eq(r('profile.coins'),r('emberTrailBalance'));eq(r('profile.trail'),2);eq(r('profile.ownedTrails'),[0,1,2]);
ck(r('equipTrail(2)'));eq(r('profile.coins'),r('emberTrailBalance'));ck(r('equipTrail(1)'));eq(r('profile.coins'),r('emberTrailBalance'));
r('equipTrail(2)');trailReload=boot("2026-12-26T09:00:00Z",null,trailReload.storage);eq(trailReload.run('profile.trail'),2);
for(const [savedTrail,expected] of [[0,0],[1,1],[2,2],[99,1]]){
 const migrated=boot("2026-12-26T09:00:00Z",{coins:900,ownedTrails:[0,2,99],trail:savedTrail,owned:[0,1],skin:1,clearedLevels:3,stock:{magnet:2}});
 eq(migrated.run('profile.ownedTrails'),[0,1,2]);eq(migrated.run('profile.trail'),expected);eq(migrated.run('profile.coins'),900);eq(migrated.run('profile.skin'),1);eq(migrated.run('profile.clearedLevels'),3);eq(migrated.run('profile.stock.magnet'),2);
}
eq(boot("2026-12-26T09:00:00Z",{coins:123}).run('profile.trail'),1);

// Risk rewards: actual alternating close calls, one bonus per successful chain.
b=boot("2026-12-26T09:00:00Z");r=b.run;
r('startGame();let heard=[];playCue=k=>heard.push(k);for(const off of [40,-40,40,-40])awardPass({type:"spinner",crossingOffset:off})');
eq(r('weave'),4);eq(r('score'),250);eq(r('profile.coins'),0);
r('awardPass({type:"spinner",crossingOffset:40})');eq(r('weave'),5);eq(r('score'),475);eq(r('runCoins'),5);eq(r('profile.coins'),5);eq(r('profile.stats.weaveStreaks'),1);eq(r('runStreaks'),1);eq(r('profile.total'),5);eq(r('pendingCoinVisuals()'),5);
ck(r('popups.at(-1).text.includes("NOVA STREAK")'));eq(JSON.parse(b.storage.get("afterimage.progress.v1")).coins,5);
r('awardPass({type:"spinner",crossingOffset:-40})');eq(r('score'),600);eq(r('profile.coins'),5);eq(r('runStreaks'),1);
r('awardPass({type:"triangle",crossingOffset:90})');eq(r('weave'),0);eq(r('lastSide'),0);
r('for(const off of [40,-40,40,-40,40])awardPass({type:"spinner",crossingOffset:off})');eq(r('runStreaks'),2);eq(r('profile.coins'),10);
r('collectDrop({kind:"shield"});for(const off of [40,-40,40,-40,40])awardPass({type:"spinner",crossingOffset:off})');eq(r('weave'),0);eq(r('profile.coins'),10);
r('shield=0;awardPass({type:"spinner",crossingOffset:40,crossingProtected:true})');eq(r('weave'),0);
r('for(const off of [40,-40,40,-40,40])awardPass({type:"spinner",crossingOffset:off})');eq(r('profile.coins'),15);
r('collectDrop({kind:"boost"})');eq(r('weave'),0);
r('metres=99;gameOver()');eq(r('profile.starter100Claimed'),false);eq(r('profile.coins'),15);ck(r('overlay.innerHTML.includes("Reach 100 m in Endless")'));
r('retryRun();metres=100;gameOver()');eq(r('profile.starter100Claimed'),true);eq(r('profile.coins'),55);eq(r('runStarterReward'),40);ck(r('overlay.innerHTML.includes("First 100 m reward")'));
r('retryRun();metres=150;gameOver()');eq(r('profile.coins'),55);eq(r('runStarterReward'),0);
let savedStreaks=boot("2026-12-26T09:00:00Z",null,b.storage);
eq(savedStreaks.run('profile.stats.weaveStreaks'),3);eq(savedStreaks.run('profile.starter100Claimed'),true);eq(savedStreaks.run('profile.coins'),55);
savedStreaks.run('startGame();metres=150;gameOver()');eq(savedStreaks.run('profile.coins'),55);
b=boot("2026-12-26T09:00:00Z");r=b.run;r('startLevel(0);metres=200;gameOver()');eq(r('profile.starter100Claimed'),false);eq(r('profile.coins'),0);
// Pressure is wave-based, all families eligible from launch, and recoveries are guaranteed.
r('startGame()');ck(r('patternWeights().every(x=>x>0)'));let initialHard=r('patternWeights().reduce((n,w,i)=>n+(HARD_PATTERNS.has(PATTERNS[i])?w:0),0)/patternWeights().reduce((a,b)=>a+b,0)');
r('spawnedWaves=80');let lateHard=r('patternWeights().reduce((n,w,i)=>n+(HARD_PATTERNS.has(PATTERNS[i])?w:0),0)/patternWeights().reduce((a,b)=>a+b,0)');ck(lateHard>initialHard);
r('startGame();Math.random=()=>.99;recordWave("wall");recordWave("pair")');ck(r('recoveryWaves>0'));ck(r('patternWeights().every((w,i)=>!HARD_PATTERNS.has(PATTERNS[i])||w===0)'));ck(!r('HARD_PATTERNS.has(chooseHazardPattern())'));
r('recordWave("triangle")');eq(r('recoveryWaves'),0);eq(r('difficultyProfile(0).speed'),275);ck(r('difficultyProfile(300).speed<485'));
for(const view of [[320,568],[390,844],[430,932]]){r('W='+view[0]+';H='+view[1]+';window.innerWidth=W;window.innerHeight=H;resize();startGame()');ck(r('wallGeometry({y:player.y,height:24,gapPosition:.5,gapScale:.78}).gap>=56'));ck(!r('hitsObstacle({type:"wall",y:player.y,height:24,gapPosition:.5,gapScale:.78},W/2,player.y,player.radius)'))}
// Friend challenge is a validated, purely informational target; no client link can mint rewards.
b=boot("2026-12-26T09:00:00Z",null,null,false,"https://farhaaz786.github.io/Afterimage/?challenge=50");r=b.run;
eq(r('friendTarget'),50);ck(b.ids.friendChallenge.innerHTML.includes("Beat 50"));
eq(r('friendChallengeURL(123)'),"https://farhaaz786.github.io/Afterimage/?challenge=123");
eq(r('friendChallengeURL(123,"https://example.test/record-test-15.html?challenge=777")'),"https://example.test/?challenge=123");
for(const v of ["?challenge=-10","?challenge=0","?challenge=1000000000000","?challenge=<script>","?challenge=10.5","?notchallenge=5"])eq(r('parseFriendTarget('+JSON.stringify(v)+')'),0);
r('startGame();score=50;gameOver()');ck(r('overlay.innerHTML.includes("1 more point to beat")'));ck(r('overlay.innerHTML.includes("CHALLENGE A FRIEND")'));ck(r('overlay.innerHTML.indexOf("TRY AGAIN")<overlay.innerHTML.indexOf("nextRunGoal")'));eq(r('profile.coins'),0);
r('retryRun();score=51;gameOver()');ck(r('overlay.innerHTML.includes("Friend challenge beaten!")'));eq(r('profile.coins'),0);
r('showHome();clearFriendTarget()');eq(r('friendTarget'),0);ck(b.ids.friendChallenge.classes.has("hidden"));
r('startLevel(0);score=200;gameOver()');ck(!r('overlay.innerHTML.includes("CHALLENGE A FRIEND")'));
// Endless: shared collision geometry, stable escape routes, and full-width
// wave-to-wave recovery at the original high-speed cap.
for(const [width,height] of [[320,568],[390,844],[430,932]]){
 const test=boot("2026-12-27T03:00:00Z"),s=test.run;
 s('window.innerWidth='+width+';window.innerHeight='+height+';resize();startGame();');
 eq(s('SPECIAL_PATTERNS.length'),7);
 ck(s('SPECIAL_PATTERNS.every(p=>PATTERNS.includes(p)&&HARD_PATTERNS.has(p))'));
 ck(s("SPECIAL_PATTERNS.every(p=>levels.some(l=>l.route.includes(p)))"));
 for(const variant of s('SPECIAL_PATTERNS')){
  for(const side of [-1,1]){
   const spec=JSON.stringify({variant,side,type:"special",passed:false});
   ck(s('(()=>{const o='+spec+';for(let phase=0;phase<6;phase+=1.7){o.phase=phase;for(let y=-35;y<H+110;y+=3){o.y=y;const x=specialSafeX(o);if(x<PLAY_LEFT*W||x>PLAY_RIGHT*W||hitsObstacle(o,x,player.y,player.radius))return false;}}return true})()'),variant+" safe exit "+width+" side "+side);
   ck(s('(()=>{const o={...'+spec+',y:player.y,phase:1};const shapes=specialGeometry(o);return shapes.length>0&&shapes.every(a=>hitsObstacle(o,a.kind==="rect"?a.x+a.w/2:a.x,a.kind==="rect"?a.y+a.h/2:a.y,player.radius))})()'),variant+" actual collision "+width);
   ck(s('(()=>{const previous=ctx.fillText,labels=[];ctx.fillText=(...args)=>labels.push(args[0]);try{drawObstacle({...'+spec+',y:H*.30,phase:1});drawObstacle({...'+spec+',y:player.y,phase:1});return labels.length===0}finally{ctx.fillText=previous}})()'),variant+" no hazard text");
   ck(s('(()=>{const previous=ctx.stroke,colors=[];ctx.stroke=()=>colors.push(ctx.strokeStyle);try{drawObstacle({...'+spec+',y:H*.30,phase:1});drawObstacle({...'+spec+',y:player.y,phase:1});return !colors.includes("#75dfe7")}finally{ctx.stroke=previous}})()'),variant+" no blue escape-route chevrons");
   ck(s('(()=>{const o={...'+spec+',y:player.y,phase:1},limit=SPECIAL_HAZARDS[o.variant];return specialGeometry(o).every(shape=>shape.kind!=="polygon"||shape.points.every(([x,y])=>y<=o.y+limit.front+1e-8&&y>=o.y-limit.rear-1e-8))})()'),variant+" silhouette inside collision envelope");
  }
 }
 ck(s('!specialHits({type:"special",variant:"laserSweep",y:0,side:-1},20,0,11)'),"laser warning itself harmless");
 ck(s(`(()=>{const a={type:"special",variant:"crossfire",side:-1,y:player.y-120,phase:0};const before=specialGeometry(a);a.y+=20;const after=specialGeometry(a);return before.length===2&&before.every((shape,i)=>shape.points.length===4&&(shape.points[0][0]-shape.x)*(after[i].x-shape.x)>0&&shape.points[0][1]>shape.y)&&before[0].x<after[0].x&&before[1].x>after[1].x})()`),"crossfire arrow tips follow diagonal motion");
 ck(s('SPECIAL_VISUALS.crossfire.color!==DEFAULT_HAZARDS.main&&SPECIAL_VISUALS.crossfire.color!==DEFAULT_HAZARDS.twist'));
 ck(s('specialGeometry({type:"special",variant:"splittingShards",side:1,y:-35,phase:0}).length===1&&specialGeometry({type:"special",variant:"splittingShards",side:1,y:player.y,phase:0}).length===2'));

 s('startGame();Math.random=()=>.5;chooseHazardPattern=()=>"laserSweep";obstacles=[{type:"wall",gapPosition:0,height:24,y:-25,passed:false}]');
 eq(s('spawnObstacle()'),null);eq(s('pendingEndlessPattern'),"laserSweep");eq(s('spawnedWaves'),0);eq(s('obstacles.length'),1);
 s('obstacles[0].y=600;obstacles[0].passed=true');ck(s('spawnObstacle()!==null'));eq(s('spawnedWaves'),1);eq(s('pendingEndlessPattern'),null);
 s('rewindUnfinishedWaves();');eq(s('pendingEndlessPattern'),null);
 // Real update loop: alternate old and new formations, without immunity.
 s(`startGame();spawnedWaves=120;fallSpeed=difficultyProfile().speed;nextTrail=nextSingle=rareAt=sparkTimer=10000;
 let route=["trigate","laserSweep","pair","orbitalBlades","sweepgate","pulseMine","cascade","crossfire","bladebank","closingGate","mixed","splittingShards","wall","phantomTrail"];
 chooseHazardPattern=()=>route[(spawnedWaves-120)%route.length];`);
 const sim=s(`(()=>{
  let frames=0,seen=new Set();
  while(state==="playing"&&frames<60*180&&spawnedWaves<148){
   frames++;
   const next=obstacles.filter(o=>!o.passed).sort((a,b)=>b.y-a.y)[0];
   if(next){
    if(next.type==="special"){player.targetXRatio=specialSafeX(next)/W;seen.add(next.variant);}
    else if(next.type==="wall"){
     const forecast={...next};advanceObstacle(forecast,fallSpeed,Math.max(0,(player.y-next.y)/fallSpeed));player.targetXRatio=wallGeometry(forecast).center/W;
    }else if(next.y<player.y){
     const row=obstacles.filter(o=>!o.passed&&Math.abs(o.y-next.y)<.01);
     if(row.some(o=>o.pairSide))player.targetXRatio=.5;
     else{
      const eta=Math.max(0,(player.y-next.y)/fallSpeed);
      const predicted=row.map(o=>{const p={...o};const n=Math.max(1,Math.ceil(eta*60));for(let i=0;i<n;i++)advanceObstacle(p,fallSpeed,eta/n);return p});
      let bestVal=-Infinity,choice=player.targetXRatio;
      for(let i=0;i<=40;i++){
       const ratio=corridorX(i/40),margin=Math.min(...predicted.map(o=>Math.abs(W*ratio-obstacleX(o))-o.size*HAZARD_RADIUS[o.type]-player.radius));
       const val=(margin>8?1000:0)+margin-.35*Math.abs(W*ratio-playerX())-.10*Math.abs(W*ratio-player.targetXRatio*W);
       if(val>bestVal){bestVal=val;choice=ratio;}
      }
      player.targetXRatio=choice;
     }
    }
   }
   update(1/60);
  }
  return {state,waves:spawnedWaves,seen:[...seen],frames,last:obstacles.filter(o=>!o.passed).sort((a,b)=>b.y-a.y).slice(0,4).map(o=>({type:o.type,variant:o.variant,y:o.y,x:obstacleX(o)})),x:playerX(),py:player.y}
 })()`);
 eq(sim.state,"playing",JSON.stringify(sim));eq(sim.waves,148,JSON.stringify(sim));eq(sim.seen.length,7);
}

// Launch readiness: backwards-compatible saves, duplicate-tab protection,
// deterministic cosmetic sales, and unchanged collection accounting.
{
 const key="afterimage.progress.v1",backup=key+".backup.v1";
 const start=boot("2026-12-27T10:00:00Z",{coins:12000,owned:[0,15],skin:15,ownedTrails:[0,1,13],trail:13,clearedLevels:50,stock:{boost:3}});
 const a=start.run;
 a("saveProfile()");const saved=start.storage.get(key);eq(start.storage.get(backup),saved);
 start.storage.set(key,"{truncated");
 const recovered=boot("2026-12-27T10:00:00Z",null,start.storage),q=recovered.run;
 eq(q("profile.coins"),12000);eq(q("profile.skin"),15);eq(q("profile.trail"),13);eq(q("profile.clearedLevels"),50);eq(q("profile.stock.boost"),3);ck(q("saveRecovered"));eq(start.storage.get(key),start.storage.get(backup));
 start.storage.set(key,"{}");
 const torn=boot("2026-12-27T10:00:00Z",null,start.storage);eq(torn.run("profile.coins"),12000);ck(torn.run("saveRecovered"));
 const other=boot("2026-12-27T10:00:00Z",null,start.storage);
 torn.run("profile.coins+=77;saveProfile()");ck(!other.run('buyPower("magnet")'));ck(other.run("saveConflict"));eq(JSON.parse(start.storage.get(key)).coins,12077);eq(JSON.parse(start.storage.get(key)).stock.magnet,0);
 const record=boot("2026-12-27T10:00:00Z",null,new Map([["afterimageWeaveBest","1"],["afterimageWeaveBest.backup.v1","9876"]]));eq(record.run("best"),9876);
 const d=boot("2026-12-27T23:59:59Z",{coins:50000}),z=d.run;
 for(const kind of ["skin","trail"]){
  const deal=z('cosmeticDeal("'+kind+'")');eq(deal.percent,15);eq(deal.price,Math.ceil(deal.base*.85));eq(z('cosmeticPrice("'+kind+'",'+deal.index+')'),deal.price);
  eq(z('cosmeticDeal("'+kind+'")'),deal);ck(z('cosmeticRarity("'+kind+'",'+deal.index+')')!==undefined);
  z('showPanel("'+(kind==="skin"?"shop":"trails")+'")');ck(z('overlay.innerHTML.includes("TODAY’S DEAL")'));ck(z('overlay.innerHTML.includes("Legendary")'));
 }
 eq(z('cosmeticPrice("skin",16)'),null);eq(z('cosmeticPrice("trail",1)'),0);eq(z('powerCatalog.magnet.price'),200);eq(z('powerCatalog.boost.price'),350);
 const quote=z('cosmeticDeal("skin")');d.setTime("2026-12-28T00:00:00Z");ck(!z('equip('+quote.index+',"'+quote.day+'")'));eq(z('profile.coins'),50000);
 const next=z('cosmeticDeal("skin")');ck(z('equip('+next.index+')'));eq(z('profile.coins'),50000-next.price);
 ck(z('equip('+next.index+')'));eq(z('profile.coins'),50000-next.price);
 const c=boot("2026-12-27T10:00:00Z",{coins:0}),w=c.run;
 w('startGame();loot=[{kind:"coin",x:.5,y:player.y},{kind:"coin",x:.2,y:50},{kind:"coin",x:.5,y:H+31},{kind:"coin",x:.5,y:player.y}]');
 w('advanceCoinFlow(0,0)');eq(w('runCoins'),2);eq(w('profile.coins'),2);eq(w('loot.length'),1);eq(w('loot[0].x'),.2);eq(JSON.parse(c.storage.get(key)).coins,2);
 w('loot=[];collectDrop({kind:"rush"});let initialLoot=loot.length;for(let i=0;i<100;i++)advanceCoinFlow(.008,330)');ck(w('loot.length<=initialLoot'));ck(w('profile.coins===runCoins'));eq(JSON.parse(c.storage.get(key)).coins,w('runCoins'));
 w('gameOver();showHome()');ck(w('profile.coins===runCoins'));eq(JSON.parse(c.storage.get(backup)).coins,w('runCoins'));
}

(async()=>{
 b=boot("2026-12-26T09:00:00Z",null,null,false,"https://farhaaz786.github.io/Afterimage/");r=b.run;
 r('startGame();score=123;gameOver();let shared=null;window.navigator={share:async value=>{shared=value}}');
 ck(await r('shareScore()'));eq(r('shared.url'),"https://farhaaz786.github.io/Afterimage/?challenge=123");ck(r('shared.text.includes("123")'));eq(r('shared.title'),"NOVA STREAK");ck(r('shared.text.includes("NOVA STREAK")'));
 r('let copied=null;window.navigator={clipboard:{writeText:async text=>{copied=text}}}');ck(await r('shareScore()'));ck(r('copied.includes("?challenge=123")'));eq(b.ids.shareFeedback.textContent,"Challenge link copied. Send it to a friend.");
 r('window.navigator={share:async ()=>{throw Object.assign(new Error("cancel"),{name:"AbortError"})}}');eq(await r('shareScore()'),false);
 r('window.navigator={clipboard:{writeText:async()=>{throw Error("unavailable")}}}');ck(await r('shareScore()'));eq(b.ids.shareLink.value,"https://farhaaz786.github.io/Afterimage/?challenge=123");ck(!b.ids.shareLink.classes.has("hidden"));
 // Score-card path renders local pixels and falls back to an image download.
 r('let downloaded=null;document.createElement=tag=>tag==="canvas"?{getContext:()=>ctx,toDataURL:()=>"data:image/png;base64,AA=="}:{click(){downloaded={name:this.download,href:this.href}}};window.navigator={};');
 ck(await r('shareScoreCard()'));eq(r('downloaded.name'),"nova-streak-123.png");ck(r('downloaded.href.startsWith("data:image/png")'));
 r('let cardShare=null;globalThis.File=class{constructor(parts,name,opts){this.name=name;this.type=opts.type}};globalThis.atob=()=>String.fromCharCode(0);window.navigator={canShare:()=>true,share:async opts=>{cardShare=opts}};');
 ck(await r('shareScoreCard()'));eq(r('cardShare.files[0].name'),"nova-streak-123.png");ck(r('cardShare.url.includes("challenge=123")'));
 r('retryRun()');eq(await r('shareScore()'),false);eq(await r('shareScoreCard()'),false);
 console.log(count+' premium polish assertions passed.');
})().catch(error=>{console.error(error);process.exitCode=1});
