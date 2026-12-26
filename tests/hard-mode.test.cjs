const test = require("node:test");
const assert = require("node:assert/strict");
const { boot } = require("./helpers/game-fixture.cjs");

test("the harder opening has no time gates and starts spawning in the first half-second", () => {
  const g=boot();g.run("Math.random=()=>.5;resetGame()");
  assert.equal(g.run("fallSpeed"),275);
  g.advance(.25);assert.equal(g.run("spawnedWaves"),0);
  g.advance(.2);assert.equal(g.run("spawnedWaves"),1);
  assert.ok(g.run("obstacles.length>0"));
  assert.ok(g.run("HARD_PATTERNS.has(recentPatterns[0])"));
  assert.ok(g.run("difficultyProfile(7).speed>=350"));
});

test("demanding waves have most of the opening weight and still allow easier waves", () => {
  const g=boot();g.setup();
  const base=g.run("PATTERNS.reduce((sum,p,i)=>sum+(HARD_PATTERNS.has(p)?patternWeights()[i]:0),0)");
  assert.ok(base>=85 && base<=95);
  g.run("gentleStreak=3");
  assert.ok(g.run("PATTERNS.reduce((sum,p,i)=>sum+(HARD_PATTERNS.has(p)?patternWeights()[i]:0),0)")>base*2);
  assert.ok(g.run("patternWeights().slice(0,3).every(w=>w>0)"));
  g.run("Math.random=()=>.99;recordWave('wall');recordWave('pair');recordWave('switchback');recordWave('wall')");
  assert.ok(g.run("PATTERNS.every((p,i)=>!HARD_PATTERNS.has(p)||patternWeights()[i]===0)"));
});

test("switchbacks alternate openings and retain traversable spacing at maximum speed", () => {
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[1363,936]]) {
    for(const direction of [.01,.99]){
      const g=boot();g.win.innerWidth=width;g.win.innerHeight=height;g.fire("window","resize");g.setup();
      g.run("Math.random=()=>"+direction+"; spawnSwitchback();spawnedWaves=1000;fallSpeed=MAX_FALL_SPEED");
      assert.ok(g.run("obstacles.every(o=>o.type==='wall')"));
      assert.ok(g.run("Math.abs(obstacles[0].gapPosition-obstacles[1].gapPosition)>.5"));
      assert.ok(g.run("(obstacles[0].y-obstacles[1].y)/MAX_FALL_SPEED>=.52"));
      // Set up at first opening, then traverse via the REAL smoothed movement
      // after the first wall is safely clear, with an additional reaction beat.
      const survived = g.run(`(()=>{
        player.xRatio=player.targetXRatio=wallGeometry(obstacles[0]).center/W;
        let shift=player.y-90-obstacles[0].y;
        for(const o of obstacles)o.y+=shift;
        const first=obstacles[0],second=obstacles[1];
        let cleared=0;
        for(let i=0;i<240 && state==="playing";i++){
          if(first.y>player.y+first.height/2+player.radius)cleared+=1/120;
          if(cleared>.075)player.targetXRatio=wallGeometry(second).center/W;
          update(1/120);
          if(second.y>player.y+second.height/2+player.radius)return state==="playing";
        }
        return false;
      })()`);
      assert.ok(survived,"switchback "+width+"x"+height+" direction "+direction);
    }
  }
});

test("holding still in the first gate is punished by the opposite second gate", () => {
  const g=boot();g.setup();g.run(`Math.random=()=>.01;spawnSwitchback();spawnedWaves=1000;fallSpeed=MAX_FALL_SPEED;
    player.xRatio=player.targetXRatio=wallGeometry(obstacles[0]).center/W;
    let shift=player.y-90-obstacles[0].y;for(const o of obstacles)o.y+=shift;
    for(let i=0;i<240 && state==="playing";i++)update(1/120)`);
  assert.equal(g.run("state"),"over");
});

test("the opening consistently delivers high obstacle density with measured vertical clearance", () => {
  let hazards=0,hard=0;
  for(let seed=1;seed<=20;seed++){
    const g=boot();
    g.run(`let rng=${seed};Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
      resetGame();let nHaz=0,nHard=0,minSeparation=Infinity;const prev=spawnPattern;
      spawnPattern=p=>{if(HARD_PATTERNS.has(p))nHard++;let n=obstacles.length;
        let r=prev(p);nHaz+=obstacles.length-n;
        let rows=Array.from(new Set(obstacles.filter(o=>o.y<player.y).map(o=>o.y))).sort((a,b)=>a-b);
        for(let i=1;i<rows.length;i++)minSeparation=Math.min(minSeparation,rows[i]-rows[i-1]);return r};
      hitsObstacle=()=>false;tickLoot=()=>{};for(let i=0;i<12*60;i++)update(1/60)`);
    hazards+=g.run("nHaz");hard+=g.run("nHard");
    assert.ok(g.run("minSeparation>=200"),"seed "+seed);
  }
  assert.ok(hazards/20>=10,"opening hazard count "+hazards/20);
  assert.ok(hard/20>=4,"opening hard wave count "+hard/20);
});
