const {boot}=require('./helpers/game-fixture.cjs'),steer=require('./helpers/campaign-steering.cjs');
const g=boot();g.win.innerWidth=390;g.win.innerHeight=844;g.fire('window','resize');g.run(steer);
g.run(`const oldAim=steerAim;
steerAim=function(){
 oldAim();const desired=player.targetXRatio;
 const next=obstacles.filter(o=>!o.passed).sort((a,b)=>b.y-a.y)[0];
 const hazardTime=next?(player.y-next.y-hazardRearExtent(next)-player.radius)/fallSpeed:10;
 if(hazardTime<.32)return;
 const options=[...loot.filter(d=>d.kind==="coin").map(d=>({x:d.x,y:d.y,orb:false})),...sparks.map(d=>({x:d.xRatio??laneX(d.lane)/W,y:d.y,orb:true}))];
 const candidates=options.filter(d=>{
 const time=(player.y-d.y)/fallSpeed, travel=Math.abs(d.x-player.xRatio)*W/MAX_MOVE_SPEED,back=Math.abs(d.x-desired)*W/MAX_MOVE_SPEED;
 return time>-.035&&time<.65&&time>travel-.04&&time+back+.17<hazardTime;
 }).sort((a,b)=>(player.y-a.y)/fallSpeed-(player.y-b.y)/fallSpeed);
 if(candidates.length)player.targetXRatio=candidates[0].x;
};profile.clearedLevels=74;`);
let cleared=0,star3=0;
for(let i=0;i<75;i++){
 g.run('state="menu";startLevel('+i+');rareAt=10000;for(let n=0;n<60*240&&state==="playing";n++){steerTest();update(1/60)}');
 const r=g.run('({state,coins:levelRun.physicalCoins,goal:levels[levelRun.index].coinGoal,skill:levelRun.skillPoints,stars:levelRun.stars})');
 if(r.state==="celebrating")cleared++;if(r.stars===3)star3++;
 if(r.stars!==3||r.state!=="celebrating")throw Error("Mastery failed "+(i+1)+" "+JSON.stringify(r));
}
console.log("Three-star clears: "+star3+"/75 (actual coins, orbs, near misses, no powers).");
