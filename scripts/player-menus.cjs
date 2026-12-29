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
    const products=['coins500','coins2500','premium','noads'].map(key=>({id:'com.farhaaz.novastreak.localtest.'+key,price:'£3.99'}));
    window.Capacitor={getPlatform:()=> 'ios',Plugins:{AdMob:{},NovaLocalStore:{refresh:async()=>({products,entitlements:[],unfinished:[]})}}};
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
