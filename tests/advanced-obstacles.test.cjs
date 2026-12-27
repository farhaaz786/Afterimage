// Automated advanced hazard checks; run with node --test tests/*.test.cjs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { boot } = require("./helpers/game-fixture.cjs");

test("every hazard is possible from the first wave, independent of elapsed time",()=>{
  const g=boot();g.setup();
  assert.ok(g.run("patternWeights().every(w=>w>0)"));
  const patterns=JSON.parse(g.run("JSON.stringify(PATTERNS)"));
  const initial=JSON.parse(g.run("JSON.stringify(patternWeights())"));
  const total=initial.reduce((a,b)=>a+b,0);
  let prior=0;
  for(let i=0;i<patterns.length;i++){
    const mid=(prior+initial[i]/2)/total;prior+=initial[i];
    g.run("Math.random=()=>"+mid+";elapsed=0");
    assert.equal(g.run("chooseHazardPattern()"),patterns[i]);
    g.run("elapsed=200");
    assert.equal(g.run("chooseHazardPattern()"),patterns[i]);
  }
});

test("a paired wave is simultaneous and moving in opposite directions from the start",()=>{
  const g=boot();g.setup();g.run("Math.random=()=>.1;spawnPattern('pair')");
  assert.equal(g.run("obstacles.length"),2);
  assert.ok(g.run('obstacles.every(o => o.type==="spinner" && o.y===-35)'));
  assert.equal(g.run("obstacles[0].vx"),125);
  assert.equal(g.run("obstacles[1].vx"),-125);
  const x1=g.run("obstacles[0].x"),x2=g.run("obstacles[1].x");
  g.run("for(const o of obstacles) advanceObstacle(o,280,1/60)");
  assert.ok(g.run("obstacles[0].x")>x1);
  assert.ok(g.run("obstacles[1].x")<x2);
  assert.ok(g.run("obstacles[0].y")>-35);
});

test("both spinner directions and the safe centre persist for every tested iPhone width",()=>{
  for(const width of [320,375,390,430]) {
    const g=boot();g.setup();g.win.innerWidth=width;g.fire("window","resize");
    g.run("Math.random=()=>.9;spawnPattern('pair')");
    assert.equal(g.run("obstacles[0].vx"),-125);
    assert.equal(g.run("obstacles[1].vx"),125);
    // Exercise many bounces, while checking actual collision geometry at the
    // simultaneous hazard row. Test both endpoints of the safe centre window.
    assert.ok(g.run("(()=>{for(let i=0;i<480;i++){for(const o of obstacles) advanceObstacle(o,0,1/120); if(obstacles.some(o=>hitsObstacle(o,W/2-12,o.y,11)||hitsObstacle(o,W/2+12,o.y,11)))return false;} return true;})()"),"centre safe at width "+width);
  }
});
test("rotating shards and walls work even at elapsed zero",()=>{
  const g=boot();g.setup();
  g.run("Math.random=()=>.1;spawnPattern('twister')");
  assert.equal(g.run("obstacles[0].type"),"twister");
  const angle=g.run("obstacles[0].rotation");
  g.run("advanceObstacle(obstacles[0],300,.016)");
  assert.notEqual(g.run("obstacles[0].rotation"),angle);
  g.run("obstacles=[];spawnPattern('wall')");
  assert.equal(g.run("obstacles[0].type"),"wall");
  assert.equal(g.run("elapsed"),0);
});

