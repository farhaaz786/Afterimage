const {test}=require('node:test'),assert=require('node:assert/strict'),{boot}=require('./helpers/game-fixture.cjs');
const data=x=>JSON.parse(JSON.stringify(x));
test('paid catalogue quadrupled without removing free or achievement cosmetics',()=>{
 const g=boot();
 assert.equal(g.run('catalog.filter(c=>c[1]>0).length'),80);
 assert.equal(g.run('trailCatalog.filter(c=>c[1]>0).length'),52);
 assert.equal(g.run('catalog.filter(c=>c[1]===null).length'),7);
 assert.equal(g.run('new Set(catalog.map(c=>c[0])).size'),88);
 assert.equal(g.run('new Set(trailCatalog.map(c=>c[0])).size'),56);
 assert.deepEqual(data(g.run('profile.ownedTrails')),[0,1]);assert.equal(g.run('profile.trail'),1);
});
test('purchase, re-equip, save and reload every new cosmetic; same hitbox',()=>{
 const g=boot();g.run('profile.coins=3000000;saveProfile()');
 for(const [kind,collection,first] of [['skin','catalog',25],['trail','trailCatalog',15]]){
  const count=g.run(collection+'.length');
  const equip=kind==='skin'?'equip':'equipTrail';
  for(let i=first;i<count;i++){
   const before=g.run('profile.coins'),price=g.run('cosmeticPrice("'+kind+'",'+i+')');if(price===null){assert.equal(g.run(equip+'('+i+')'),false);continue;}
   assert.equal(g.run(equip+'('+i+')'),true);
   assert.equal(g.run('profile.coins'),before-price);
   assert.equal(g.run(equip+'('+i+')'),true);
   assert.equal(g.run('profile.coins'),before-price);
  }
 }
 const restored=boot({}, {storage:g.storage});
 assert.equal(restored.run('profile.skin'),84);assert.equal(restored.run('profile.trail'),53);
 assert.equal(restored.run('profile.owned.length'),61);assert.equal(restored.run('profile.ownedTrails.length'),41);
 restored.setup();assert.equal(restored.run('player.radius'),11);
 restored.run('for(let i=25;i<catalog.length;i++){profile.skin=i;drawPlayer();drawAvatar(ctx,50,50,i,2.35)}');
 restored.run('for(let i=15;i<trailCatalog.length;i++){profile.trail=i;drawTrailPreview(ctx,trailCatalog[i]);for(let j=0;j<22;j++)tickTrail(.03);drawNeonTrail();settings.reducedMotion=true;drawNeonTrail();settings.reducedMotion=false}');
});
test('shop filters retain browsing, equipped cosmetics and daily pricing',()=>{
 const g=boot();g.run('showPanel("shop")');assert.equal(g.run('overlay.innerHTML.includes("Singularity Core")'),true);
 g.run('skinFilter="New";showPanel("shop")');assert.equal(g.run('overlay.innerHTML.includes("id=\\"look25\\"")'),true);assert.equal(g.run('overlay.innerHTML.includes("id=\\"look1\\"")'),false);
 g.run('skinFilter="Creatures";showPanel("shop")');assert.equal(g.run('overlay.innerHTML.includes("id=\\"look43\\"")'),true);assert.equal(g.run('overlay.innerHTML.includes("id=\\"look25\\"")'),false);
 g.run('trailFilter="New";showPanel("trails")');assert.equal(g.run('overlay.innerHTML.includes("Cosmic Glitter")'),true);assert.equal(g.run('overlay.innerHTML.includes("id=\\"trailLook1\\"")'),false);
});
