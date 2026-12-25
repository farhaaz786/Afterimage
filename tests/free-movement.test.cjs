// Run with: node --test tests/*.test.cjs
// Mocked game logic tests; a physical-device playtest is still required.
const test = require("node:test");
const assert = require("node:assert/strict");
const { boot } = require("./helpers/game-fixture.cjs");

test("starts at the original center and fixed vertical position", () => {
  const g=boot(); g.fire("startButton","click");
  assert.equal(g.run("playerX()"),195);
  assert.equal(g.run("player.y"),844*.77);
  assert.equal(g.run("energy"),100);
  assert.equal(g.run("state"),"playing");
});
test("tracks finger at non-lane positions, smoothly and without moving vertically",()=>{
  const g=boot();g.setup();g.pointer("pointerdown",253.5);
  g.advance(.0167);
  assert.ok(g.run("player.xRatio")>.5 && g.run("player.xRatio")<.65);
  g.advance(1);
  assert.ok(Math.abs(g.run("player.xRatio")-.65)<.00001);
  assert.equal(g.run("player.y"),844*.77);
  g.pointer("pointermove",132.6);g.advance(1);
  assert.ok(Math.abs(g.run("player.xRatio")-.34)<.00001);
  g.pointer("pointerup",132.6);
  g.pointer("pointermove",300);g.advance(.5);
  assert.ok(Math.abs(g.run("player.xRatio")-.34)<.00001);
});
test("mouse drag, corridor bounds and no hover movement after release",()=>{
  const g=boot();g.setup();g.pointer("pointerdown",1,1,{pointerType:"mouse"});
  g.advance(1);assert.ok(Math.abs(g.run("player.xRatio")-.2)<.00001);
  g.pointer("pointermove",390,1,{pointerType:"mouse"});g.advance(1);
  assert.equal(g.run("player.targetXRatio"),.8);
  assert.ok(Math.abs(g.run("player.xRatio")-.8)<.00001);
  g.pointer("pointerup",390,1,{pointerType:"mouse"});
  g.pointer("pointermove",100,1,{pointerType:"mouse"});
  assert.equal(g.run("player.targetXRatio"),.8);
});
test("additional touch is ignored and cancel releases the active pointer",()=>{
  const g=boot();g.setup();g.pointer("pointerdown",234);
  g.pointer("pointerdown",100,2,{isPrimary:false});
  g.pointer("pointermove",100,2,{isPrimary:false});
  assert.equal(g.run("player.targetXRatio"),.6);
  g.pointer("pointercancel",234);assert.equal(g.run("activePointerId"),null);
  g.pointer("pointerdown",156,3);assert.equal(g.run("activePointerId"),3);
  g.fire("window","blur");assert.equal(g.run("activePointerId"),null);
});
test("keyboard taps and held keys move continuously; blur stops held keys",()=>{
  const g=boot();g.setup();
  g.fire("window","keydown",{key:"ArrowRight",code:"ArrowRight"});
  g.advance(.2);assert.ok(g.run("player.xRatio")>.6);
  g.fire("window","keyup",{key:"ArrowRight",code:"ArrowRight"});
  const target=g.run("player.targetXRatio");g.advance(.2);
  assert.equal(g.run("player.targetXRatio"),target);
  g.fire("window","keydown",{key:"a",code:"KeyA"});g.advance(.3);
  assert.ok(g.run("player.xRatio")<.6);
  g.fire("window","blur");const stopped=g.run("player.targetXRatio");
  g.advance(.2);assert.equal(g.run("player.targetXRatio"),stopped);
});
test("lighting and player drawing share the moving position; light shrinks",()=>{
  const g=boot();g.setup(.63);g.run("drawDarkness(); drawPlayer()");
  assert.ok(g.gradients.every(a=>a[0]===390*.63 && a[1]===844*.77));
  assert.ok(g.arcs.every(a=>a[0]===390*.63 && a[1]===844*.77));
  assert.equal(g.gradients[0][5],240);
  g.run("energy=20;drawDarkness()");
  assert.equal(g.gradients[2][5],124);
});
test("collision and dodging use actual player coordinate rather than a lane",()=>{
  const g=boot();g.setup(.55);
  g.run('obstacles=[{lane:1,y:player.y-4,size:17,passed:false,type:"triangle"}];update(1/60)');
  assert.equal(g.run("state"),"over");
  g.setup(.62);
  g.run('obstacles=[{lane:1,y:player.y-4,size:17,passed:false,type:"triangle"}];update(1/60)');
  assert.equal(g.run("state"),"playing");
});
test("spark restores energy and points at an in-between position",()=>{
  const g=boot();g.setup(.55);g.run("energy=50;sparks=[{lane:1,y:player.y-4,radius:7,pulse:0}];update(1/60)");
  assert.equal(g.run("sparks.length"),0);
  assert.ok(g.run("energy")>74 && g.run("energy")<75);
  assert.ok(g.run("score")>50 && g.run("score")<51);
});
test("existing near-miss bonus is not duplicated",()=>{
  const g=boot();g.setup(.61);g.run('obstacles=[{lane:1,y:player.y+25,size:17,passed:false,type:"triangle"}];update(1/60)');
  assert.ok(g.run("score")>=25&&g.run("score")<26);
  g.run("update(1/60)");assert.ok(g.run("score")<26);
});
test("single spinners fall diagonally and bounce from the first wave",()=>{
  const g=boot();g.setup(.2);
  g.run("Math.random=()=>.1;");
  // Isolate the single spinner irrespective of the randomized wave selector.
  g.run("obstacles=[];spawnSpinner();obstacles[0].x=W*.7;obstacles[0].vx=110;update(1/60)");
  assert.ok(g.run("obstacles[0].x")>390*.7&&g.run("obstacles[0].y")>-35);
  g.run("obstacles[0].x=W*.8-.1;update(1/60)");
  assert.ok(g.run("obstacles[0].x")<=390*.8 && g.run("obstacles[0].x")>390*.8-2);
  assert.ok(g.run("obstacles[0].vx")<0);
});
test("energy depletion, game-over and restart continue to work",()=>{
  const g=boot();g.setup(.47);g.run("energy=.01;update(1/60)");
  assert.equal(g.run("state"),"over");
  g.fire("restartButton","click");assert.equal(g.run("state"),"playing");
  assert.equal(g.run("player.xRatio"),.5);
});
test("personal best is saved and restored",()=>{
  const g=boot();g.setup();g.run("score=123.7;gameOver()");
  assert.equal(g.storage.afterimageBest,"123");
  const fresh=boot(g.storage);assert.equal(fresh.els.menuBest.textContent,"BEST: 123");
});
test("resize preserves relative horizontal position and new vertical height",()=>{
  const g=boot();g.setup(.63);
  g.win.innerWidth=430;g.win.innerHeight=932;g.fire("window","resize");g.run("update(1/60)");
  assert.equal(g.run("playerX()"),430*.63);
  assert.equal(g.run("player.y"),932*.77);
});


