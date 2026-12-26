const test=require("node:test");
const assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
function luminance(rgb){
 const channels=rgb.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
 return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
}
function hex(s){return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16))}
test("every fixed hazard colour contrasts with the muted background",()=>{
 const g=boot();g.setup();
 const bg=hex(g.run("backgroundPaint()"));
 assert.ok(bg.every(v=>v<80));
 for(const c of Object.values(JSON.parse(g.run("JSON.stringify(hazardPalette())")))){
  assert.ok((luminance(hex(c))+.05)/(luminance(bg)+.05)>4.5,c);
 }
});
test("minimal mode persists without altering wallet, score or progression",()=>{
 const g=boot();g.setup();
 const before=g.run("JSON.stringify(profile)");
 g.run("score=400;toggleVisualMode()");
 assert.equal(g.run("backgroundPaint()"),"#101722");
 assert.equal(g.run("hazardPalette()===DEFAULT_HAZARDS"),true);
 assert.equal(g.storage["afterimage.visual.v1"],"minimal");
 g.run("score=800;draw()");
 assert.equal(g.run("backgroundPaint()"),"#101722");
 assert.equal(g.gradients.length,0);
 assert.equal(g.run("JSON.stringify(profile)"),before);
 const h=boot(g.storage);
 assert.equal(h.run("visualMode"),"minimal");
 h.run("toggleVisualMode()");
 assert.equal(h.storage["afterimage.visual.v1"],"soft");
});
test("soft aura remains decorative, and both modes preserve same gameplay",()=>{
 const soft=boot(),minimal=boot({"afterimage.visual.v1":"minimal"});
 for(const g of [soft,minimal]){
  g.setup();g.run("Math.random=()=>.3;score=399;draw();player.targetXRatio=.7");
  g.advance(1);
  g.run("draw()");
 }
 assert.equal(soft.run("JSON.stringify({player,score,metres,obstacles,profile})"),minimal.run("JSON.stringify({player,score,metres,obstacles,profile})"));
 assert.ok(soft.gradientStops.every(stops=>stops.every(([,s])=>Number(s.split(",").pop().replace(")",""))<=.14)));
 assert.equal(minimal.gradientStops.length,0);
});
