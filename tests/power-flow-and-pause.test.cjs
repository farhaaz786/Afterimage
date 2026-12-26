const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");

test("Endless has richer coin paths, while levels keep the original coin cadence",()=>{
 const g=boot();g.setup();g.run("Math.random=()=>.5;addTrail();addSingleCoin()");
 assert.equal(g.run("loot.length"),10);assert.ok(g.run("nextTrail<3&&nextSingle<2"));
 g.run("state='menu';startLevel(0);Math.random=()=>.5;addTrail();addSingleCoin()");
 assert.equal(g.run("loot.length"),6);assert.ok(g.run("nextTrail>4&&nextSingle>3"));
});
test("shield protects against every hazard type for ten gameplay seconds, then normal collision returns",()=>{
 const g=boot();g.setup();g.run("collectDrop({kind:'shield'})");
 for(const p of ["triangle","spinner","twister","wall","minefield","zigzag","bladebank"]){
  g.run("player.xRatio=player.targetXRatio=.5;obstacles=[];spawnPattern('"+p+"');var o=obstacles[0];o.y=player.y;o.xRatio=player.xRatio;o.x=playerX();if(o.type==='wall'){o.gapPosition=0;player.xRatio=player.targetXRatio=.8}else{player.xRatio=player.targetXRatio=.5}if(o.type==='zigzag')o.phase=0;update(.01)");
  assert.equal(g.run("state"),"playing",p);
  assert.ok(g.run("!obstacles.includes(o)"),p);
 }
 g.run("obstacles=[];update(shield)");
 assert.equal(g.run("shield"),0);
 g.run("player.xRatio=player.targetXRatio=.5;obstacles=[{type:'triangle',xRatio:.5,y:player.y,size:17}];update(.01)");
 assert.equal(g.run("state"),"over");
});
test("Coin Rush is exactly 15 gameplay seconds: no hazards, reachable coins, fair resume",()=>{
 const g=boot();g.setup();g.run("spawnPattern('trigate');spawnTimer=0;collectDrop({kind:'rush'});draw()");
 assert.equal(g.run("coinRush"),15);assert.equal(g.run("obstacles.length"),0);
 assert.ok(g.run("loot.length>=30&&loot.every(d=>d.x>=PLAY_LEFT&&d.x<=PLAY_RIGHT)"));
 g.run("loot.push({kind:'coin',x:.5,y:player.y});update(.02)");
 assert.ok(g.run("runCoins>0"));
 g.run("update(14.5)");
 assert.equal(g.run("state"),"playing");assert.equal(g.run("obstacles.length"),0);
 assert.ok(g.run("coinRush>0&&coinRush<.6"));
 g.run("update(coinRush)");
 assert.equal(g.run("coinRush"),0);assert.equal(g.run("obstacles.length"),0);
 assert.ok(g.run("spawnTimer>.7"));g.run("update(.85)");
 assert.ok(g.run("obstacles.length>0"));
 assert.equal(boot(g.storage).run("profile.coins"),g.run("runCoins"));
});
test("boost generates a steerable flow of twenty gold coins, not free coins at activation",()=>{
 const g=boot();g.setup();g.run("collectDrop({kind:'boost'})");
 assert.equal(g.run("loot.length"),20);assert.equal(g.run("runCoins"),0);
 assert.ok(g.run("loot.every(d=>d.x>=PLAY_LEFT&&d.x<=PLAY_RIGHT)&&new Set(loot.map(d=>d.x)).size>10"));
 g.run("for(let i=0;i<141;i++){const nearest=loot.filter(d=>d.y<player.y+20).sort((a,b)=>b.y-a.y)[0];if(nearest)player.targetXRatio=nearest.x;update(1/60)}");
 assert.equal(g.run("jet"),null);assert.equal(g.run("metres"),350);
 assert.ok(g.run("runCoins>=12&&runCoins<=20"),g.run("runCoins"));
 assert.equal(g.run("loot.length"),0);
 assert.equal(boot(g.storage).run("profile.coins"),g.run("runCoins"));
});
test("Coin Rush and Hyperdrive rewind unfinished level waves, not the level reward",()=>{
 const g=boot();g.run("startLevel(0);spawnObstacle();spawnObstacle();levelRun.cleared=1;collectDrop({kind:'rush'})");
 assert.equal(g.run("levelRun.next"),1);assert.equal(g.run("levelRun.cleared"),1);assert.equal(g.run("levelRun.finishY"),null);
 g.run("update(15)");assert.equal(g.run("state"),"playing");
 assert.equal(g.run("profile.clearedLevels"),0);assert.equal(g.run("levelRun.cleared"),1);
 g.run("update(.85)");assert.ok(g.run("obstacles.some(o=>o.levelWave===1)"));
});
test("pause freezes every timer, wave, coin and distance; resume restores the run",()=>{
 for(const kind of ["shield","rush","boost","magnet"]){
  const g=boot();g.setup();g.run("collectDrop({kind:'"+kind+"'});update(.2)");
  const snap=()=>g.run("JSON.stringify({shield,coinRush,jet,magnet,metres,score,loot,obstacles,spawnTimer,rareAt,profile})");
  const before=snap();g.fire("pauseButton","click");assert.equal(g.run("state"),"paused");
  assert.ok(g.els.overlay.innerHTML.includes("RESUME"));
  g.run("update(20);draw()");assert.equal(snap(),before);
  assert.equal(g.run("usePower('boost')"),false);
  g.fire("overlay","click",{target:{closest:()=>({dataset:{go:"resume"},disabled:false})}});
  assert.equal(g.run("state"),"playing");g.run("update(.1)");assert.notEqual(snap(),before);
 }
});
test("Coin Rush is free-pickup only, with no purchase or wallet deduction",()=>{
 const g=boot({"afterimage.progress.v1":JSON.stringify({coins:1000,stock:{boost:2,magnet:1}})});
 assert.equal(g.run("profile.stock.shield+profile.stock.rush"),0);
 assert.equal(g.run("buyPower('shield')"),true);assert.equal(g.run("buyPower('rush')"),false);
 assert.equal(g.run("profile.coins"),550);assert.equal(g.run("profile.stock.rush"),0);
 g.run("showPanel('powers')");
 assert.ok(!g.els.overlay.innerHTML.includes('data-go="power-rush"'));
 const r=boot(g.storage);r.setup();
 assert.equal(r.run("usePower('shield')"),true);
 assert.equal(r.run("collectDrop({kind:'rush'})"),false);
 assert.equal(r.run("usePower('boost')"),false);assert.equal(r.run("profile.stock.boost"),2);
 assert.equal(r.run("usePower('magnet')"),true);
 r.run("update(10)");assert.equal(r.run("shield"),0);
 assert.equal(r.run("collectDrop({kind:'rush'})"),true);
 assert.equal(r.run("coinRush"),15);
});
test("any existing private-test Coin Rush inventory remains usable, but cannot be replenished",()=>{
 const g=boot({"afterimage.progress.v1":JSON.stringify({coins:1000,stock:{rush:1}})});
 g.setup();assert.equal(g.run("usePower('rush')"),true);
 assert.equal(g.run("profile.stock.rush"),0);
 assert.equal(g.run("buyPower('rush')"),false);
 assert.equal(g.run("profile.coins"),1000);
});
