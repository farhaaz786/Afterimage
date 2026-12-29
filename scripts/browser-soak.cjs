// Browser-only stress test, no player data or actual ads/payments.
// NODE_PATH must provide playwright-core; CHROME_BIN points to test Chromium.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../www');
(async()=>{
 const fallback=process.env.CHROME_BIN?null:require('@sparticuz/chromium').default;
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||await fallback.executablePath(),args:fallback?.args});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url()),name=u.pathname==='/'?'index.html':u.pathname.slice(1);
   if(u.origin!=='http://localhost'||!/^[a-z0-9.-]+$/i.test(name)||!fs.existsSync(path.join(root,name)))return route.abort();
   return route.fulfill({path:path.join(root,name)});
  });
  await page.addInitScript(()=>{window.Capacitor={getPlatform:()=> 'ios',Plugins:{}}});
  await page.goto('http://localhost/');
  await page.locator('#bootSplash').waitFor({state:'hidden'});
  await page.locator('#startButton').click();
  await page.waitForFunction(()=>state==='playing');
  // Synthetic native scene event, not an actual phone call/audio route change.
  await page.waitForFunction(()=>audioReady&&musicSource!==null,{timeout:15000});
  const pause=await page.evaluate(()=>{
   window.dispatchEvent(new Event('novaSceneInactive'));
   const stopped=state==='paused'&&musicSource===null,scoreBefore=score,timeBefore=elapsed;
   update(.04);window.dispatchEvent(new Event('novaSceneActive'));
   const frozen=score===scoreBefore&&elapsed===timeBefore&&state==='paused';
   return {stopped,frozen};
  });
  assert.deepEqual(pause,{stopped:true,frozen:true});
  await page.locator('[data-go="resume"]').click();
  await page.waitForFunction(()=>state==='playing'&&musicSource!==null);
  assert.equal(await page.evaluate(()=>!!musicSource),true);
  const cdp=await context.newCDPSession(page);
  const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize;};
  const baseline=await heap();
  // Actual game update/draw on the browser's original bundled code. Advance
  // simulation time faster than wall time in bounded batches; normal collisions
  // and result/retry transitions are retained, no immunity or stock cheats.
  let simulated=0,runs=0,minRun=Infinity,maxRun=0;
  while(simulated<1800){
   const batch=await page.evaluate(()=>{
    let seconds=0,ended=0,minRun=Infinity,maxRun=0;
    for(let i=0;i<1500;i++){
     if(state==='over'||state==='celebrating'){
      const duration=elapsed;minRun=Math.min(minRun,duration);maxRun=Math.max(maxRun,duration);
      if(!startGame())throw Error('retry failed');ended++;
     }
     if(state!=='playing')throw Error('unexpected state '+state);
     // Vary horizontal target continuously without changing hazards/damage.
     player.targetXRatio=clampPlayerX(.5+.3*Math.sin(elapsed*1.7));
     update(.04);seconds+=.04;
     if(i%25===0)draw();
     if(!Number.isFinite(score)||!Number.isFinite(player.xRatio)||!Number.isFinite(elapsed))throw Error('non-finite game state');
    }
    return {seconds,ended,minRun:ended?minRun:null,maxRun,coins:profile.coins};
   });
   simulated+=batch.seconds;runs+=batch.ended;maxRun=Math.max(maxRun,batch.maxRun);
   if(batch.minRun!==null)minRun=Math.min(minRun,batch.minRun);
   assert.ok(Number.isSafeInteger(batch.coins)&&batch.coins>=0);
  }
  const finalHeap=await heap();
  // Real wall-clock rAF sample. Synthetic steering and retries only.
  const timing=await page.evaluate(()=>new Promise(resolve=>{
   const times=[],start=performance.now();let previous=start;
   function sample(now){
    times.push(now-previous);previous=now;
    if(state==='over')startGame();
    if(state==='playing')player.targetXRatio=clampPlayerX(.5+.3*Math.sin(elapsed*1.7));
    if(now-start>=15000){
     times.sort((a,b)=>a-b);resolve({wallSeconds:(now-start)/1000,frames:times.length,p50Ms:times[Math.floor(times.length*.50)],p95Ms:times[Math.floor(times.length*.95)]});
    }else requestAnimationFrame(sample);
   }
   requestAnimationFrame(sample);
  }));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({simulatedSeconds:Math.round(simulated),completedRuns:runs,minRun,maxRun,baselineHeapBytes:baseline,finalHeapBytes:finalHeap,timing,audioScenePauseResume:'passed',pageErrors:errors.length},null,2));
  await context.close();
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
