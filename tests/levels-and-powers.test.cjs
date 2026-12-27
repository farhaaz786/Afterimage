const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
const steering=`function steerTest(){
 const next=obstacles.filter(o=>!o.passed).sort((a,b)=>b.y-a.y)[0];
 if(!next)return;
 // Once the orb has passed a moving blade centre, avoid crossing its path until its tail clears.
 if(next.y>=player.y&&next.type!=="wall")return;
 const row=obstacles.filter(o=>!o.passed&&Math.abs(o.y-next.y)<.01);
 const eta=Math.max(0,(player.y-next.y)/fallSpeed);
 if(next.type==="wall"){
   const p={...next};advanceObstacle(p,fallSpeed,eta);
   player.targetXRatio=wallGeometry(p).center/W;return;
 }
 if(row.some(o=>o.pairSide)){player.targetXRatio=.5;return}
 const predicted=row.map(o=>{const p={...o}; const n=Math.max(1,Math.ceil(eta*60));for(let i=0;i<n;i++)advanceObstacle(p,fallSpeed,eta/n);return p});
 let choice=player.targetXRatio,bestVal=-Infinity;
 for(let i=0;i<=30;i++){
  const r=PLAY_LEFT+(PLAY_RIGHT-PLAY_LEFT)*i/30;
  const margin=Math.min(...predicted.map(o=>Math.abs(r*W-obstacleX(o))-o.size*HAZARD_RADIUS[o.type]-player.radius));
  const val=(margin>8?1000:0)+margin-.35*Math.abs(r*W-playerX())-.10*Math.abs(r*W-player.targetXRatio*W);
  if(val>bestVal){choice=r;bestVal=val}
 }
 player.targetXRatio=choice;
}`;