test("wall geometry offers a usable gap across iPhone sizes and gap positions",()=>{
  for(const width of [320,375,390,430]) {
    const g=boot();g.setup();g.win.innerWidth=width;g.fire("window","resize");
    for(const pos of [0,.2,.5,.8,1]) {
      assert.ok(g.run("(()=>{const o={type:'wall',y:player.y,height:24,gapPosition:"+pos+"};const w=wallGeometry(o);return w.gap>=68-1e-6&&w.gap<=88+1e-6&&w.gapLeft>=W*PLAY_LEFT-1e-6&&w.gapRight<=W*PLAY_RIGHT+1e-6&&!hitsObstacle(o,w.center,o.y,11)&&hitsObstacle(o,w.gapLeft-2,o.y,11)&&hitsObstacle(o,w.gapRight+2,o.y,11)&&hitsObstacle(o,w.gapLeft+5,o.y,11);})()"),"gap at width "+width+", position "+pos);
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
test("mixed threats can be used immediately and are further staggered",()=>{
  const g=boot();g.setup();
  g.run("var extra=spawnPattern('mixed')");
  assert.equal(g.run("obstacles.length"),2);
  assert.equal(g.run("obstacles[0].type"),"spinner");
  assert.equal(g.run("obstacles[1].type"),"twister");
  assert.equal(g.run("obstacles[0].y-obstacles[1].y"),260);
  assert.equal(g.run("extra"),290);
});

test("wave timing adds clearance after a two-row switchback and records a hard wave",()=>{
  const g=boot();g.setup(.2);
  g.run("let weights=patternWeights();let k=PATTERNS.indexOf('switchback');let ratio=(weights.slice(0,k).reduce((a,b)=>a+b,0)+weights[k]/2)/weights.reduce((a,b)=>a+b,0);Math.random=()=>ratio;spawnTimer=0;update(1/120)");
  assert.equal(g.run("obstacles.length"),2);
  assert.ok(g.run("spawnTimer")>1.7);
  assert.equal(g.run("pressureStreak"),1);
  assert.equal(g.run("recoveryWaves"),0);
  assert.ok(g.run("obstacles.every(o=>o.type==='wall')"));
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
  g.run("Math.random=()=>.1;spawnPattern('pair');spawnPattern('twister');spawnPattern('wall');spawnPattern('mixed');draw()");
  assert.ok(g.run("obstacles.length>=6"));
});

test("restart resets wave rhythm and offscreen hazards are removed",()=>{
  const g=boot();g.setup();
  g.run("Math.random=()=>.99;for(let i=0;i<4;i++){obstacles=[];spawnObstacle()}");
  assert.equal(g.run("spawnedWaves"),4);
  assert.equal(g.run("recentPatterns.length"),3);
  g.run("for(const o of obstacles)o.y=H+200;update(1/60)");
  assert.equal(g.run("obstacles.length"),0);
  g.run("resetGame()");
  assert.equal(g.run("spawnedWaves"),0);
  assert.equal(g.run("recentPatterns.length"),0);
  assert.equal(g.run("recoveryWaves"),0);
  assert.equal(g.run("pressureStreak"),0);
  assert.equal(g.run("fallSpeed"),275);
  assert.equal(g.run("gentleStreak"),0);
});

test("difficulty ramps gradually from the opening and is bounded and spacing stays positive",()=>{
  const g=boot();g.setup();
  assert.equal(g.run("difficultyProfile(0).speed"),275);
  assert.ok(g.run("difficultyProfile(5).speed")>320);
  assert.ok(g.run("difficultyProfile(10).speed")>360);
  assert.ok(g.run("difficultyProfile(25).speed")>g.run("difficultyProfile(10).speed"));
  assert.ok(g.run("difficultyProfile(1000).speed")<=485);
  assert.ok(g.run("difficultyProfile(1000).interval")>=.48-1e-9);
  g.run("spawnedWaves=10;update(1/60)");
  assert.ok(g.run("fallSpeed")>275 && g.run("fallSpeed")<g.run("difficultyProfile(10).speed"));
});
test("hard waves force a recovery wave instead of an endless difficulty spike",()=>{
  const g=boot();g.setup();
  g.run("Math.random=()=>.99;recordWave('mixed');recordWave('wall');recordWave('switchback');recordWave('wall')");
  assert.equal(g.run("recoveryWaves"),2);
  assert.ok(g.run("PATTERNS.every((p,i)=>!HARD_PATTERNS.has(p)||patternWeights()[i]===0)"));
  const spacing=g.run("spawnObstacle()");g.run("obstacles=[];spawnObstacle()");
  assert.ok(spacing>=28);
  assert.equal(g.run("recoveryWaves"),0);
  assert.equal(g.run("pressureStreak"),0);
  assert.ok(g.run("patternWeights().every(w=>w>0)"));
});
test("seeded varied runs include every obstacle early and preserve later easy waves",()=>{
  const g=boot();g.setup();
  const sequence=g.run("(()=>{let seed=2048;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};let seq=[];for(let i=0;i<160;i++){spawnObstacle();seq.push(recentPatterns[recentPatterns.length-1]);obstacles=[];}return seq.join(',');})()").split(",");
  const hard=new Set(JSON.parse(g.run("JSON.stringify([...HARD_PATTERNS])")));
  assert.ok(new Set(sequence.slice(0,40)).size>=11);
  assert.equal(new Set(sequence).size,g.run("PATTERNS.length"));
  assert.ok(sequence.slice(60).some(p=>!hard.has(p)));
  assert.ok(sequence.slice(60).some(p=>hard.has(p)));
  let streak=0;
  for(let i=0;i<sequence.length;i++){
    streak=hard.has(sequence[i])?streak+1:0;
    const limit=2+Math.floor((1-Math.exp(-(i+1)/55))*3);
    assert.ok(streak<=limit,"hard wave streak "+streak);
    if(streak===limit && i+1<sequence.length) assert.equal(hard.has(sequence[i+1]),false);
  }
});
test("individual hazards use continuous horizontal spawn positions",()=>{
  const g=boot();g.setup();
  g.run("Math.random=()=>.37;spawnPattern('triangle');spawnPattern('spinner');spawnPattern('twister')");
  const expected=g.run("W*corridorX(.37)");
  assert.ok(g.run("obstacles.every(o=>Math.abs(obstacleX(o)-"+expected+")<1e-8)"));
  assert.ok(Math.abs(expected-195)>10);
});
test("recent patterns are discouraged without introducing timed gates",()=>{
  const g=boot();g.setup();
  const before=g.run("patternWeights()[1]");
  g.run("recentPatterns=['spinner']");
  assert.ok(g.run("patternWeights()[1]")<before*.2);
  assert.ok(g.run("patternWeights().every(w=>w>0)"));
});
