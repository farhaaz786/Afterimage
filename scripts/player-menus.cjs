// Run after npm run build with playwright-core available via NODE_PATH.
// Set CHROME_BIN to a Chromium executable or install @sparticuz/chromium externally.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'../www');
async function check(browser,width,height){
  const tab=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  tab.setDefaultTimeout(6500);
  const errors=[];
  tab.on('pageerror',e=>errors.push(e.message));
  await tab.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(url.origin!=='http://localhost'||!/^[a-z0-9.-]+$/i.test(file)||!fs.existsSync(path.join(root,file)))return route.abort();
    return route.fulfill({path:path.join(root,file)});
  });
  await tab.addInitScript(()=>{
    const products=['coins500','coins2500','premium','noads'].map((key,i)=>({id:'com.farhaaz.novastreak.localtest.'+key,price:['£0.99','£2.99','£4.99','£3.99'][i]}));
    const mock=window.coinShopTest={outcome:'cancelled',unfinished:[],buys:[],finishes:[]};
    window.Capacitor={getPlatform:()=> 'ios',Plugins:{AdMob:{},NovaLocalStore:{
      refresh:async()=>({products,entitlements:[],unfinished:mock.unfinished}),
      buy:async({productId})=>{mock.buys.push(productId);if(mock.outcome==='verified')mock.unfinished=[{id:'123',productId}];return {status:mock.outcome};},
      finish:async({id})=>{mock.finishes.push(id);}
    }}};
  });
  await tab.goto('http://localhost/');
  const find=s=>tab.locator(s);
  const go=key=>find('[data-go="'+key+'"]').first().click();
  async function fit(name){
    assert.ok(await tab.evaluate(()=>overlay.scrollWidth<=overlay.clientWidth+1),name+' overflows at '+width);
    if(process.env.NOVA_SHOTS){await tab.waitForTimeout(280);await tab.screenshot({path:path.join(process.env.NOVA_SHOTS,width+'-'+name+'.png')});}
  }
  await find('.sky').waitFor();await find('#bootSplash').waitFor({state:'hidden'});await fit('home');
  const preferredLayout=await tab.evaluate(()=>{
    const play=document.querySelector('#startButton').getBoundingClientRect();
    const campaign=document.querySelector('[data-go="levels"]').getBoundingClientRect();
    const hero=document.querySelector('.sky').getBoundingClientRect();
    const brand=document.querySelector('.homeBrand').getBoundingClientRect();
    return {stacked:campaign.top>=play.bottom,fullWidth:Math.abs(campaign.width-play.width)<2,
      centered:Math.abs(hero.x+hero.width/2-brand.x-brand.width/2)<3,
      nav:document.querySelectorAll('.nova-home-nav button').length,
      columns:getComputedStyle(document.querySelector('.nova-home-nav')).gridTemplateColumns.split(' ').length};
  });
  assert.deepEqual(preferredLayout,{stacked:true,fullWidth:true,centered:true,nav:6,columns:3});
  // The home coin shortcut opens an illustrated, modal, coin-only catalog.
  const startingCoins=await tab.evaluate(()=>profile.coins);
  await find('#nova-coin-trigger').click();
  await find('#nova-coin-shop .coin-buy').first().waitFor({state:'visible'});
  assert.equal(await find('#nova-coin-shop .coin-buy').count(),2);
  assert.deepEqual(await find('#nova-coin-shop .coin-buy').allTextContents(),['£0.99','£2.99']);
  assert.equal(await find('#nova-coin-shop canvas').count(),2);
  assert.ok(await tab.evaluate(()=>{const d=document.querySelector('#nova-coin-shop');const r=d.getBoundingClientRect();return d.open&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&d.scrollWidth<=d.clientWidth+1}));
  await fit('coin-shop');
  await find('#nova-coin-shop .coin-buy').first().click();
  await find('#nova-coin-shop [role=status]').filter({hasText:'Purchase cancelled.'}).waitFor();
  assert.equal(await tab.evaluate(()=>profile.coins),startingCoins);
  await tab.evaluate(()=>coinShopTest.outcome='pending');
  await find('#nova-coin-shop .coin-buy').first().click();
  await find('#nova-coin-shop [role=status]').filter({hasText:'Purchase pending.'}).waitFor();
  assert.equal(await tab.evaluate(()=>profile.coins),startingCoins);
  await tab.evaluate(()=>coinShopTest.outcome='verified');
  await find('#nova-coin-shop .coin-buy').first().click();
  await find('#nova-coin-shop [role=status]').filter({hasText:'Test purchase complete.'}).waitFor();
  assert.equal(await tab.evaluate(()=>profile.coins),startingCoins+500);
  assert.equal(await find('#walletAmount').textContent(),(startingCoins+500).toLocaleString('en-GB'));
  await find('#nova-coin-shop .coin-close').click();
  await find('#nova-coin-shop').waitFor({state:'detached'});
  await find('#nova-coin-trigger').click(); // mocked native unfinished transaction repeats
  await find('#nova-coin-shop .coin-buy').first().waitFor({state:'visible'});
  await tab.waitForFunction(()=>!document.querySelector('#nova-coin-shop').hasAttribute('aria-busy'));
  assert.equal(await tab.evaluate(()=>profile.coins),startingCoins+500);
  assert.deepEqual(await tab.evaluate(()=>coinShopTest.finishes),['123','123']);
  await tab.keyboard.press('Escape');
  await find('#nova-coin-shop').waitFor({state:'detached'});
  assert.equal(await tab.evaluate(()=>state),'menu');
  assert.equal(await find('#nova-coin-trigger').getAttribute('aria-expanded'),'false');
  // Exercise the actual lifecycle listeners with the running game; the native
  // UIKit event itself must still be verified on an iPhone.
  await find('#startButton').click();
  const frozen=await tab.evaluate(()=>{
    magnet=8;
    window.dispatchEvent(new Event('novaSceneInactive'));
    return {state,elapsed,score,magnet};
  });
  assert.equal(frozen.state,'paused');assert.equal(frozen.magnet,8);
  // Pause controls must sit in the middle of the usable screen at every size.
  await find('.nova-pause').waitFor();
  await tab.waitForTimeout(250);
  const pauseLayout=await tab.evaluate(()=>{
    const panel=document.querySelector('.nova-pause').getBoundingClientRect();
    const resume=document.querySelector('[data-go=resume]').getBoundingClientRect();
    const settings=document.querySelector('[data-go=settings]').getBoundingClientRect();
    const exit=document.querySelector('[data-go=end-run]').getBoundingClientRect();
    return {centered:Math.abs(panel.top+panel.height/2-innerHeight/2)<30,reachable:resume.top+resume.height/2>innerHeight*.40&&resume.top+resume.height/2<innerHeight*.76,
      fits:panel.top>=0&&panel.bottom<=innerHeight&&panel.left>=0&&panel.right<=innerWidth,
      secondaryRow:Math.abs(settings.top-exit.top)<2&&settings.right<=exit.left&&settings.top>=resume.bottom,
      touchTargets:[resume,settings,exit].every(r=>r.height>=44&&r.width>=44)};
  });
  assert.deepEqual(pauseLayout,{centered:true,reachable:true,fits:true,secondaryRow:true,touchTargets:true});
  if(process.env.NOVA_PAUSE_SHOTS)await tab.screenshot({path:path.join(process.env.NOVA_PAUSE_SHOTS,width+'-pause.png'),timeout:15000});

  await tab.waitForTimeout(350);
  assert.deepEqual(await tab.evaluate(()=>({state,elapsed,score,magnet})),frozen);
  assert.equal(await tab.evaluate(()=>resumeGame()),false);
  await tab.evaluate(()=>window.dispatchEvent(new Event('novaSceneActive')));
  assert.equal(await tab.evaluate(()=>state),'paused');
  await find('.nova-pause [data-go=settings]').click();
  await find('[data-go=pause-back]').click();
  await find('.nova-pause').waitFor();
  await find('[data-go="resume"]').click();
  assert.equal(await tab.evaluate(()=>state),'playing');
  await tab.evaluate(()=>{window.dispatchEvent(new Event('blur'));});
  assert.equal(await tab.evaluate(()=>state),'paused');
  await tab.evaluate(()=>{showHome();startLevel(0);window.dispatchEvent(new Event('novaSceneInactive'));});
  assert.equal(await tab.evaluate(()=>state),'paused');
  await tab.evaluate(()=>{window.dispatchEvent(new Event('novaSceneActive'));showHome();});
  // Confirm the installed iOS wrapper really invokes the wave-based weights.
  await find('#startButton').click();
  const pacing=await tab.evaluate(()=>{
    pauseGame();
    spawnedWaves=0;elapsed=0;const early=Array.from({length:30},()=>chooseHazardPattern());
    elapsed=120;const stillEarly=Array.from({length:30},()=>chooseHazardPattern());
    spawnedWaves=60;elapsed=0;const late=patternWeights();
    showHome();
    startLevel(0);pauseGame();
    elapsed=0;const campaignEarly=patternWeights();
    elapsed=120;const campaignLate=patternWeights();
    showHome();
    return {early,stillEarly,late,campaignEarly,campaignLate};
  });
  assert.ok(pacing.early.every(p=>p==='triangle'));
  assert.ok(pacing.stillEarly.every(p=>p==='triangle'));
  assert.ok(pacing.late.every(w=>w>0));
  assert.deepEqual(pacing.campaignEarly,pacing.campaignLate);
  await go('tasks');
  const reward=await tab.evaluate(()=>{
    const goal=dailyDefinitions(profile.daily.day)[0];
    profile.daily.progress[0]=goal.goal;
    showPanel('tasks');
    return {initial:profile.coins,amount:goal.reward};
  });
  await fit('tasks');
  await find('.claimable button').first().click();
  await find('.challengeTask.collected').waitFor();
  assert.equal(await tab.evaluate(()=>profile.coins),reward.initial+reward.amount);
  assert.equal(await tab.evaluate(()=>claimDaily(0,profile.daily.day)),false);
  await find('.missions button').last().click();
  assert.equal(await find('.challengeTask[data-set=daily]:visible').count(),0);
  assert.ok(await find('.challengeTask[data-set=normal]:visible').count());
  await go('back');await go('guide');
  for(let n=1;n<=5;n++){
    assert.equal(await find('.lesson small').textContent(),n+' / 5');
    await fit('tip'+n);await find('.steps button').last().click();
  }
  await go('shop');await fit('locker');
  await find('.picker select').selectOption({label:'Owned'});
  assert.equal(await tab.evaluate(()=>skinFilter),'Owned');
  await go('trails');await fit('trails');
  await go('powers');await fit('powers');
  assert.equal(await find('.nova-power-grid button').count(),5);
  await find('.nova-power-switch button').last().click();await fit('upgrades');
  assert.equal(await find('.nova-power-grid button[data-go^="upgrade-"]').count(),5);
  await find('#nova-shop-tab').click();
  await find('.nova-product.noads').waitFor();await fit('store');
  assert.equal(await find('.nova-product.noads button').textContent(),'£3.99');
  assert.doesNotMatch(await find('#nova-store').innerText(),/interstitial|forced advert/i);
  await go('back');
  for(const key of ['rewards','profile','settings','levels']){
    await go(key);await fit(key);await go('back');
  }
  assert.deepEqual(errors,[]);await tab.close();console.log(width,height,'player menus passed');
}
(async()=>{
  const chrome=process.env.CHROME_BIN?null:require('@sparticuz/chromium').default;
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||await chrome.executablePath(),args:chrome?.args});
  try{for(const size of [[320,640],[390,844],[430,932]])await check(browser,...size)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
