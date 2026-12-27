const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
const key="afterimage.progress.v1",backup=key+".backup.v1";
test("failed reward save rolls back balance and claim; retry awards exactly once",()=>{
 const g=boot();g.run("saveProfile()");
 g.failWrites(true);
 assert.equal(g.run("claimLogin(currentChallengeDay())"),false);
 assert.equal(g.run("profile.coins"),0);assert.equal(g.run("profile.login.claims"),0);
 assert.equal(JSON.parse(g.storage[key]).coins,0);
 assert.match(g.els.saveAlertText.textContent,/could not be saved/);
 g.failWrites(false);
 assert.equal(g.run("claimLogin(currentChallengeDay())"),true);
 assert.equal(g.run("claimLogin(currentChallengeDay())"),false);
 assert.equal(boot(g.storage).run("profile.coins"),15);
});
test("failed purchases never deduct coins, grant items or consume a power",()=>{
 const g=boot();g.run("profile.coins=10000;profile.stock.shield=1;saveProfile()");
 g.failWrites(true);
 assert.equal(g.run("equip(1)"),false);
 assert.equal(g.run("equipTrail(2)"),false);
 assert.equal(g.run("buyPower('boost')"),false);
 assert.equal(g.run("buyUpgrade('boost',0)"),false);
 assert.equal(g.run("profile.coins"),10000);
 assert.equal(g.run("profile.owned.includes(1)"),false);
 g.failWrites(false);g.setup();g.failWrites(true);
 assert.equal(g.run("usePower('shield')"),false);
 assert.equal(g.run("profile.stock.shield"),1);
 assert.equal(g.run("shield"),0);assert.equal(g.run("state"),"paused");
});
test("failed gameplay save pauses immediately, retains pending coins and resumes after durable retry",()=>{
 const g=boot();g.setup();g.run("saveProfile()");g.failWrites(true);
 g.run("loot=[{kind:'coin',x:.5,y:player.y}];update(.01)");
 assert.equal(g.run("state"),"paused");assert.equal(g.run("profile.coins"),1);
 assert.equal(JSON.parse(g.storage[key]).coins,0);
 assert.equal(g.run("resumeGame()"),false);
 g.failWrites(false);assert.equal(g.run("resumeGame()"),true);
 assert.equal(JSON.parse(g.storage[key]).coins,1);
 assert.equal(JSON.parse(g.storage[backup]).coins,1);
 assert.equal(g.run("runCoins"),1);
});
test("outdated tab pauses, cannot start or resume, and cannot overwrite current profile",()=>{
 const g=boot();g.setup();g.run("saveProfile()");
 const newer=JSON.parse(g.storage[key]);newer.coins=999;
 g.storage[key]=JSON.stringify(newer);g.fire("window","storage",{key,newValue:g.storage[key]});
 assert.equal(g.run("state"),"paused");assert.equal(g.run("saveConflict"),true);
 assert.match(g.els.saveAlertText.textContent,/another tab/);
 assert.equal(g.run("resumeGame()"),false);assert.equal(g.run("startGame()"),false);
 assert.equal(g.run("claimLogin(currentChallengeDay())"),false);
 assert.equal(JSON.parse(g.storage[key]).coins,999);
});
test("backup write failure keeps successful primary and reports degraded recovery",()=>{
 const g=boot();g.run("saveProfile()");g.failWrites(backup);
 assert.equal(g.run("claimLogin(currentChallengeDay())"),true);
 assert.equal(JSON.parse(g.storage[key]).coins,15);
 assert.equal(JSON.parse(g.storage[backup]).coins,0);
 assert.match(g.els.saveAlertText.textContent,/backup is unavailable/);
 g.failWrites(false);g.fire("saveRetry","click");
 assert.equal(JSON.parse(g.storage[backup]).coins,15);
 assert.equal(g.run("backupOK"),true);
});
test("normal and daily challenge transactions roll back on failed primary writes",()=>{
 const g=boot();g.run("profile.total=30;profile.daily.progress[0]=dailyDefinitions(profile.daily.day)[0].goal;saveProfile()");
 g.failWrites(true);
 assert.equal(g.run("claimNormal(0,0)"),false);
 assert.equal(g.run("claimDaily(0,profile.daily.day)"),false);
 assert.equal(g.run("profile.coins"),0);assert.equal(g.run("profile.normal[0].tier"),0);assert.equal(g.run("profile.daily.claimed[0]"),false);
});
test("campaign completion holds results until the pending first-clear reward saves",()=>{
 const g=boot();g.run("startLevel(0);saveProfile();levelRun.cleared=levelRun.next=levels[0].route.length;levelRun.finishCrossed=true");
 g.failWrites(true);g.run("completeLevel();update(2)");
 assert.equal(g.run("state"),"celebrating");assert.equal(g.run("profile.clearedLevels"),1);
 assert.equal(JSON.parse(g.storage[key]).clearedLevels,0);
 assert.equal(g.run("startGame()"),false);
 g.failWrites(false);g.fire("saveRetry","click");g.run("update(2)");
 assert.equal(g.run("state"),"complete");assert.equal(JSON.parse(g.storage[key]).clearedLevels,1);
 assert.equal(JSON.parse(g.storage[key]).coins,40);
});
