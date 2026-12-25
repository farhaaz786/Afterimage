const test = require("node:test");
const assert = require("node:assert/strict");
const {boot} = require("./helpers/game-fixture.cjs");
test("black until 400 and a fresh start clears the neon",()=>{
 const g=boot();g.setup();g.run("score=399.8;update(.01)");
 assert.equal(g.run("backgroundPaint()"),"#03060c");
 g.run("update(.02);draw()");assert.equal(g.run("neon.band"),1);
 g.run("resetGame()");assert.equal(g.run("backgroundPaint()"),"#03060c");
});
test("first colour varies and no adjacent milestone repeats",()=>{
 const g=boot();g.setup();
 for(let i=0;i<8;i++){
   g.run("resetGame();Math.random=()=>"+((i+.5)/8)+";score=400;updateNeon(1)");
   assert.equal(g.run("neon.index"),i);
   for(let j=2;j<=22;j++){
     const prev=g.run("neon.index");g.run("score="+j*400+";updateNeon(1)");
     assert.notEqual(g.run("neon.index"),prev);
   }
 }
});
test("spark and weaving bonuses trigger changes without landing exactly on a threshold",()=>{
 const g=boot();g.setup();g.run("score=380;sparks=[{lane:1,y:player.y,radius:7,pulse:0}];update(.02)");
 assert.equal(g.run("neon.band"),1);
 g.run("score=790;awardPass({crossingOffset:40});update(.02)");
 assert.equal(g.run("neon.band"),2);
});
test("smooth fade, stable cached paint and responsive width",()=>{
 const g=boot();g.setup();g.run("Math.random=()=>0;score=400;updateNeon(.4);draw()");
 assert.equal(g.run("neon.rgb[0]"),128);
 g.run("updateNeon(.4);draw()");assert.equal(g.run("neon.rgb[0]"),255);
 assert.equal(g.run("backgroundPaint()===backgroundPaint()"),true);
 assert.equal(g.run("backgroundPaint().stops.length"),9);
 g.win.innerWidth=430;g.fire("window","resize");
 assert.equal(g.run("backgroundPaint().args[2]"),430);
});

test("all eight neon environments use a distinct hazard palette, including walls",()=>{
 const g=boot(); g.setup();
 const selected=[];
 for(let i=0;i<8;i++){
   g.run("neon.index="+i+";obstacles=[];spawnPattern('triangle');spawnPattern('spinner');spawnPattern('twister');spawnPattern('wall')");
   const main=g.run("hazardPalette().main");
   const twist=g.run("hazardPalette().twist");
   const start=g.paths.length;g.run("for(const o of obstacles)drawObstacle(o)");
   const rendered=g.paths.slice(start);
   assert.ok(rendered.some(([op,c])=>op==="fill"&&c===main));
   assert.ok(rendered.some(([op,c])=>op==="fill"&&c===twist));
   assert.ok(rendered.filter(([op,c])=>op==="stroke"&&c==="#0c0916").length>=5);
   assert.notEqual(main,"#75f2ff"); assert.notEqual(twist,"#75f2ff");
   selected.push(main);
 }
 assert.equal(new Set(selected).size,8);
});
test("existing hazards recolour at a milestone without moving or changing collision geometry",()=>{
 const g=boot();g.setup();g.run("spawnPattern('wall')");
 const before=g.run("JSON.stringify(obstacles)");
 const first=g.run("hazardPalette().main");
 g.run("Math.random=()=>0;score=400;updateNeon(.01)");
 assert.notEqual(g.run("hazardPalette().main"),first);
 assert.equal(g.run("JSON.stringify(obstacles)"),before);
 g.run("resetGame()");
 assert.equal(g.run("hazardPalette().main"),first);
});
