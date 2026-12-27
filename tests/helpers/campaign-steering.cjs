// Test-only steering assistant. It is not included in the production game.
// No shields, boosts, coins or invulnerability; actual game movement and collision are used.
module.exports = `let qaLastRow=null,qaPlanAt=-1,qaDesired=.5,qaLevel=null;
function steerTest(){
 if(qaLevel!==levelRun){qaLevel=levelRun;qaDesired=player.xRatio;qaLastRow=null;qaPlanAt=-1;}
 player.targetXRatio=qaDesired;steerAim();qaDesired=player.targetXRatio;
 let lo=PLAY_LEFT,hi=PLAY_RIGHT;for(let j=0;j<20;j++){const mid=(lo+hi)/2;if(gravityAdjustedTarget(mid)<qaDesired)lo=mid;else hi=mid;}player.targetXRatio=(lo+hi)/2;
}
function steerAim(){
 const next=obstacles.filter(o=>!o.passed).sort((a,b)=>b.y-a.y)[0];
 if(!next){qaLastRow=null;player.targetXRatio=player.xRatio;return;}
 const eta=(player.y-next.y)/fallSpeed;
 if(next.type==="wall"){
  const p={...next};advanceObstacle(p,fallSpeed,Math.max(0,eta));
  player.targetXRatio=wallGeometry(p).center/W;return;
 }
 if(next.type==="special"){
  if(next!==qaLastRow||eta>.2){player.targetXRatio=specialSafeX(next)/W;qaLastRow=next;}
  return;
 }
 if(next.pursuer&&!next.locked){player.targetXRatio=player.xRatio;return;}
 const row=obstacles.filter(o=>!o.passed&&Math.abs(o.y-next.y)<.01);
 if(row.some(o=>o.pairSide)){player.targetXRatio=.5;return;}
 if(next===qaLastRow&&(eta<.22||elapsed-qaPlanAt<.12))return;
 qaLastRow=next;qaPlanAt=elapsed;
 const t=Math.max(0,eta),reach=next.size*HAZARD_RADIUS[next.type]+player.radius;
 const times=[Math.max(0,t-(reach+5)/fallSpeed),Math.max(0,t-.055),t,t+.055,t+(reach+5)/fallSpeed];
 const forecasts=times.map(time=>row.map(o=>{const p={...o};const n=Math.max(1,Math.ceil(time*120));for(let i=0;i<n;i++)advanceObstacle(p,fallSpeed,time/n);return p}));
 let choice=player.targetXRatio,best=-Infinity;
 for(let i=0;i<=32;i++){
  const r=corridorX(i/32),x=W*r;
  const safe=forecasts.every(group=>group.every(o=>!hitsObstacle(o,x,player.y,player.radius+4)));
  const margin=Math.min(...forecasts.flat().map(o=>Math.hypot(x-obstacleX(o),player.y-o.y)-o.size*HAZARD_RADIUS[o.type]-player.radius));
  const value=(safe?1000:0)+Math.min(75,margin)-.24*Math.abs(x-playerX())-.16*Math.abs(x-W*player.targetXRatio);
  if(value>best){choice=r;best=value;}
 }
 player.targetXRatio=choice;
}`;
