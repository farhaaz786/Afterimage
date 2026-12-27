// Real update-loop simulations: seeded wave order, every other wave a tracking projectile.
// Alternate with the existing weighted families, with no invulnerability or boosts.
const assert=require('node:assert/strict'),{boot}=require('./helpers/game-fixture.cjs'),steer=require('./helpers/campaign-steering.cjs');
let runs=0,locks=0;
for(const [w,h] of [[320,568],[375,667],[390,844],[430,932]]){
 for(const [seed,pace] of [[137,0],[2048,120]]){
  const g=boot();g.win.innerWidth=w;g.win.innerHeight=h;g.fire('window','resize');g.setup();
  g.run(steer);
  const r=g.run(`(()=>{let seed=${seed};Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    spawnedWaves=${pace};fallSpeed=difficultyProfile().speed;spawnTimer=0;const original=chooseHazardPattern;
    chooseHazardPattern=()=>spawnedWaves%2===0&&recoveryWaves===0?"projectileLock":original();
    let frames=0,seen=0,old=spawnedWaves;
    while(state==="playing"&&frames<60*150&&spawnedWaves<${pace+24}){
      frames++;steerTest();update(1/60);
      if(spawnedWaves>old){if(recentPatterns.at(-1)==="projectileLock")seen++;old=spawnedWaves;}
    }
    return {state,frames,waves:spawnedWaves,seen,x:playerX(),last:obstacles.filter(o=>!o.passed).map(o=>({type:o.type,variant:o.variant,pursuer:o.pursuer,y:o.y,x:obstacleX(o)}))};
  })()`);
  assert.equal(r.state,'playing',JSON.stringify({w,h,seed,pace,...r}));
  assert.equal(r.waves,pace+24);assert.ok(r.seen>=5);
  runs++;locks+=r.seen;
 }
}
console.log(runs+' seeded collision-based Endless runs across four viewport sizes, '+locks+' tracking waves; no power-ups.');
