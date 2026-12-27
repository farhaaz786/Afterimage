const {boot}=require('./helpers/game-fixture.cjs'),steer=require('./helpers/campaign-steering.cjs');
const assert=require('node:assert/strict');
for(const [w,h] of [[390,844],[320,568],[375,667],[430,932]]){
 const g=boot();g.win.innerWidth=w;g.win.innerHeight=h;g.fire('window','resize');g.run(steer);g.run('campaignLootForWave=()=>{};awardPass=()=>{};profile.clearedLevels=74');
 let complete=0;
 for(let i=0;i<75;i++){
  g.run('state="menu";startLevel('+i+');nextTrail=nextSingle=rareAt=sparkTimer=10000;for(let n=0;n<60*240&&state==="playing";n++){steerTest();update(1/60)}');
  const r=JSON.parse(g.run('JSON.stringify({state,elapsed,score:Math.floor(score),wave:levelRun.cleared,player:player.xRatio,target:player.targetXRatio,obs:obstacles.filter(o=>!o.passed).map(o=>({...o,hits:hitsObstacle(o,playerX(),player.y,11)}))})'));
  if(r.state!=="celebrating"){throw Error('Traversal failed '+w+' '+(i+1)+' '+JSON.stringify(r))}
  if(r.score!==g.run("levels["+i+"].baseline"))throw Error("Baseline mismatch "+i+" "+r.score);
  if(w===390&&h===844&&i>=30&&i<45)assert.equal(Math.floor(r.elapsed*10),g.run("levels["+i+"].baseline"),"recalibrated Pursuit stage "+(i+1));
  complete++;
 }
 console.log(w,complete); 
}
