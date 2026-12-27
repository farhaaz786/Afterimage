const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");

test("75 distinct levels get harder without mandatory increasing length",()=>{
 const g=boot();g.setup();
 const levels=JSON.parse(g.run("JSON.stringify(levels)"));
 assert.equal(levels.length,75);assert.equal(new Set(levels.map(l=>l.route.join(","))).size,75);assert.equal(new Set(levels.map(l=>l.world)).size,15);assert.equal(new Set(levels.flatMap(l=>l.route)).size,21);assert.ok(levels.every(l=>l.acts.length===3));assert.ok(levels[0].route.length>=14);
 for(let i=0;i<levels.length;i++){
  const l=levels[i];
  if(i){assert.ok(l.speed>levels[i-1].speed);assert.ok(l.interval<levels[i-1].interval);assert.ok(l.reward>levels[i-1].reward)}
  g.run("state='menu';profile.clearedLevels="+i+";startLevel("+i+")");
  const start=JSON.parse(g.run("JSON.stringify(difficultyProfile(0))"));
  const end=JSON.parse(g.run("JSON.stringify(difficultyProfile(levels[levelRun.index].route.length))"));
  assert.ok(end.speed>start.speed);assert.ok(end.interval<start.interval);
 }
});
test("existing twelve-level progress, bests and rewards migrate without resetting the wallet",()=>{
 const old={coins:1234,owned:[0,6],skin:6,claimed:[0],stock:{boost:2,magnet:1},clearedLevels:12,levelBest:Array(12).fill(120)};
 const g=boot({"afterimage.progress.v1":JSON.stringify(old)});
 assert.equal(g.run("profile.coins"),1234);assert.equal(g.run("profile.clearedLevels"),12);
 assert.equal(g.run("profile.levelBest.length"),75);
 assert.equal(g.run("profile.levelBest[11]"),120);assert.equal(g.run("profile.levelBest[12]"),0);
 assert.equal(g.run("levelUnlocked(12)"),true);assert.equal(g.run("levelUnlocked(13)"),false);
 assert.equal(g.run("profile.skin"),6);
});
test("finish line is mandatory, crossing credits coins exactly once and animates before showing results",()=>{
 const g=boot();g.run("startLevel(0);nextTrail=nextSingle=rareAt=sparkTimer=10000;score=500;levelRun.next=levelRun.cleared=levels[0].route.length;levelRun.finishY=player.y-100;profile.stock.boost=1");
 assert.equal(g.run("completeLevel()"),false);
 assert.equal(g.run("profile.coins"),0);
 assert.equal(g.run("usePower('boost')"),false);
 assert.equal(g.run("profile.stock.boost"),1);
 g.run("draw();update(.5);draw()");
 assert.equal(g.run("state"),"celebrating");
 assert.equal(g.run("profile.coins"),40);assert.equal(g.run("profile.clearedLevels"),1);
 assert.equal(g.run("completeLevel()"),false);
 g.run("update(.6);draw()");assert.equal(g.run("state"),"celebrating");
 g.run("update(1)");assert.equal(g.run("state"),"complete");
 assert.ok(g.els.overlay.innerHTML.includes("LEVEL CLEAR"));assert.equal(g.run("profile.coins"),40);
});
test("the last wave spawns the finish gate behind real hazards; campaign rejects Hyperdrive",()=>{
 const g=boot();g.run("startLevel(0);levelRun.next=levels[0].route.length-1;spawnObstacle()");
 assert.ok(g.run("levelRun.finishY<Math.min(...obstacles.map(o=>o.y))-200"));
 const finish=g.run("levelRun.finishY");assert.equal(g.run("collectDrop({kind:'boost'})"),false);
 assert.equal(g.run("levelRun.finishY"),finish);assert.equal(g.run("profile.clearedLevels"),0);
});
test("all four new formations have proper collisions, row separation and safe passages",()=>{
 for(const w of [320,375,390,430,1363]){
  const g=boot();g.win.innerWidth=w;g.fire("window","resize");g.setup();
  for(const p of ["bladebank","cascade","gauntlet","trigate"]){
   g.run("obstacles=[];spawnPattern('"+p+"');draw()");
   assert.ok(g.run("obstacles.length>=3"),p);
   assert.ok(g.run("(()=>{let rows=[...new Set(obstacles.map(o=>o.y))];return rows.every(y=>Array.from({length:121},(_,i)=>W*corridorX(i/120)).some(x=>obstacles.filter(o=>o.y===y).every(o=>!hitsObstacle(o,x,y,11))))})()"),p+" "+w);
   assert.ok(g.run("(()=>{let rows=[...new Set(obstacles.map(o=>o.y))].sort((a,b)=>a-b);return rows.slice(1).every((y,i)=>y-rows[i]>=compoundSpacing()-.001)})()"));
  }
 }
});
test("three grouped blades award a close pass just once",()=>{
 const g=boot();g.setup(.72);
 g.run("spawnBladebank(player.y+45,true);for(const o of obstacles)o.crossingOffset=40;update(.01)");
 assert.equal(g.run("weave"),1);assert.ok(g.run("score>=25&&score<26"));
});
test("campaign end screen has the correct 75-level completion and no additional reward",()=>{
 const g=boot();g.run("profile.clearedLevels=74;startLevel(74);levelRun.cleared=levelRun.next=levels[74].route.length;levelRun.finishCrossed=true;completeLevel();update(1.5)");
 assert.equal(g.run("profile.clearedLevels"),75);assert.equal(g.run("profile.coins"),2990);
 assert.ok(g.els.overlay.innerHTML.includes("ALL 75 LEVELS CLEARED"));
});