test("original 25 routes are physically traversable on four iPhone viewports using actual movement and collisions",()=>{
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]]){
  const g=boot();g.win.innerWidth=width;g.win.innerHeight=height;g.fire("window","resize");g.run(steering);
  for(let i=0;i<25;i++){
   assert.equal(g.run("startLevel("+i+")"),true);
   g.run('nextTrail=nextSingle=rareAt=sparkTimer=10000;for(let n=0;n<60*180&&state==="playing";n++){steerTest();update(1/60)};update(1.5)');
   assert.equal(g.run("state"),"complete","level "+(i+1)+" on "+width+"x"+height);
   assert.equal(g.run("profile.clearedLevels"),i+1);
  }
  assert.equal(g.run("profile.coins"),g.run("levels.slice(0,25).reduce((sum,l)=>sum+l.reward,0)"));
  assert.equal(g.run("best"),0); // campaign never replaces the Endless record
  assert.equal(boot(g.storage).run("profile.clearedLevels"),25);
 }
});
test("legacy wallet, claimed challenges and owned/equipped designs survive higher prices",()=>{
 const g=boot({"afterimage.progress.v1":JSON.stringify({coins:120,total:75,owned:[0,1,8],skin:8,claimed:[0]})});
 assert.equal(g.run("profile.coins"),120);assert.equal(g.run("profile.skin"),8);
 assert.equal(g.run("profile.owned.includes(8)"),true);
 assert.equal(g.run("equip(1)"),true);assert.equal(g.run("profile.coins"),120);
 assert.equal(g.run("catalog[8][1]"),2800);assert.equal(g.run("catalog.length"),25);
 assert.equal(g.run("claimNormal(0,0)"),false);
});
test("power-up purchases use earned coins, survive reload, and cap at nine each",()=>{
 const g=boot();assert.equal(g.run("buyPower('boost')"),false);
 assert.equal(g.run("buyPower('toString')"),false);
 g.run("profile.coins=2500;buyPower('boost');buyPower('magnet');showPanel('powers')");
 assert.equal(g.run("profile.coins"),1950);assert.equal(g.run("profile.stock.boost+profile.stock.magnet"),2);
 const r=boot(g.storage);assert.equal(r.run("profile.stock.boost"),1);
 r.run("for(let i=0;i<20;i++)buyPower('magnet')");
 assert.equal(r.run("profile.stock.magnet"),9);assert.equal(r.run("profile.coins"),350);
 assert.equal(r.run("buyPower('magnet')"),false);
});
test("inventory only consumes an item on successful activation and refuses overlaps",()=>{
 const g=boot();g.run("profile.stock.boost=2;profile.stock.magnet=2");
 assert.equal(g.run("usePower('boost')"),false);
 g.setup();assert.equal(g.run("usePower('magnet')"),true);
 assert.equal(g.run("usePower('magnet')"),false);assert.equal(g.run("profile.stock.magnet"),1);
 assert.equal(g.run("usePower('boost')"),true);assert.equal(g.run("usePower('boost')"),false);
 assert.equal(g.run("usePower('magnet')"),false);assert.equal(g.run("profile.stock.boost"),1);
 assert.equal(boot(g.storage).run("profile.stock.boost"),1);
 g.run("tickJet(2.35)");assert.equal(g.run("metres"),350);
 assert.equal(g.run("jet"),null);
});
test("level entry locks later routes until cleared and retries the same level",()=>{
 const g=boot();assert.equal(g.run("startLevel(1)"),false);
 assert.equal(g.run("startLevel(0)"),true);assert.equal(g.run("levelRun.index"),0);
 g.run("gameOver();retryRun()");assert.equal(g.run("levelRun.index"),0);
 assert.equal(g.run("levelRun.cleared"),0);assert.equal(g.run("profile.clearedLevels"),0);
 g.run("gameOver();startGame()");assert.equal(g.run("levelRun"),null);
});
test("level first-clear reward is one-time and best score is independent of Endless",()=>{
 const g=boot();g.run("startLevel(0);score=123;levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true");
 assert.equal(g.run("completeLevel()"),true);assert.equal(g.run("completeLevel()"),false);
 assert.equal(g.run("profile.coins"),40);assert.equal(g.run("profile.clearedLevels"),1);
 assert.equal(g.run("profile.levelBest[0]"),123);assert.equal(g.run("best"),0);
 const r=boot(g.storage);r.run("startLevel(0);score=100;levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true;completeLevel()");
 assert.equal(r.run("profile.coins"),40);
 assert.equal(r.run("profile.levelBest[0]"),123);assert.equal(r.run("levelUnlocked(1)"),true);
 assert.equal(r.run("levelUnlocked(2)"),false);
});
test("Hyperdrive is prohibited in campaign; Coin Rush rewinds unfinished waves deterministically",()=>{
 const g=boot();g.run("startLevel(0);spawnObstacle();spawnObstacle();spawnObstacle()");
 const layout=g.run("JSON.stringify(obstacles.filter(o=>o.levelWave===0))");
 assert.equal(g.run("collectDrop({kind:'boost'})"),false);g.run("collectDrop({kind:'rush'});tickCoinRush(15,fallSpeed)");
 assert.equal(g.run("levelRun.next"),0);assert.equal(g.run("levelRun.cleared"),0);
 g.run("spawnObstacle()");assert.equal(g.run("JSON.stringify(obstacles)"),layout);
 assert.equal(g.run("profile.clearedLevels"),0);assert.equal(g.run("state"),"playing");
});
test("level routes use stable geometry and only authorised hazards",()=>{
 const g=boot();g.run("profile.clearedLevels=12;startLevel(11)");
 assert.ok(g.run("levels.length===75&&levels.every(l=>l.route.every(p=>PATTERNS.includes(p)&&!isSpecialPattern(p)))"));
 const first=g.run("spawnObstacle();JSON.stringify(obstacles)");
 g.run("gameOver();retryRun();Math.random=()=>.01");
 assert.equal(g.run("spawnObstacle();JSON.stringify(obstacles)"),first);
});
test("sweep gate moves its opening while remaining collision-consistent",()=>{
 for(const width of [320,375,390,430]){
  const g=boot();g.win.innerWidth=width;g.fire("window","resize");g.setup();
  assert.ok(g.run(`spawnSweepGate();let o=obstacles[0],before=o.gapPosition;advanceObstacle(o,300,.5);let w=wallGeometry(o);Math.abs(o.gapPosition-before)>.0001&&!hitsObstacle(o,w.center,o.y,11)&&hitsObstacle(o,w.gapLeft-3,o.y,11)`));
 }
});
test("mine formations and zigzag hazards draw and have genuine, dodgeable collision geometry",()=>{
 for(const width of [320,390,430])for(const r of [.1,.45,.9]){
  const g=boot();g.win.innerWidth=width;g.fire("window","resize");g.setup();
  g.run("Math.random=()=>"+r+";spawnMinefield()");
  assert.ok(g.run("obstacles.length===2&&obstacles.every(o=>hitsObstacle(o,obstacleX(o),o.y,11))"));
  assert.ok(g.run("Array.from({length:31},(_,i)=>W*(.2+.6*i/30)).some(x=>obstacles.every(o=>!hitsObstacle(o,x,o.y,11)))"));
  g.run("obstacles=[];spawnZigzag();let oldX=obstacles[0].xRatio;advanceObstacle(obstacles[0],300,.3);draw()");
  assert.ok(g.run("Math.abs(oldX-obstacles[0].xRatio)>.001&&hitsObstacle(obstacles[0],obstacleX(obstacles[0]),obstacles[0].y,11)"));
 }
});
test("Endless coin opportunities increase while level trails stay unchanged",()=>{
 const g=boot();g.setup();g.run("Math.random=()=>.5;addTrail()");
 assert.equal(g.run("loot.length"),9);
 assert.ok(g.run("nextTrail<4"));
 g.run("addSingleCoin()");assert.equal(g.run("loot.length"),10);assert.ok(g.run("nextSingle<2"));
});
