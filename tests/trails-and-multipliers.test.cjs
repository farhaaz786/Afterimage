const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
test("older profiles keep all progress, and trails can be purchased and equipped independently",()=>{
 const g=boot({"afterimage.progress.v1":JSON.stringify({coins:18000,owned:[0,3],skin:3})});
 assert.equal(g.run("profile.trail"),1);
 assert.equal(g.run("equipTrail(14)"),false);
 assert.equal(g.run("equipTrail(8)"),true);
 assert.equal(g.run("profile.coins"),18000-g.run("cosmeticPrice('trail',8)"));
 assert.equal(g.run("profile.skin"),3);
 g.run("equipTrail(0);equipTrail(8);showPanel('trails')");
 assert.equal(g.run("profile.coins"),18000-g.run("cosmeticPrice('trail',8)"));
 assert.ok(g.els.overlay.innerHTML.includes("Prismatic Nova"));
 const r=boot(g.storage);assert.equal(r.run("profile.trail"),8);
 assert.equal(r.run("profile.skin"),3);
 assert.equal(r.run("equipTrail(1)"),true);
 assert.equal(r.run("equipTrail(0)"),true);
});
test("neon trail follows prior steering positions, fades, stays bounded and freezes on pause",()=>{
 const g=boot();g.setup();g.run("profile.coins=18000;equipTrail(8);player.targetXRatio=.77;update(.4);player.targetXRatio=.12;update(.4);draw()");
 assert.ok(g.run("trailHistory.length>10&&trailHistory.length<=29&&trailHistory.every(p=>p.age<=TRAIL_LIFE)"));
 assert.ok(g.run("Math.max(...trailHistory.map(p=>p.x))-Math.min(...trailHistory.map(p=>p.x))>.15"));
 assert.ok(g.paths.some(([type,color])=>type==="stroke"&&color==="#a28bff"));
 const snapshot=g.run("JSON.stringify(trailHistory)");
 g.run("pauseGame();update(2)");assert.equal(g.run("JSON.stringify(trailHistory)"),snapshot);
 g.run("resumeGame();resetGame()");assert.equal(g.run("trailHistory.length"),0);
});
test("each booster costs 200, lasts 30 seconds and stacks with the other but not itself",()=>{
 const g=boot();g.setup();g.run("profile.coins=800;buyPower('doubleCoins');buyPower('doubleScore');buyPower('doubleCoins');buyPower('doubleScore')");
 assert.equal(g.run("profile.coins"),0);
 assert.equal(g.run("usePower('doubleCoins')&&usePower('doubleScore')"),true);
 assert.equal(g.run("doubleCoins+doubleScore"),60);
 assert.equal(g.run("usePower('doubleCoins')||usePower('doubleScore')"),false);
 assert.equal(g.run("profile.stock.doubleCoins+profile.stock.doubleScore"),2);
 g.run("loot=[{kind:'coin',x:.5,y:player.y}];update(.01);update(.01)");
 assert.equal(g.run("runCoins"),2);assert.equal(g.run("profile.coins"),2);
 assert.equal(g.run("profile.total"),2);assert.equal(boot(g.storage).run("profile.coins"),2);
 g.run("score=0; awardPass({crossingOffset:40})");assert.equal(g.run("score"),50);
 assert.ok(g.run("popups.some(p=>p.text.includes('+50'))"));
 g.run("sparks=[{lane:1,y:player.y,radius:7,pulse:0}];update(.01)");
 assert.ok(g.run("score>=150&&score<151"));
 g.run("pauseGame();update(40)");assert.ok(g.run("Math.abs(doubleCoins-29.97)<1e-6"));
 g.run("resumeGame();update(29.97)");assert.equal(g.run("doubleCoins+doubleScore"),0);
 g.run("loot=[{kind:'coin',x:.5,y:player.y}];update(.01)");assert.equal(g.run("runCoins"),3);
 assert.equal(g.run("usePower('doubleCoins')"),true);
});
test("multipliers remain active simultaneously through Hyperdrive and free Coin Rush",()=>{
 const g=boot();g.setup();g.run("profile.stock.doubleCoins=profile.stock.doubleScore=1;usePower('doubleCoins');usePower('doubleScore');collectDrop({kind:'boost'});loot=[{kind:'coin',x:.5,y:player.y}];update(.01)");
 assert.equal(g.run("runCoins"),2);assert.ok(g.run("jet!==null"));
 g.run("update(2.35);collectDrop({kind:'rush'});loot=[{kind:'coin',x:.5,y:player.y}];update(.01)");
 assert.ok(g.run("coinRush>0&&doubleCoins>0&&doubleScore>0"));assert.equal(g.run("runCoins"),4);
 g.run("update(15)");assert.ok(g.run("doubleCoins>0&&doubleCoins<13"));
});
test("level rewards remain fixed and multipliers do not inflate distance",()=>{
 const g=boot();g.run("startLevel(0);collectDrop({kind:'doubleScore'});collectDrop({kind:'doubleCoins'});levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true;completeLevel()");
 assert.equal(g.run("profile.coins"),40);
 const a=boot(),b=boot();a.setup();b.setup();a.run("collectDrop({kind:'doubleScore'});update(2)");b.run("update(2)");
 assert.equal(a.run("metres"),b.run("metres"));assert.equal(a.run("score"),b.run("score")*2);
});
test("touch reaches both edges at common phone widths, with visible character and no protected edge strip",()=>{
 for(const width of [320,375,390,430]){
  const g=boot();g.win.innerWidth=width;g.fire("window","resize");g.setup();
  g.pointer("pointerdown",0);g.advance(1);assert.ok(Math.abs(g.run("playerX()")-13)<.01);
  g.pointer("pointermove",width);g.advance(1);assert.ok(Math.abs(g.run("playerX()")-(width-13))<.01);
  g.run("Math.random=()=>.999999;spawnTriangle();obstacles[0].y=player.y;update(.01)");assert.equal(g.run("state"),"over");
  g.setup();g.pointer("pointerdown",0);g.advance(1);g.run("Math.random=()=>0;spawnTriangle();obstacles[0].y=player.y;update(.01)");assert.equal(g.run("state"),"over");
 }
});
