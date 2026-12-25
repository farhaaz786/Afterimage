// Automated advanced hazard checks; run with node --test tests/*.test.cjs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { boot } = require("./helpers/game-fixture.cjs");

test("intro remains triangles only before 30 seconds",()=>{
  const g=boot();g.setup();
  g.run("elapsed=29.99; for(let i=0;i<20;i++) spawnObstacle()");
  assert.ok(g.run('obstacles.every(o => o.type==="triangle")'));
});
test("first pair begins at 30 seconds, simultaneous and moving in opposite directions",()=>{
  const g=boot();g.setup();g.run("Math.random=()=>.1; elapsed=30;spawnObstacle()");
  assert.equal(g.run("obstacles.length"),2);
  assert.ok(g.run('obstacles.every(o => o.type==="spinner" && o.y===-35)'));
  assert.equal(g.run("obstacles[0].vx"),110);
  assert.equal(g.run("obstacles[1].vx"),-110);
  const x1=g.run("obstacles[0].x"),x2=g.run("obstacles[1].x");
  g.run("for(const o of obstacles) advanceObstacle(o,280,1/60)");
  assert.ok(g.run("obstacles[0].x")>x1);
  assert.ok(g.run("obstacles[1].x")<x2);
  assert.ok(g.run("obstacles[0].y")>-35);
});
test("both spinner directions and the safe centre persist for every tested iPhone width",()=>{
  for(const width of [320,375,390,430]) {
    const g=boot();g.setup();g.win.innerWidth=width;g.fire("window","resize");
    g.run("Math.random=()=>.9; elapsed=30;spawnObstacle()");
    assert.equal(g.run("obstacles[0].vx"),-110);
    assert.equal(g.run("obstacles[1].vx"),110);
    // Exercise many bounces, while checking actual collision geometry at the
    // simultaneous hazard row. Test both endpoints of the safe centre window.
    assert.ok(g.run("(()=>{for(let i=0;i<480;i++){for(const o of obstacles) advanceObstacle(o,0,1/120); if(obstacles.some(o=>hitsObstacle(o,W/2-12,o.y,11)||hitsObstacle(o,W/2+12,o.y,11)))return false;} return true;})()"),"centre safe at width "+width);
  }
});
test("rotating shards and shard walls first appear at their chosen milestones",()=>{
  const g=boot();g.setup();
  g.run("Math.random=()=>.1;elapsed=30;spawnObstacle();obstacles=[];elapsed=44.9;spawnObstacle()");
  assert.ok(g.run('obstacles.every(o=>o.type!=="twister"&&o.type!=="wall")'));
  g.run("obstacles=[];elapsed=45;spawnObstacle()");
  assert.equal(g.run("obstacles[0].type"),"twister");
  const angle=g.run("obstacles[0].rotation");
  g.run("advanceObstacle(obstacles[0],300,.016)");
  assert.notEqual(g.run("obstacles[0].rotation"),angle);
  g.run("obstacles=[];elapsed=52;spawnObstacle()");
  assert.equal(g.run("obstacles[0].type"),"wall");
});
test("wall geometry offers a usable gap across iPhone sizes and gap positions",()=>{
  for(const width of [320,375,390,430]) {
    const g=boot();g.setup();g.win.innerWidth=width;g.fire("window","resize");
    for(const pos of [0,.2,.5,.8,1]) {
      assert.ok(g.run("(()=>{const o={type:'wall',y:player.y,height:24,gapPosition:"+pos+"};const w=wallGeometry(o);return w.gap>=76-1e-6&&w.gapLeft>=W*PLAY_LEFT-1e-6&&w.gapRight<=W*PLAY_RIGHT+1e-6&&!hitsObstacle(o,w.center,o.y,11)&&hitsObstacle(o,w.gapLeft-2,o.y,11)&&hitsObstacle(o,w.gapRight+2,o.y,11)&&hitsObstacle(o,w.gapLeft+5,o.y,11);})()"),"gap at width "+width+", position "+pos);
    }
  }
});
test("passing down centre of wall survives, contact with visible solid triggers game over",()=>{
  const g=boot();g.setup(.5);
  g.run("obstacles=[{type:'wall',y:player.y-4,gapPosition:.5,height:24,passed:false}];update(1/60)");
  assert.equal(g.run("state"),"playing");
  g.setup(.2);
  g.run("obstacles=[{type:'wall',y:player.y-4,gapPosition:.5,height:24,passed:false}];update(1/60)");
  assert.equal(g.run("state"),"over");
});
test("spinner blade tips collide using rendered geometry instead of the old rectangle",()=>{
  const g=boot();g.setup();
  assert.ok(g.run("hitsObstacle({type:'spinner',x:195,y:300,size:17,rotation:0},195,330,11)"));
  assert.equal(g.run("hitsObstacle({type:'spinner',x:195,y:300,size:17,rotation:0},225,330,11)"),false);
});
test("rotating solid shard collision changes with rotation",()=>{
  const g=boot();g.setup();
  assert.equal(g.run("hitsObstacle({type:'twister',xRatio:.5,y:300,size:21,rotation:0},225,300,11)"),false);
  assert.ok(g.run("hitsObstacle({type:'twister',xRatio:.5,y:300,size:21,rotation:Math.PI/2},225,300,11)"));
});
test("mixed wave begins at 60 seconds with staggered position and spacing",()=>{
  const g=boot();g.setup();
  g.run("Math.random=()=>.1;elapsed=30;spawnObstacle();elapsed=45;spawnObstacle();elapsed=52;spawnObstacle();obstacles=[];elapsed=59.9;spawnObstacle()");
  assert.equal(g.run("obstacles.length"),1);
  g.run("obstacles=[];elapsed=60;var extra=spawnObstacle()");
  assert.equal(g.run("obstacles.length"),2);
  assert.equal(g.run("obstacles[0].type"),"spinner");
  assert.equal(g.run("obstacles[1].type"),"twister");
  assert.equal(g.run("obstacles[0].y-obstacles[1].y"),145);
  assert.equal(g.run("extra"),170);
});
test("wave timing adds clearance after a mixed wave",()=>{
  const g=boot();g.setup(.2);
  g.run("Math.random=()=>.1;elapsed=60;spawnTimer=0;update(1/120)");
  assert.equal(g.run("obstacles.length"),2);
  assert.ok(g.run("spawnTimer")>1.25);
});
test("fixed-time substeps bound the movement and collision step",()=>{
  const g=boot();g.setup();
  g.run("var stepsSeen=[];var originalStep=updateStep;updateStep=function(dt){stepsSeen.push(dt);originalStep(dt)};update(.04)");
  assert.equal(g.run("stepsSeen.length"),5);
  assert.ok(g.run("stepsSeen.every(dt=>dt<=1/120)"));
  assert.ok(Math.abs(g.run("elapsed")-.04)<1e-8);
});
test("mixed waves and walls spawn and draw without throwing",()=>{
  const g=boot();g.setup(.5);
  g.run("Math.random=()=>.1;elapsed=30;spawnObstacle();elapsed=45;spawnObstacle();elapsed=52;spawnObstacle();elapsed=60;spawnObstacle();draw()");
  assert.ok(g.run("obstacles.length>=6"));
});
test("restart resets hazard milestones and offscreen hazards are removed",()=>{
  const g=boot();g.setup();
  g.run("elapsed=60;spawnObstacle();spawnObstacle();spawnObstacle();spawnObstacle()");
  assert.equal(g.run("hazardMilestones.size"),4);
  g.run("for(const o of obstacles)o.y=H+60;update(1/60)");
  assert.equal(g.run("obstacles.length"),0);
  g.run("resetGame();elapsed=5;spawnObstacle()");
  assert.equal(g.run("hazardMilestones.size"),0);
  assert.equal(g.run("obstacles.length"),1);
  assert.equal(g.run("obstacles[0].type"),"triangle");
});
