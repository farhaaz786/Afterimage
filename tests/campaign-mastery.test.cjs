const test=require('node:test'),assert=require('node:assert/strict'),{boot}=require('./helpers/game-fixture.cjs');
test('all 75 stages have calibrated fixed minimum and +400 mastery target, and high regular-coin goals',()=>{
 const g=boot();assert.equal(g.run('CAMPAIGN_BASE_SCORES.length'),75);
 assert.ok(g.run('levels.every(l=>l.baseline>=250&&l.coinGoal>=60)'));
 g.run('showPanel("levels")');assert.ok(g.els.overlay.innerHTML.includes((g.run("levels[44].baseline")+400)+" score"));assert.ok(g.els.overlay.innerHTML.includes((g.run("levels[74].baseline")+400)+" score"));
 for(let i=0;i<75;i++){g.run('state="menu";profile.clearedLevels=74;startLevel('+i+');levelRun.next=levelRun.cleared=levels['+i+'].route.length;levelRun.finishCrossed=true;completeLevel()');assert.equal(g.run('Math.floor(score)'),g.run('levels['+i+'].baseline'));}
});
test('skill points are genuine and unmultiplied, cannot farm a duplicate wave or shielded close call',()=>{
 const g=boot();g.run('startLevel(0);doubleScore=30;awardPass({type:"triangle",crossingOffset:42,masteryId:"a"})');assert.equal(g.run('levelRun.skillPoints'),25);assert.equal(g.run('score'),50);
 g.run('awardPass({type:"triangle",crossingOffset:42,masteryId:"a"})');assert.equal(g.run('levelRun.skillPoints'),25);
 g.run('shield=1;awardPass({type:"triangle",crossingOffset:42,masteryId:"b"})');assert.equal(g.run('levelRun.skillPoints'),25);
 g.run('shield=0;coinRush=1;bankCoin({x:.5,y:player.y});coinRush=0;doubleCoins=1;bankCoin({x:.5,y:player.y})');assert.equal(g.run('levelRun.physicalCoins'),1);
});
test('boss phase refuses shield or rush without consuming inventory; normal stage permits shield',()=>{
 const g=boot();g.run('profile.clearedLevels=14;startLevel(14);profile.stock.shield=1;levelRun.bossIntro=elapsed');assert.equal(g.run('usePower("shield")'),false);assert.equal(g.run('profile.stock.shield'),1);assert.equal(g.run('collectDrop({kind:"rush"})'),false);
});
test('all levels punish a stationary player with actual collisions',()=>{
 const g=boot();g.run('profile.clearedLevels=74;campaignLootForWave=()=>{}');
 for(let i=0;i<75;i++){g.run('state="menu";startLevel('+i+');rareAt=10000;for(let n=0;n<60*160&&state==="playing";n++)update(1/60)');assert.equal(g.run('state'),'over','level '+(i+1));}
});
