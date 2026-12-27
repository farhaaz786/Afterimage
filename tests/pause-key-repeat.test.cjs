const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");

for(const [key,code] of [["p","KeyP"],["Escape","Escape"]]){
 test(key+" ignores auto-repeat when pausing and resuming",()=>{
  const g=boot();g.setup();
  g.run("collectDrop({kind:'shield'});update(.2)");
  const snap=()=>g.run("JSON.stringify({state,elapsed,score,shield,metres,spawnTimer})");
  const press=(repeat=false)=>g.fire("window","keydown",{key,code,repeat});
  press();assert.equal(g.run("state"),"paused");
  const paused=snap();
  press(true);g.run("update(.25)");
  assert.equal(snap(),paused,"holding the pause key must not resume the run");
  g.fire("window","keyup",{key,code});
  press();assert.equal(g.run("state"),"playing");
  press(true);assert.equal(g.run("state"),"playing","holding the resume key must not pause again");
  g.fire("window","keyup",{key,code});
  g.run("update(.1)");assert.ok(g.run("shield<9.8"));
 });
}
