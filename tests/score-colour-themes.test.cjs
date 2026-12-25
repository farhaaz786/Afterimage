// Score-based visual milestones; no gameplay settings are changed.
const test = require("node:test");
const assert = require("node:assert/strict");
const {boot} = require("./helpers/game-fixture.cjs");

test("first 400 points stay dark and each 400-point milestone selects the next palette",()=>{
  const g=boot();g.setup();
  const expected=["3,6,12","38,12,64","10,30,70","8,48,38","61,14,30","57,34,10","3,6,12","38,12,64"];
  g.run("score=399.99;updateBackgroundTheme(1)");
  assert.equal(g.run("themeColor"),expected[0]);
  for(let i=1;i<expected.length;i++){
    g.run("score="+(i*400)+";updateBackgroundTheme(.85)");
    assert.equal(g.run("themeColor"),expected[i]);
  }
});
test("milestone colours fade gradually and retarget smoothly after a multi-milestone score jump",()=>{
  const g=boot();g.setup();
  g.run("score=400;updateBackgroundTheme(.425)");
  assert.equal(g.run("themeColor"),"21,9,38");
  const midway=g.run("themeColor");
  g.run("score=1200;updateBackgroundTheme(0)");
  assert.equal(g.run("themeColor"),midway);
  g.run("updateBackgroundTheme(.85)");
  assert.equal(g.run("themeColor"),"8,48,38");
});
test("survival points, a close call and an energy spark all trigger milestones",()=>{
  const g=boot();g.setup(.61);g.run("score=399.99;update(1/60)");
  assert.equal(g.run("themeBand"),1);
  g.setup(.61);
  g.run('score=390;obstacles=[{lane:1,y:player.y+25,size:17,passed:false,type:"triangle"}];update(1/60)');
  assert.equal(g.run("themeBand"),1);
  g.setup(.55);
  g.run("score=770;energy=50;sparks=[{lane:1,y:player.y-4,radius:7,pulse:0}];update(1/60)");
  assert.equal(g.run("themeBand"),2);
});
test("background fill and darkness share the milestone colour and preserve the spotlight",()=>{
  const g=boot();g.setup();
  g.run("score=800;updateBackgroundTheme(.85);drawBackground();drawDarkness()");
  assert.equal(g.fills[0].style,"rgb(10,30,70)");
  assert.equal(g.gradients[0][5],240);
  assert.deepEqual(g.gradientStops[0],[[0,"rgba(10,30,70,0)"],[.45,"rgba(10,30,70,0.02)"],[.75,"rgba(10,30,70,0.30)"],[1,"rgba(10,30,70,0.94)"]]);
  assert.equal(g.gradientStops[1][0][1],"rgba(170,248,255,0.68)");
});
test("restarting a run resets its theme to original black without affecting the high score",()=>{
  const g=boot();g.setup();
  g.run("score=1600;updateBackgroundTheme(.85);gameOver()");
  assert.equal(g.storage.afterimageBest,"1600");
  g.fire("restartButton","click");
  assert.equal(g.run("themeColor"),"3,6,12");
  assert.equal(g.run("themeBand"),0);
  assert.equal(g.run("score"),0);
  assert.equal(g.run("best"),1600);
});
