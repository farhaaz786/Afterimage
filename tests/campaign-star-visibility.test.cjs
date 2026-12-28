const test=require("node:test"),assert=require("node:assert/strict"),{boot}=require("./helpers/game-fixture.cjs");
test("campaign selection displays three distinct stars per stage and preserves best ratings",()=>{
 const g=boot();g.run('profile.clearedLevels=3;profile.levelStars[0]=1;profile.levelStars[1]=2;profile.levelStars[2]=3;showPanel("levels")');
 const markup=g.els.overlay.innerHTML;
 assert.equal((markup.match(/class="campaignStars"/g)||[]).length,75);
 assert.equal((markup.match(/class="campaignStar(?: earned)?"/g)||[]).length,225);
 assert.equal((markup.match(/class="campaignStar earned"/g)||[]).length,6);
 assert.ok(markup.includes('aria-label="3 of 3 stars"'));
 assert.ok(markup.includes('</strong><span class="campaignStars"'));
});
test("live projected stars match actual unchanged mastery thresholds, including score and regular coins",()=>{
 const g=boot();g.run("startLevel(0)");
 const rating=()=>g.run("campaignRunStars(levels[0],levelRun,score)");
 assert.equal(rating(),1);
 g.run("levelRun.skillPoints=400;score=levels[0].baseline+400");assert.equal(rating(),1);
 g.run("levelRun.physicalCoins=levels[0].coinGoal;score=levels[0].baseline+399");assert.equal(rating(),2);
 g.run("score++;levelRun.skillPoints=399");assert.equal(rating(),2);
 g.run("levelRun.skillPoints=400");assert.equal(rating(),3);
 assert.equal(g.run("profile.levelStars[0]"),0,"preview must not bank stars before completion");
});
test("campaign HUD projects star progress without using wallet or weave slots at four phone widths",()=>{
 const g=boot();g.run('startLevel(0);let hudCalls=[];ctx.fillText=(text,x,y,max)=>hudCalls.push({text:String(text),x,y,max});weave=4;levelRun.physicalCoins=levels[0].coinGoal');
 for(const width of [320,375,390,430]){
  g.win.innerWidth=width;g.run('resize();hudCalls=[];drawHUD()');
  const calls=JSON.parse(g.run("JSON.stringify(hudCalls)"));
  const stars=calls.filter(x=>x.text==="★"||x.text==="☆");
  assert.equal(stars.length,3);assert.deepEqual(stars.map(x=>x.text),["★","★","☆"]);
  assert.ok(stars.every(x=>x.x-x.max>=width*.70 && x.y===81));
  assert.ok(calls.some(x=>x.text==="IF CLEARED"));
  assert.ok(calls.some(x=>x.text.includes("WEAVE")&&x.x===18&&x.y===42));
  assert.ok(calls.some(x=>x.text==="72/72 COINS"));
  assert.ok(calls.some(x=>x.text==="0/400 SKILL"));
 }
});
test("level clear animates earned stars except in reduced motion; replay cannot lose saved stars",()=>{
 const g=boot();g.run('settings.reducedMotion=false;startLevel(0);profile.levelStars[0]=3;levelRun.next=levelRun.cleared=levels[0].route.length;levelRun.finishCrossed=true;completeLevel();showLevelResult()');
 assert.equal(g.run("profile.levelStars[0]"),3);assert.ok(g.els.overlay.innerHTML.includes('class="campaignStars starReveal"'));
 assert.ok(g.els.overlay.innerHTML.includes('aria-label="1 of 3 stars"'));
 g.run("settings.reducedMotion=true");assert.ok(!g.run("starMarkup(3,true)").includes("starReveal"));
});
