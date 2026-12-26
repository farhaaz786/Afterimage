const test=require("node:test");
const assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
test("background and hazard colours never change at former 400-point or metre milestones",()=>{
 const g=boot();g.setup();
 const palette=g.run("JSON.stringify(hazardPalette())");
 for(const mode of ["soft","minimal"]){
  g.run("visualMode='"+mode+"'");
  for(let i=0;i<24;i++){
   g.run("score="+(i*400+.1)+";metres="+(i*400+.1)+";update(.02);draw()");
   assert.equal(g.run("backgroundPaint()"),"#101722");
   assert.equal(g.run("JSON.stringify(hazardPalette())"),palette);
  }
 }
 g.run("resetGame()");
 assert.equal(g.run("backgroundPaint()"),"#101722");
});
test("spark and weave bonuses do not trigger colour changes",()=>{
 const g=boot();g.setup();
 const palette=g.run("JSON.stringify(hazardPalette())");
 g.run("score=380;sparks=[{lane:1,y:player.y,radius:7,pulse:0}];update(.02)");
 assert.ok(g.run("score")>=400);
 g.run("score=790;awardPass({crossingOffset:40});update(.02)");
 assert.ok(g.run("score")>=800);
 assert.equal(g.run("backgroundPaint()"),"#101722");
 assert.equal(g.run("JSON.stringify(hazardPalette())"),palette);
});
test("all hazard families use fixed fills, including walls, with dark outlines",()=>{
 const g=boot();g.setup();
 g.run("obstacles=[];spawnPattern('triangle');spawnPattern('spinner');spawnPattern('twister');spawnPattern('wall')");
 const main=g.run("hazardPalette().main"),twist=g.run("hazardPalette().twist");
 const start=g.paths.length;g.run("for(const o of obstacles)drawObstacle(o)");
 const rendered=g.paths.slice(start);
 assert.ok(rendered.some(([op,c])=>op==="fill"&&c===main));
 assert.ok(rendered.some(([op,c])=>op==="fill"&&c===twist));
 assert.ok(rendered.filter(([op,c])=>op==="stroke"&&c==="#0c0916").length>=5);
});
test("background stays fixed after resizing",()=>{
 const g=boot();g.setup();
 g.win.innerWidth=430;g.fire("window","resize");
 assert.equal(g.run("backgroundPaint()"),"#101722");
});
