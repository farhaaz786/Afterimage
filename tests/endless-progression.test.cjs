const test=require("node:test");
const assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");

test("Endless pace gets progressively harder over long runs without increasing the speed cap",()=>{
 const g=boot();g.setup();
 let previous=JSON.parse(g.run("JSON.stringify(difficultyProfile(0))"));
 for(const n of [5,10,20,40,80,120,200,500]){
  const p=JSON.parse(g.run("JSON.stringify(difficultyProfile("+n+"))"));
  assert.ok(p.speed>previous.speed);
  assert.ok(p.interval<previous.interval);
  assert.ok(p.speed<=485);
  assert.ok(p.interval>=.55-1e-9);
  previous=p;
 }
});
test("longer Endless runs increasingly favour demanding combinations, with bounded recovery",()=>{
 const g=boot();g.setup();
 let last=0;
 for(const n of [0,10,30,60,120,250]){
  g.run("spawnedWaves="+n);
  const share=g.run("(()=>{const w=patternWeights();return w.reduce((s,v,i)=>s+(HARD_PATTERNS.has(PATTERNS[i])?v:0),0)/w.reduce((a,b)=>a+b,0)})()");
  assert.ok(share>last);last=share;
 }
 assert.ok(last>.83);
 g.run("Math.random=()=>.99;for(let i=0;i<5;i++)recordWave('wall')");
 assert.equal(g.run("recoveryWaves"),1);
 assert.ok(g.run("PATTERNS.every((p,i)=>!HARD_PATTERNS.has(p)||patternWeights()[i]===0)"));
});
test("authored level difficulty ramps and Endless resets on restart",()=>{
 const g=boot();g.setup();
 const original=g.run("JSON.stringify(levels)");
 g.run("spawnedWaves=150;resetGame()");
 assert.equal(g.run("difficultyProfile().speed"),275);
 assert.equal(g.run("difficultyProfile().interval"),.83);
 g.run("state='menu';startLevel(0)");
 assert.equal(g.run("JSON.stringify(levels)"),original);
 assert.equal(g.run("difficultyProfile(0).speed"),g.run("levels[0].speed"));
 assert.equal(g.run("difficultyProfile(levels[0].route.length).interval"),g.run("levels[0].interval-.14"));
});
test("slightly gentler Endless has more opening breathing room and retains long-run pressure",()=>{
 const g=boot();g.setup();
 assert.equal(g.run("difficultyProfile(0).speed"),275);
 assert.ok(g.run("difficultyProfile(10).speed")<380);
 assert.ok(g.run("difficultyProfile(10).interval")>.71);
 assert.ok(g.run("difficultyProfile(1000).speed")>470);
 assert.ok(g.run("difficultyProfile(1000).interval")<.56);
 const hardShare=g.run("(()=>{const w=patternWeights();return w.reduce((s,v,i)=>s+(HARD_PATTERNS.has(PATTERNS[i])?v:0),0)/w.reduce((a,b)=>a+b,0)})()");
 assert.ok(hardShare>.65&&hardShare<.75);
});
