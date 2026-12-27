const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
const {scanText}=require("../scripts/secret-scan.cjs");
const key="afterimage.progress.v1",backup=key+".backup.v1";
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function locksMock(){
 let owner=false;
 return {request:async(name,opts,work)=>{
  assert.equal(name,"nova-streak:progress:v1");assert.equal(opts.mode,"exclusive");assert.equal(opts.ifAvailable,true);
  await Promise.resolve();
  if(owner)return work(null);
  owner=true;
  try{return await work({name});}finally{owner=false;}
 }};
}
test("modern checksummed profile restores previous valid snapshot when syntactically valid primary is corrupted",()=>{
 const g=boot();g.run("profile.coins=2000;profile.clearedLevels=40;profile.owned.push(3);profile.skin=3;saveProfile()");
 const good=g.storage[key],changed=JSON.parse(good);changed.coins=0;changed.clearedLevels=1;changed.owned=[0];g.storage[key]=JSON.stringify(changed);
 const r=boot(g.storage);assert.equal(r.run("saveRecovered"),true);
 assert.equal(r.run("profile.coins"),2000);assert.equal(r.run("profile.clearedLevels"),40);assert.equal(r.run("profile.skin"),3);
 assert.equal(r.storage[key],r.storage[backup]);assert.equal(JSON.parse(r.storage[key]).saveFormat,2);
});
test("two corrupt snapshots are preserved rather than silently replaced with a fresh wallet",()=>{
 const g=boot();g.run("profile.coins=100;saveProfile()");
 const damaged=JSON.parse(g.storage[key]);damaged.coins=99;
 const raw=JSON.stringify(damaged),r=boot({[key]:raw,[backup]:raw});
 assert.equal(r.run("saveCorrupt"),true);assert.equal(r.run("startGame()"),false);
 assert.equal(r.run("claimLogin(currentChallengeDay())"),false);
 assert.equal(r.storage[key],raw);assert.equal(r.storage[backup],raw);
 assert.match(r.els.saveAlertText.textContent,/original save has not been overwritten/i);
});
test("older saves migrate without losing progress, and damaged backup is repaired from valid primary",()=>{
 const g=boot({[key]:JSON.stringify({coins:337,clearedLevels:20,owned:[0,3],skin:3})});
 assert.equal(g.run("profile.coins"),337);assert.equal(g.run("profile.skin"),3);
 g.run("saveProfile()");assert.equal(JSON.parse(g.storage[key]).saveFormat,2);
 const broken=JSON.parse(g.storage[backup]);broken.stock={};g.storage[backup]=JSON.stringify(broken);
 const r=boot(g.storage);assert.equal(r.run("profile.coins"),337);assert.equal(r.run("backupOK"),false);
 r.fire("saveRetry","click");assert.equal(r.storage[key],r.storage[backup]);assert.equal(r.run("backupOK"),true);
});
test("exclusive save session prevents simultaneous reward claims and releases on page exit",async()=>{
 const storage={},navigator={locks:locksMock()};
 const a=boot({}, {storage,navigator}),b=boot({}, {storage,navigator});
 assert.equal(a.run("startGame()"),false); // no mutations while awaiting the lock
 await tick();
 assert.equal(a.run("walletLockState"),"held");assert.equal(b.run("walletLockState"),"blocked");
 assert.equal(a.run("claimLogin(currentChallengeDay())"),true);
 assert.equal(b.run("claimLogin(currentChallengeDay())"),false);
 assert.equal(b.run("startGame()"),false);
 assert.equal(JSON.parse(storage[key]).coins,15);
 a.fire("window","pagehide");await tick();
 const c=boot({}, {storage,navigator});await tick();
 assert.equal(c.run("walletLockState"),"held");assert.equal(c.run("claimLogin(currentChallengeDay())"),false);
 assert.equal(c.run("profile.coins"),15);
});
test("a retained back-forward cached page re-checks its save on return",async()=>{
 const storage={},navigator={locks:locksMock()},a=boot({}, {storage,navigator});await tick();
 a.run("saveProfile()");a.fire("window","pagehide");await tick();
 const b=boot({}, {storage,navigator});await tick();b.run("claimLogin(currentChallengeDay())");b.fire("window","pagehide");await tick();
 a.fire("window","pageshow",{persisted:true});await tick();
 assert.equal(a.run("saveConflict"),true);assert.equal(a.run("startGame()"),false);assert.equal(JSON.parse(storage[key]).coins,15);
});
test("lock API rejection degrades to stale-write guard rather than disabling the game",async()=>{
 const g=boot({}, {navigator:{locks:{request(){return Promise.reject(Error("Unavailable"));}}}});await tick();
 assert.equal(g.run("walletLockState"),"fallback");assert.equal(g.run("startGame()"),true);
});
test("automated history scan recognizes representative synthetic secrets without printing values",()=>{
 const fakeGithub="gh"+"p_"+"x".repeat(36),fakePrivate="-----BEGIN "+"PRIVATE KEY-----";
 const fakeStripe="sk_"+"live_"+"x".repeat(24);
 assert.ok(scanText(fakeGithub).includes("GitHub token"));
 assert.ok(scanText(fakePrivate).includes("private key"));
 assert.ok(scanText(fakeStripe).includes("Stripe secret"));
 assert.deepEqual(scanText("score=123; const publicName='Nova Streak';"),[]);
});
test("empty legacy objects cannot silently erase a corrupted save",()=>{
 const g=boot({[key]:"{truncated",[backup]:"{}"});
 assert.equal(g.run("saveCorrupt"),true);assert.equal(g.run("startGame()"),false);
 assert.equal(g.storage[key],"{truncated");assert.equal(g.storage[backup],"{}");
});
