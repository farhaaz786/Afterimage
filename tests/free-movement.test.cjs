// Run with: node --test tests/*.test.cjs
// Mocked game logic tests; a physical-device playtest is still required.
const test = require("node:test");
const assert = require("node:assert/strict");
const { boot } = require("./helpers/game-fixture.cjs");

test("starts at the original center and fixed vertical position", () => {
  const g=boot(); g.fire("startButton","click");
  assert.equal(g.run("playerX()"),195);
  assert.equal(g.run("player.y"),844*.77);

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
  g.advance(1);assert.ok(Math.abs(g.run("playerX()")-13)<.001);
  g.pointer("pointermove",390,1,{pointerType:"mouse"});g.advance(1);
  assert.equal(g.run("player.targetXRatio"),g.run("PLAY_RIGHT"));
  assert.ok(Math.abs(g.run("playerX()")-(390-13))<.001);
  g.pointer("pointerup",390,1,{pointerType:"mouse"});
  g.pointer("pointermove",100,1,{pointerType:"mouse"});
  assert.equal(g.run("player.targetXRatio"),g.run("PLAY_RIGHT"));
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
test("collision and dodging use actual player coordinate rather than a lane",()=>{
  const g=boot();g.setup(.55);
  g.run('obstacles=[{lane:1,y:player.y-4,size:17,passed:false,type:"triangle"}];update(1/60)');
  assert.equal(g.run("state"),"over");
  g.setup(.62);
  g.run('obstacles=[{lane:1,y:player.y-4,size:17,passed:false,type:"triangle"}];update(1/60)');
  assert.equal(g.run("state"),"playing");
});
test("spark awards points at an in-between position",()=>{
  const g=boot();g.setup(.55);g.run("sparks=[{lane:1,y:player.y-4,radius:7,pulse:0}];update(1/60)");
  assert.equal(g.run("sparks.length"),0);

  assert.ok(g.run("score")>50 && g.run("score")<51);
});
test("existing near-miss bonus is not duplicated",()=>{
  const g=boot();g.setup(.61);g.run('obstacles=[{lane:1,y:player.y-2,size:17,passed:false,type:"triangle"}];update(.18)');
  assert.ok(g.run("score")>=25&&g.run("score")<28);
  g.run("update(1/60)");assert.ok(g.run("score")<28);
});
test("single spinners fall diagonally and bounce from the first wave",()=>{
  const g=boot();g.setup(.2);
  g.run("Math.random=()=>.1;");
  // Isolate the single spinner irrespective of the randomized wave selector.
  g.run("obstacles=[];spawnSpinner();obstacles[0].x=W*.7;obstacles[0].vx=110;update(1/60)");
  assert.ok(g.run("obstacles[0].x")>390*.7&&g.run("obstacles[0].y")>-35);
  g.run("obstacles[0].x=W*PLAY_RIGHT-.1;update(1/60)");
  assert.ok(g.run("obstacles[0].x")<=377 && g.run("obstacles[0].x")>375);
  assert.ok(g.run("obstacles[0].vx")<0);
});
test("personal best is saved and restored",()=>{
  const g=boot();g.setup();g.run("score=123.7;gameOver()");
  assert.equal(g.storage.afterimageWeaveBest,"123");
  const fresh=boot(g.storage);assert.equal(fresh.els.menuBest.textContent,"ENDLESS BEST: 123");
});
test("resize preserves relative horizontal position and new vertical height",()=>{
  const g=boot();g.setup(.63);
  g.win.innerWidth=430;g.win.innerHeight=932;g.fire("window","resize");g.run("update(1/60)");
  assert.equal(g.run("playerX()"),430*.63);
  assert.equal(g.run("player.y"),932*.77);
});



test("a minute without pickups never ends a run and aura stays constant",()=>{
 const g=boot();g.setup();g.run("draw();update(60);draw()");
 assert.equal(g.run("state"),"playing");assert.equal(g.gradients.length,2);
 assert.equal(g.gradients[0][5],110);assert.deepEqual(g.gradients[0],g.gradients[1]);
});
test("alternating close passes build to five and wide passes reset",()=>{
 const g=boot();g.setup();
 g.run("for(const crossingOffset of [40,-40,40,-40,40,-40])awardPass({crossingOffset})");
 assert.equal(g.run("score"),500);assert.equal(g.run("weave"),5);
 g.run("awardPass({crossingOffset:-40})");assert.equal(g.run("weave"),1);
 g.run("awardPass({crossingOffset:90})");assert.equal(g.run("weave"),0);
});
test("collision ends run and restart clears bonus while preserving original record",()=>{
 const g=boot({afterimageBest:"800"});g.setup();
 g.run("awardPass({crossingOffset:40});obstacles=[{type:'triangle',lane:1,size:17,y:player.y}];update(.02)");
 assert.equal(g.run("state"),"over");g.fire("restartButton","click");
 assert.equal(g.run("weave+bestWeave"),0);assert.equal(g.storage.afterimageBest,"800");
});
test("paired blades give only one bonus",()=>{
 const g=boot();g.setup();g.run("spawnPair();for(const o of obstacles){o.y=player.y-1;o.x=playerX()+(o.pairSide==='left'?-52:52)}update(.22)");
 assert.equal(g.run("weave"),1);assert.equal(Math.floor(g.run("score")),27);
});
