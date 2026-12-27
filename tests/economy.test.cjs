const test=require("node:test"),assert=require("node:assert/strict");
const {boot}=require("./helpers/game-fixture.cjs");
test("curved trail and separate coin stay inside finger bounds",()=>{
 const g=boot();g.setup();g.run("addTrail();draw()");
 assert.ok(g.run("loot.length>=7&&loot.length<=10&&loot.every(d=>d.x>=PLAY_LEFT&&d.x<=PLAY_RIGHT)"));
 assert.ok(g.run("Math.abs(loot[0].x-loot.at(-1).x)>.05"));
 assert.ok(g.run("loot.at(-2).y-loot.at(-1).y===38"));
 const count=g.run("loot.length");g.run("addSingleCoin()");assert.equal(g.run("loot.length"),count+1);
});
test("contact banks a coin once and reload keeps it",()=>{
 const g=boot();g.setup();g.run('loot=[{kind:"coin",x:.5,y:player.y}];update(.03);update(.03)');
 assert.equal(g.run("runCoins"),1);assert.equal(boot(g.storage).run("profile.coins"),1);
});
test("shop guards prices, unlocks, ownership and repeat equips",()=>{
 const g=boot();assert.equal(g.run("equip(1)"),false);
 g.run("profile.coins=cosmeticPrice(\"skin\",1)+cosmeticPrice(\"skin\",6);equip(1);equip(0);equip(1);equip(6);showPanel('shop');showPanel('tasks')");
 assert.equal(g.run("profile.coins"),0);
 const fresh=boot(g.storage);assert.equal(fresh.run("profile.skin"),6);
 assert.equal(fresh.run("profile.owned.includes(1)"),true);
 assert.equal(fresh.run("equip(-1)"),false);
});
test("challenges pay once even after reload",()=>{
 const g=boot();assert.equal(g.run("claimNormal(0,0)"),false);
 assert.equal(g.run("profile.total=30;claimNormal(0,0)"),true);
 const fresh=boot(g.storage);assert.equal(fresh.run("claimNormal(0,0)"),false);
 assert.equal(fresh.run("profile.coins"),25);
});
test("boost clears threats, flies exactly 350 m, resumes normal spawning and resets",()=>{
 const g=boot();g.setup();g.run('metres=52;spawnPair();collectDrop({kind:"boost"});update(1);draw()');
 assert.equal(g.run("obstacles.length"),0);assert.ok(g.run("metres>52&&metres<402"));
 g.run("tickJet(1.35);draw()");assert.equal(g.run("metres"),402);assert.equal(g.run("jet"),null);
 g.run("update(1)");assert.ok(g.run("obstacles.length>0"));
 g.run("gameOver();resetGame()");assert.equal(g.run("metres+runCoins+magnet"),0);
 assert.equal(g.run("profile.jets"),1);
});
test("magnet draws offset coins for eight seconds",()=>{
 const g=boot();g.setup();g.run('collectDrop({kind:"magnet"});loot=[{kind:"coin",x:.73,y:player.y-120}];update(.6)');
 assert.equal(g.run("runCoins"),1);g.run("update(7.5)");assert.equal(g.run("magnet"),0);
});
test("all sixteen designs retain original collision radius",()=>{
 const g=boot();g.setup();g.run("for(let i=0;i<catalog.length;i++){profile.skin=i;draw()}");
 assert.equal(g.run("player.radius"),11);
});
test("bad save data cannot equip unknown cosmetics or create negative balance",()=>{
 const g=boot({"afterimage.progress.v1":JSON.stringify({coins:-20,skin:99,owned:[99]})});
 assert.equal(g.run("profile.coins+profile.skin"),0);
});
test("all four rare drops can appear and be collected through normal updates",()=>{
 for(const [value,kind] of [[.1,"boost"],[.45,"shield"],[.62,"rush"],[.8,"magnet"]]){
 const g=boot();g.setup();g.run("Math.random=()=>"+value+";rareAt=0;update(.02);draw()");
 assert.equal(g.run("loot[0].kind"),kind);
 g.run("loot[0].x=.5;loot[0].y=player.y;update(.01)");
 assert.ok(g.run("jet!==null||magnet>0||shield>0||coinRush>0"));
 }
});
test("coins touching a hazard are removed and cannot pay out",()=>{
 const g=boot();g.setup();
 g.run("loot=[{kind:'coin',x:.25,y:100}];obstacles=[{type:'triangle',xRatio:.25,y:100,size:17,passed:false}];update(.01)");
 assert.equal(g.run("loot.length"),0);assert.equal(g.run("profile.coins"),0);
});
test("distance increases separately from score and records at run end",()=>{
 const g=boot();g.setup();g.run("update(2);gameOver()");
 assert.ok(g.run("Math.abs(metres-BASE_FALL_SPEED*2/20)<1e-6"));assert.equal(g.run("profile.longest"),Math.floor(g.run("metres")));
 assert.ok(g.run("profile.high")>=19);
});
test("temporary ad callbacks award nothing",()=>{
 const g=boot();g.run("for(const f of Object.values(rewardCallbacks))f()");
 assert.equal(g.run("profile.coins"),0);
});


test("Starship Rocket is the most expensive purchasable character; purchase and equip persist",()=>{
 const g=boot();
 assert.equal(g.run("catalog[15][0]"),"Starship Rocket");
 assert.equal(g.run("catalog[15][1]"),25000);
 assert.ok(g.run("catalog.every((c,i)=>i===15||!Number.isFinite(c[1])||c[1]<catalog[15][1])"));
 g.run("profile.coins=cosmeticPrice('skin',15)-1");assert.equal(g.run("equip(15)"),false);
 assert.equal(g.run("profile.coins"),g.run("cosmeticPrice('skin',15)-1"));
 g.run("profile.coins=cosmeticPrice('skin',15)");assert.equal(g.run("equip(15)"),true);
 assert.equal(g.run("profile.coins"),0);
 const r=boot(g.storage);assert.equal(r.run("profile.skin"),15);
 r.setup();r.run("drawPlayer()");assert.equal(r.run("player.radius"),11);
 assert.equal(r.run("equip(15)"),true);assert.equal(r.run("profile.coins"),0);
});
test("new boost and magnet prices are exact, without changing already-owned stock",()=>{
 const g=boot({"afterimage.progress.v1":JSON.stringify({coins:199,stock:{boost:2,magnet:3}})});
 assert.equal(g.run("powerCatalog.magnet.price"),200);
 assert.equal(g.run("powerCatalog.boost.price"),350);
 assert.equal(g.run("profile.stock.boost"),2);assert.equal(g.run("profile.stock.magnet"),3);
 assert.equal(g.run("buyPower('magnet')"),false);
 g.run("profile.coins=349");assert.equal(g.run("buyPower('boost')"),false);
 g.run("profile.coins=550");
 assert.equal(g.run("buyPower('magnet')"),true);assert.equal(g.run("profile.coins"),350);
 assert.equal(g.run("buyPower('boost')"),true);assert.equal(g.run("profile.coins"),0);
 assert.equal(g.run("profile.stock.boost"),3);assert.equal(g.run("profile.stock.magnet"),4);
});
