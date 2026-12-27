const test=require('node:test'),assert=require('node:assert/strict'),{boot}=require('./helpers/game-fixture.cjs');
test('projectile lock is an eligible hard Endless wave from the start and not during recovery',()=>{
 const g=boot();g.setup();assert.equal(g.run('PATTERNS.length'),22);
 assert.ok(g.run('HARD_PATTERNS.has("projectileLock")&&patternWeights()[PATTERNS.indexOf("projectileLock")]>0'));
 const early=g.run('patternWeights()[PATTERNS.indexOf("projectileLock")]');
 g.run('spawnedWaves=150');assert.ok(g.run('patternWeights()[PATTERNS.indexOf("projectileLock")]')>early);
 g.run('recoveryWaves=1');assert.equal(g.run('patternWeights()[PATTERNS.indexOf("projectileLock")]'),0);
 g.run('recoveryWaves=0;chooseHazardPattern=()=>"projectileLock";obstacles=[{type:"wall",gapPosition:.5,height:24,y:-25,passed:false}]');
 assert.equal(g.run('spawnObstacle()'),null);assert.equal(g.run('pendingEndlessPattern'),'projectileLock');
 g.run('obstacles=[];spawnObstacle()');assert.ok(g.run('obstacles.length===1&&obstacles[0].endlessPursuer&&obstacles[0].pursuer'));
});
test('tracks before locking, never homes after locking, preserves an escape at maximum speed on four screens',()=>{
 for(const [w,h] of [[320,568],[375,667],[390,844],[430,932]]){
  const g=boot();g.win.innerWidth=w;g.win.innerHeight=h;g.fire('window','resize');g.setup(.3);
  g.run('spawnedWaves=250;spawnPattern("projectileLock");let o=obstacles[0];player.xRatio=.7;advanceObstacle(o,MAX_FALL_SPEED,.15)');
  assert.ok(g.run('o.xRatio>.3&&!o.locked'));
  g.run('while(!o.locked)advanceObstacle(o,MAX_FALL_SPEED,1/120);let lockX=o.xRatio,lockY=o.y');
  assert.ok(g.run('(player.y-lockY-o.size*HAZARD_RADIUS.triangle-player.radius)/MAX_FALL_SPEED>=.37'));
  g.run('player.xRatio=.1;advanceObstacle(o,MAX_FALL_SPEED,.1);o.y=player.y');
  assert.ok(g.run('o.xRatio===lockX&&hitsObstacle(o,lockX*W,player.y,player.radius)'));
  assert.ok(g.run('!hitsObstacle(o,(lockX>.5?PLAY_LEFT:PLAY_RIGHT)*W,player.y,player.radius)'));
 }
});
test('projectile lock has a distinct lime body; gravity chapter uses blue while others and collectibles retain their colours',()=>{
 const g=boot();g.setup();g.run('spawnPattern("projectileLock");spawnPattern("triangle");drawObstacle(obstacles[0]);drawObstacle(obstacles[1])');
 assert.ok(g.paths.some(([op,c])=>op==='fill'&&c==='#b9ff45'));
 assert.ok(g.paths.some(([op,c])=>op==='fill'&&c==='#ff3656'));
 assert.equal(g.run('Object.values(SPECIAL_VISUALS).some(v=>v.color===PROJECTILE_VISUAL.body)'),false);
 g.run('profile.clearedLevels=74;state="menu";startLevel(45);elapsed=1.2;drawChapterFX()');
 assert.equal(g.run('hazardPalette().main'),'#568dff');
 assert.ok(g.run('(()=>{let colors=[];const original=ctx.createLinearGradient;ctx.createLinearGradient=()=>({addColorStop:(_,color)=>colors.push(color)});try{drawChapterFX();return colors.includes("#568dff60")}finally{ctx.createLinearGradient=original}})()'));
 g.run('obstacles=[];spawnPattern("triangle");drawObstacle(obstacles[0]);drawSpark({xRatio:.5,y:player.y,pulse:0});');
 assert.ok(g.paths.some(([op,c])=>op==="fill"&&c==="#568dff"));
 g.run('state="menu";startLevel(30)');assert.equal(g.run('hazardPalette().main'),'#ff3656');
});
test('collision, shield, close call and restart use existing systems',()=>{
 const g=boot();g.setup();g.run('spawnPattern("projectileLock");obstacles[0].locked=true;obstacles[0].y=player.y;update(.01)');
 assert.equal(g.run('state'),'over');
 g.setup();g.run('collectDrop({kind:"shield"});spawnPattern("projectileLock");obstacles[0].locked=true;obstacles[0].y=player.y;update(.01)');assert.equal(g.run('state'),'playing');
 g.setup();g.run('spawnPattern("projectileLock");let o=obstacles[0];o.locked=true;o.xRatio=player.xRatio-44/W;o.y=player.y-1;for(let i=0;i<20;i++)update(1/60)');
 assert.equal(g.run('state'),'playing');assert.ok(g.run('profile.stats.nearMisses>0'));
 g.run('resetGame()');assert.equal(g.run('obstacles.length'),0);
});
