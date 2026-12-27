const test=require('node:test'),assert=require('node:assert/strict'),{boot}=require('./helpers/game-fixture.cjs');
const plain=x=>JSON.parse(JSON.stringify(x));
function clear(g,i){g.run('levelRun.next=levelRun.cleared=levels['+i+'].route.length;levelRun.finishCrossed=true;completeLevel();update(1.5)')}
test('five chapters, five bosses, distinct attack sequences, 225 stars and original level IDs',()=>{
 const g=boot();
 assert.deepEqual(plain(g.run('levels.filter(l=>l.boss).map(l=>levels.indexOf(l)+1)')),[15,30,45,60,75]);
 assert.equal(g.run('new Set(chapters.map(c=>c.attacks.join("|"))).size'),5);
 assert.equal(g.run('levels.every((l,i)=>l.chapter===Math.floor(i/15)&&l.coinGoal>=4&&(!l.boss||l.route.length>l.bossStart))'),true);
 g.run('showPanel("levels")');assert.match(g.els.overlay.innerHTML,/225 stars/);assert.match(g.els.overlay.innerHTML,/The Overlord/);
});
test('legacy clears preserve coins and one star, but never grant new boss rewards without replay',()=>{
 const g=boot({'afterimage.progress.v1':JSON.stringify({coins:120000,clearedLevels:75,owned:[0,85],ownedTrails:[0,1,54],skin:85,trail:54})});
 assert.equal(g.run('campaignStarTotal()'),75);
 assert.deepEqual(plain(g.run('profile.bossCleared')),[false,false,false,false,false]);
 assert.equal(g.run('profile.owned.includes(85)||profile.ownedTrails.includes(54)'),false);
 for(const c of plain(g.run('chapters'))){assert.equal(g.run((c.rewardKind==='skin'?'equip':'equipTrail')+'('+c.rewardId+')'),false)}
 assert.equal(g.run('profile.coins'),120000);
});
test('boss rewards require a finish, persist exactly once and are equip-only',()=>{
 const g=boot({'afterimage.progress.v1':JSON.stringify({coins:100000,clearedLevels:74})});
 for(let j=0;j<5;j++){
  const i=(j+1)*15-1;g.run('startLevel('+i+')');assert.equal(g.run('completeLevel()'),false);clear(g,i);
  assert.equal(g.run('profile.bossCleared['+j+']'),true);assert.match(g.els.overlay.innerHTML,/defeated/);
  const c=plain(g.run('chapters['+j+']'));const key=c.rewardKind==='skin'?'owned':'ownedTrails',fn=c.rewardKind==='skin'?'equip':'equipTrail';
  assert.equal(g.run('profile.'+key+'.filter(x=>x==='+c.rewardId+').length'),1);
  const balance=g.run('profile.coins');assert.equal(g.run(fn+'('+c.rewardId+')'),true);assert.equal(g.run('profile.coins'),balance);
  g.run('startLevel('+i+')');clear(g,i);assert.equal(g.run('profile.'+key+'.filter(x=>x==='+c.rewardId+').length'),1);assert.equal(g.run('profile.coins'),balance);
 }
 const r=boot({}, {storage:g.storage});assert.equal(r.run('profile.bossCleared.every(Boolean)'),true);r.run('showPanel("profile")');assert.match(r.els.overlay.innerHTML,/CELESTIAL SOVEREIGN/);
});
test('stars require regular coins plus 400 unmultiplied skill points; replay preserves best',()=>{
 const g=boot();
 g.run('startLevel(0);for(let i=0;i<10;i++)bankCoin({x:.5,y:player.y})');clear(g,0);assert.equal(g.run('profile.levelStars[0]'),1);
 g.run('startLevel(0);for(let i=0;i<levels[0].coinGoal;i++)bankCoin({x:.5,y:player.y})');clear(g,0);assert.equal(g.run('profile.levelStars[0]'),2);
 g.run('startLevel(0);collectDrop({kind:"doubleCoins"});for(let i=0;i<levels[0].coinGoal;i++)bankCoin({x:.5,y:player.y});score=1000;levelRun.skillPoints=399');clear(g,0);assert.equal(g.run('profile.levelStars[0]'),2);
 g.run('startLevel(0);for(let i=0;i<levels[0].coinGoal;i++)bankCoin({x:.5,y:player.y});levelRun.skillPoints=400;score=400');clear(g,0);assert.equal(g.run('profile.levelStars[0]'),3);
 g.run('startLevel(0)');clear(g,0);assert.equal(g.run('profile.levelStars[0]'),3);
 assert.equal(boot({}, {storage:g.storage}).run('profile.levelStars[0]'),3);
});
test('gravity is chapter-only, bounded, and preserves the edge; pursuer stops tracking before impact',()=>{
 const g=boot();g.run('startGame();elapsed=2');assert.equal(g.run('campaignGravity()'),0);
 g.run('gameOver();profile.clearedLevels=74;startLevel(15);elapsed=2;player.targetXRatio=PLAY_LEFT;for(let i=0;i<120;i++)updatePlayerMovement(1/120)');assert.ok(g.run('Math.abs(player.xRatio-PLAY_LEFT)<.001'));assert.ok(g.run('campaignGravity()>25&&campaignGravity()<=82'));
 g.run('gameOver();startLevel(45);levelRun.next=levels[45].route.indexOf("triangle");spawnObstacle();player.xRatio=.9;let o=obstacles.find(o=>o.pursuer);const x=o.xRatio;advanceObstacle(o,350,.1)');assert.ok(g.run('o.xRatio>x'));g.run('o.y=player.y*o.lockAt;advanceObstacle(o,350,.01);const lock=o.xRatio;player.xRatio=.1;advanceObstacle(o,350,.3)');assert.equal(g.run('o.locked&&o.xRatio===lock'),true);
});
test('boss waits for prior waves, announces approach, spawns real attacks, and draws',()=>{
 const g=boot();g.run('profile.clearedLevels=14;startLevel(14);let l=levels[14];levelRun.next=l.bossStart;levelRun.cleared=l.bossStart-1');assert.equal(g.run('spawnObstacle()'),null);
 g.run('levelRun.cleared=l.bossStart');assert.equal(g.run('spawnObstacle()'),null);assert.equal(g.run('levelRun.bossIntro'),0);g.run('draw();elapsed=1.6');assert.notEqual(g.run('spawnObstacle()'),null);assert.ok(g.run('obstacles.length>0'));g.run('draw()');
});
