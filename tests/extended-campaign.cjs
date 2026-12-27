const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const html=fs.readFileSync('index.html','utf8'), script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
let count=0;
function ck(v,msg){assert.ok(v,msg);count++;}
function eq(a,b,msg){assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),msg);count++;}
function boot(now,previous,existing,reduce=false,href=null){
 class Element{
  constructor(text=''){this.textContent=text;this.attrs={};this.children={};this.handlers={};this.innerHTML='';this.disabled=false;this.classes=new Set();this.style={setProperty:(k,v)=>{this.style[k]=v}};this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),contains:k=>this.classes.has(k)}}
  querySelector(k){return this.children[k]}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]??null}
  addEventListener(k,f){this.handlers[k]=f}
  getContext(){return new Proxy({}, {get:(t,k)=>t[k]??((...a)=>({addColorStop(){}}))})}
 }
 const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 for(const m of html.matchAll(/<button id="(use[^"]+)".*?class="powerGlyph" aria-hidden="true">([^<]+)<\/span><span class="powerCount">([^<]+)<\/span><\/span><span class="powerLabel">([^<]+)/g))ids[m[1]].children={'.powerGlyph':new Element(m[2]),'.powerCount':new Element(m[3]),'.powerLabel':new Element(m[4])};
 const storage=existing||new Map(previous?[['afterimage.progress.v1',JSON.stringify(previous)]]:[]);
 let time=Date.parse(now);
 class TestDate extends Date{static now(){return time;}}
 const sandbox={URL,Date:TestDate,document:{getElementById:id=>ids[id]??null,addEventListener(){}},window:{location:href?new URL(href):undefined,matchMedia:()=>({matches:reduce}),innerWidth:390,innerHeight:844,devicePixelRatio:2,addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame(){},setInterval(){},console};
 const ctx=vm.createContext(sandbox);
 const run=s=>vm.runInContext(s,ctx);
 run(script);
 return {run,storage,ids,setTime:s=>{time=Date.parse(s)}};
}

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

for(const [width,height] of [[320,568],[390,844],[430,932]]){
 const b=boot("2026-12-26T09:00:00Z",{clearedLevels:25}),r=b.run;
 r('window.innerWidth='+width+';window.innerHeight='+height+';resize()');r(steering);
 let completed=0;
 for(let i=25;i<75;i++){
  if(!r('startLevel('+i+')'))throw Error('Locked '+(i+1));
  r('nextTrail=nextSingle=rareAt=sparkTimer=10000;Math.random=()=>.5;for(let n=0;n<60*240&&state==="playing";n++){steerTest();update(1/60)};update(1.5)');
  let result=r('({state,cleared:levelRun.cleared,total:levels[levelRun.index].route.length,metres,elapsed})');
  if(i===49||i===50||i===74)console.log("Level",i+1,width,result.elapsed.toFixed(1)+"s",result.state);
  eq(result.state,"complete","Level "+(i+1)+" at "+width+"×"+height);eq(result.cleared,result.total);eq(r("profile.clearedLevels"),i+1);completed++;
 }
 eq(completed,50);ck(r('overlay.innerHTML.includes("ALL 75 LEVELS CLEARED")'));console.log(width,completed+"/50");
}

console.log(count+" extended campaign traversal assertions passed.");