test("brighter surrounding light retains original radius and dark outer edge",()=>{
  const g=boot();g.setup();g.run("drawDarkness()");
  assert.equal(g.gradients.length,2);
  assert.equal(g.gradients[0][5],240);
  assert.equal(g.gradients[1][5],216);
  assert.deepEqual(g.gradientStops[0],[[0,"rgba(3,6,12,0)"],[.45,"rgba(3,6,12,0.02)"],[.75,"rgba(3,6,12,0.30)"],[1,"rgba(3,6,12,0.94)"]]);
  const alpha = color => Number(color.split(",").pop().slice(0,-1));
  assert.ok(alpha(g.gradientStops[1][0][1])>=.65);
  assert.ok(alpha(g.gradientStops[1][1][1])>=.38);
  assert.ok(alpha(g.gradientStops[1][2][1])>=.1);
  assert.equal(alpha(g.gradientStops[1][3][1]),0);
});
test("strong aura fades smoothly with energy and returns after refill",()=>{
  const g=boot();g.setup();
  const alpha = color => Number(color.split(",").pop().slice(0,-1));
  for(const e of [100,50,20,0,100])g.run("energy="+e+";drawDarkness()");
  const radii=[0,2,4,6,8].map(i=>g.gradients[i][5]);
  assert.deepEqual(radii,[240,167.5,124,95,240]);
  const intensity=[1,3,5,7,9].map(i=>alpha(g.gradientStops[i][0][1]));
  assert.ok(intensity[0]>intensity[1]&&intensity[1]>intensity[2]&&intensity[2]>intensity[3]);
  assert.equal(intensity[0],intensity[4]);
  assert.ok(intensity.every(a=>a>0&&a<=1));
});
