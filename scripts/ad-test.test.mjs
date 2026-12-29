import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, buildWeb, isolateTestProfile } from './build-web.mjs';
import harness from '../ios-test-assets/rewarded-ad-test.js';
const { createTestAds, demoUnit } = harness;
const root = fileURLToPath(new URL('../', import.meta.url));
function mock(consent = { status: "NOT_REQUIRED", canRequestAds: true }, reward = { amount: 1 }) {
  const calls = [], listeners = new Map();
  const plugin = {
    requestConsentInfo: async () => { calls.push('consent'); return consent },
    initialize: async opts => { calls.push(['init', opts]); },
    prepareRewardVideoAd: async opts => { calls.push(['prepare', opts]); return {adUnitId:opts.adId}; },
    addListener: async (name,fn) => { listeners.set(name,fn); return {remove:async()=>listeners.delete(name)}; },
    showRewardVideoAd: async () => { calls.push('show'); queueMicrotask(()=>listeners.get('onRewardedVideoAdDismissed')?.()); return reward }
  };
  return { calls, plugin, listeners };
}
test('no initialization or ad request without consent', async () => {
  const { calls, plugin } = mock({ canRequestAds: false });
  assert.equal(await createTestAds(plugin).run(), 'consent-blocked');
  assert.deepEqual(calls, ['consent']);
});
test('demo unit only, non-personalised, reward from completed callback', async () => {
  const { calls, plugin } = mock();
  const controller = createTestAds(plugin);
  assert.equal(await controller.run(), 'earned');
  assert.deepEqual(calls[2], ['prepare', { adId: demoUnit, isTesting: true, npa: true }]);
  assert.equal(await controller.run(), 'earned');
  assert.equal(calls.filter(x => Array.isArray(x) && x[0] === 'init').length, 1);
});
test('cancelled and duplicate taps do not earn rewards', async () => {
  const { plugin } = mock();
  plugin.showRewardVideoAd = async () => { throw { code: 'REWARDED_AD_CANCELLED' }; };
  const controller = createTestAds(plugin);
  const first = controller.run();
  assert.equal(await controller.run(), 'busy');
  assert.equal(await first, 'cancelled');
  assert.equal(controller.busy, false);
});
test('test harness is only injected into explicit test build, not source game', () => {
  const temp = mkdtempSync(join(tmpdir(), 'nova-ad-test-'));
  try {
    for (const asset of assets) writeFileSync(join(temp, asset), readFileSync(join(root, asset)));
    mkdirSync(join(temp, 'ios-test-assets'));
    writeFileSync(join(temp, 'ios-test-assets/rewarded-ad-test.js'), readFileSync(join(root, 'ios-test-assets/rewarded-ad-test.js')));
    assert.equal(buildWeb(temp, { adTest: true }), assets.length + 1);
    assert.ok(readdirSync(join(temp, 'www')).includes('rewarded-ad-test.js'));
    assert.equal(readFileSync(join(temp, 'www/index.html'), 'utf8').replace('<script src="rewarded-ad-test.js"></script>\n', ''), isolateTestProfile(readFileSync(join(temp, 'index.html'), 'utf8')).replace('<script src="compact-ui.js"></script>\n',''));
    buildWeb(temp);
    assert.ok(!readdirSync(join(temp, 'www')).includes('rewarded-ad-test.js'));
  } finally { rmSync(temp, { recursive: true, force: true }); }
});

test('each run reward can be granted only once, even with duplicate requests', async () => {
  const ledger = harness.createRunLedger({ run: async () => 'earned' });
  const run = ledger.current; let grants = 0;
  const apply = () => { grants++; return true; };
  const first = ledger.claim(run, 'double', () => true, apply);
  assert.equal(await ledger.claim(run, 'double', () => true, apply), 'busy');
  assert.equal(await first, 'granted');
  assert.equal(await ledger.claim(run, 'double', () => true, apply), 'already');
  assert.equal(grants, 1);
  assert.equal(await ledger.claim(run, 'revive', () => true, apply), 'granted');
  ledger.reset();
  assert.equal(await ledger.claim(run, 'double', () => true, apply), 'stale');
});
test('cancelled adverts never mutate wallet; failed save can retry without another ad', async () => {
  let ads = 0, grants = 0;
  const ledger = harness.createRunLedger({ run: async () => ++ads === 1 ? 'cancelled' : 'earned' });
  const run = ledger.current;
  assert.equal(await ledger.claim(run, 'double', () => true, () => { grants++; return true; }), 'cancelled');
  assert.equal(grants, 0);
  assert.equal(await ledger.claim(run, 'double', () => true, () => false), 'save-failed');
  assert.equal(await ledger.claim(run, 'double', () => true, () => { grants++; return true; }), 'granted');
  assert.equal(ads, 2); assert.equal(grants, 1);
});
test('late callback after new run cannot grant old reward', async () => {
  let resolve;
  const ledger = harness.createRunLedger({ run: () => new Promise(r => { resolve = r; }) });
  const old = ledger.current; let grants = 0;
  const pending = ledger.claim(old, 'revive', () => true, () => { grants++; return true; });
  ledger.reset(); resolve('earned');
  assert.equal(await pending, 'stale'); assert.equal(grants, 0);
});
test('demo wallet, settings, scores and lock namespace are separate; CSP is valid', async () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const output = isolateTestProfile(html);
  for (const key of ['nova.adtest.settings.v1','nova.adtest.best.v1','nova.adtest.progress.v1','nova-streak:adtest:progress:v1']) assert.ok(output.includes('"'+key+'"'));
  for (const key of ['afterimage.settings.v1','afterimageWeaveBest','afterimage.progress.v1','nova-streak:progress:v1']) assert.ok(!output.includes('"'+key+'"'));
  const { createHash } = await import('node:crypto');
  const inline = [...output.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)][0][1];
  assert.ok(output.includes("'sha256-"+createHash('sha256').update(inline).digest('base64')+"'"));
});

test('one queued trial applies only to next Endless run, not campaign, and never stacks', () => {
  const t = harness.createTrialQueue(), magnet = {kind:'magnet'};
  assert.equal(t.queue(magnet),true); assert.equal(t.queue({kind:'skin',index:1}),false);
  assert.equal(t.consume(false),null); assert.equal(t.pending,magnet);
  assert.equal(t.consume(true),magnet); assert.equal(t.consume(true),null);
  assert.equal(t.queue({kind:'trail',index:3}),true); t.clear(); assert.equal(t.pending,null);
});
test('interstitial disabled by default, minimum 15s, three eligible results, 120s cap and no-ads purchase', () => {
  let now=0; const p=harness.createInterstitialPolicy(()=>now);
  for(let i=0;i<3;i++)p.record(20,false);
  assert.equal(p.take(20,false,false),false);
  p.enable(true);
  p.record(14,false); p.record(60,true); p.record(15,false); p.record(20,false);
  assert.equal(p.take(20,false,false),false);
  p.record(20,false);
  assert.equal(p.take(10,false,false),false); assert.equal(p.take(20,true,false),false); assert.equal(p.take(20,false,true),false);
  assert.equal(p.take(20,false,false),true);
  for(let i=0;i<3;i++)p.record(20,false);
  now=119999; assert.equal(p.take(20,false,false),false);
  now=120000; assert.equal(p.take(20,false,false),true);
});
test('interstitial waits for dismissal, uses only demo unit and unregisters listeners', async () => {
  const {calls,plugin}=mock();
  const listeners=new Map();
  plugin.prepareInterstitial=async opts=>{
    calls.push(['interstitial',opts]);
    // Model the pinned native plugin's isTesting=true ID override.
    return {adUnitId:opts.isTesting?'ca-app-pub-3940256099942544/1033173712':opts.adId};
  };
  plugin.addListener=async (event,callback)=>{listeners.set(event,callback);return {remove:async()=>listeners.delete(event)}};
  plugin.showInterstitial=async opts=>calls.push(['showInterstitial',opts]);
  const c=createTestAds(plugin);
  const pending=c.run('interstitial');
  await new Promise(r=>setImmediate(r));
  assert.equal(c.busy,true); assert.equal(await c.run(),'busy');
  listeners.get('interstitialAdDismissed')();
  assert.equal(await pending,'dismissed'); assert.equal(c.busy,false); assert.equal(listeners.size,0);
  assert.deepEqual(calls[2],['interstitial',{adId:harness.interstitialUnit,isTesting:false,npa:true}]);
  assert.deepEqual(calls[3],['showInterstitial',{adId:harness.interstitialUnit}]);
});
test('interstitial refuses to show a mismatched prepared unit', async () => {
  const {plugin}=mock();
  let shown=false;
  plugin.prepareInterstitial=async()=>({adUnitId:'unexpected-demo-unit'});
  plugin.showInterstitial=async()=>{shown=true};
  const c=createTestAds(plugin);
  assert.equal(await c.run('interstitial'),'unavailable');
  assert.equal(shown,false);
  assert.equal(c.busy,false);
});
test('verified test transaction IDs and coin credits committed together; replay and failures safe', () => {
  const wallet={coins:100};
  const tx={id:'12345678901234',productId:harness.productPrefix+'coins500'};
  let writes=0;
  assert.equal(harness.creditTestPurchase(wallet,tx,()=>false),'save-failed');
  assert.equal(wallet.coins,100);
  const commit=fn=>{fn();writes++;return true};
  assert.equal(harness.creditTestPurchase(wallet,tx,commit),'credited');
  assert.equal(wallet.coins,600); assert.deepEqual(wallet.testPurchaseIDs,[tx.id]);
  const reloaded=JSON.parse(JSON.stringify(wallet));
  assert.equal(harness.creditTestPurchase(reloaded,tx,commit),'already');
  assert.equal(harness.creditTestPurchase(wallet,{id:'new',productId:tx.productId},commit),'invalid');
  assert.equal(harness.creditTestPurchase(wallet,{id:'42',productId:'not-allowed'},commit),'invalid');
  assert.equal(writes,1);
});
test('local test products are explicitly scoped and no production IDs in scheme', () => {
  const cfg=JSON.parse(readFileSync(join(root,'ios/App/NovaTest.storekit'),'utf8'));
  assert.equal(cfg.products.length,4);
  assert.equal(cfg.products.filter(p=>p.type==='Consumable').length,2);
  assert.equal(cfg.products.filter(p=>p.type==='NonConsumable').length,2);
  assert.ok(cfg.products.every(p=>p.productID.startsWith(harness.productPrefix)));
  const swift=readFileSync(join(root,'ios/App/App/SceneDelegate.swift'),'utf8');
  assert.ok(swift.includes('transaction.environment == .xcode') && swift.includes('#if !DEBUG'));
  assert.ok(cfg.products.every(p=>swift.includes(p.productID)));
  const scheme=readFileSync(join(root,'ios/App/App.xcodeproj/xcshareddata/xcschemes/Nova-Local-Test.xcscheme'),'utf8');
  assert.ok(scheme.includes('NOVA_LOCAL_STOREKIT') && scheme.includes('NovaTest.storekit'));
});

test('Shops catalog keeps stable bundle order and uses only native localized prices', () => {
  const p=harness.productPrefix;
  const offers=harness.shopOffers([
    {id:p+'premium',price:'£4.99'}, {id:p+'noads',price:'£3.99'},
    {id:p+'coins2500',price:'€2.99'}, {id:p+'coins500',price:'£0.99'},
    {id:'unapproved.product',price:'£999'}, {id:p+'coins500',price:'£9.99'}
  ]);
  assert.deepEqual(offers.map(x=>x.id),['coins500','coins2500','premium','noads'].map(x=>p+x));
  assert.deepEqual(offers.map(x=>x.price),['£0.99','€2.99','£4.99','£3.99']);
  assert.equal(offers[0].amount,500);assert.equal(offers[1].amount,2500);
  assert.deepEqual(harness.shopOffers([{id:p+'coins500',price:''}]),[]);
  assert.deepEqual(harness.shopOffers(null),[]);
});

test('each world map has 15 unique serpentine stage positions in ascending play order', () => {
  const positions=Array.from({length:15},(_,i)=>harness.levelMapPosition(i));
  assert.equal(new Set(positions.map(p=>p.row+':'+p.col)).size,15);
  assert.deepEqual(positions[0],{row:1,col:1,link:'right'});
  assert.deepEqual(positions[2],{row:1,col:3,link:'down'});
  assert.deepEqual(positions[3],{row:2,col:3,link:'left'});
  assert.deepEqual(positions[14],{row:5,col:3,link:'none'});
  assert.equal(harness.levelMapPosition(15),null);
  for(let i=0;i<14;i++){
    const a=positions[i],b=positions[i+1];
    assert.equal(Math.abs(a.row-b.row)+Math.abs(a.col-b.col),1);
  }
});

test('rewarded advert waits for actual native dismissal even after earn callback', async () => {
  const {plugin,listeners}=mock();
  plugin.showRewardVideoAd=async opts=>{assert.equal(opts.adId,demoUnit);return {amount:1}};
  const c=createTestAds(plugin);
  let completed=false;
  const pending=c.run().then(x=>{completed=true;return x});
  await new Promise(r=>setImmediate(r));
  assert.equal(completed,false);assert.equal(c.busy,true);
  assert.equal(await c.run(),'busy');
  const dismiss=listeners.get('onRewardedVideoAdDismissed');dismiss();dismiss();
  assert.equal(await pending,'earned');assert.equal(listeners.size,0);
});
test('rewarded advert rejects wrong unit, nonfinite reward and presentation failure', async () => {
  const wrong=mock();wrong.plugin.prepareRewardVideoAd=async()=>({adUnitId:'wrong'});
  assert.equal(await createTestAds(wrong.plugin).run(),'unavailable');
  assert.ok(!wrong.calls.includes('show'));
  const invalid=mock({status:"OBTAINED",canRequestAds:true},{amount:Infinity});
  assert.equal(await createTestAds(invalid.plugin).run(),'invalid-reward');
  const failed=mock();failed.plugin.showRewardVideoAd=async()=>{failed.listeners.get('onRewardedVideoAdFailedToShow')();return {amount:1}};
  assert.equal(await createTestAds(failed.plugin).run(),'invalid-reward');
});
test('native test receipt update is a refresh hint; never finishes or grants from notification',()=>{
  const swift=readFileSync(join(root,'ios/App/App/SceneDelegate.swift'),'utf8');
  const js=readFileSync(join(root,'ios-test-assets/rewarded-ad-test.js'),'utf8');
  assert.match(swift,/for await result in StoreKit.Transaction.updates/);
  assert.match(swift,/transaction.environment == .xcode/);
  assert.match(swift,/notifyListeners\("localStoreChanged", data: \[:\], retainUntilConsumed: true\)/);
  const listener=js.slice(js.indexOf("subscribeStoreUpdates(store, () =>"),js.indexOf('// Refresh entitlements on return'));
  assert.match(listener,/refreshPendingStore\(\)/);
  assert.doesNotMatch(listener,/creditTestPurchase|store.finish|profile.coins/);
  assert.match(js,/if \(!storeRefreshPending \|\| document.hidden \|\| state !== 'menu' \|\| storeBusy \|\| controller.busy\) return/);
});

test('native StoreKit listener registration accepts synchronous Capacitor handles and cannot abort UI',async()=>{
 let count=0;
 const callback=()=>count++;
 const handle={remove:async()=>{}};
 assert.doesNotThrow(()=>harness.subscribeStoreUpdates({addListener:(name,fn)=>{assert.equal(name,'localStoreChanged');fn();return handle}},callback));
 assert.equal(count,1);
 assert.doesNotThrow(()=>harness.subscribeStoreUpdates({addListener:()=>{throw Error('unavailable')}},callback));
 assert.doesNotThrow(()=>harness.subscribeStoreUpdates({addListener:()=>Promise.reject(Error('unavailable'))},callback));
 assert.doesNotThrow(()=>harness.subscribeStoreUpdates(undefined,callback));
 await new Promise(resolve=>setImmediate(resolve));
});


test('unresolved or contradictory consent never initializes or requests an ad', async () => {
  for (const status of ['REQUIRED', 'UNKNOWN', undefined, 'unexpected']) {
    for (const kind of ['rewarded', 'interstitial']) {
      const {calls, plugin} = mock({status, canRequestAds:true, isConsentFormAvailable:false});
      assert.equal(await createTestAds(plugin).run(kind),'consent-blocked');
      assert.deepEqual(calls,['consent']);
    }
  }
});
test('required consent must resolve before requesting a demo ad', async () => {
  for (const status of ['REQUIRED', 'UNKNOWN', 'OBTAINED', 'NOT_REQUIRED']) {
    const {calls, plugin}=mock({status:'REQUIRED',canRequestAds:true,isConsentFormAvailable:true});
    plugin.showConsentForm=async()=>{calls.push('form');return {status,canRequestAds:true}};
    const result=await createTestAds(plugin).run();
    assert.equal(result, ['OBTAINED','NOT_REQUIRED'].includes(status)?'earned':'consent-blocked');
    assert.deepEqual(calls.slice(0,2),['consent','form']);
    if(result==='consent-blocked') assert.equal(calls.length,2);
  }
});
test('consent refresh errors or denied permission cannot use a previously initialized SDK',async()=>{
  const {calls,plugin}=mock();
  const controller=createTestAds(plugin);
  assert.equal(await controller.run(),'earned');
  calls.length=0;
  plugin.requestConsentInfo=async()=>{calls.push('consent');throw Error('offline')};
  assert.equal(await controller.run(),'unavailable');
  assert.deepEqual(calls,['consent']);
  plugin.requestConsentInfo=async()=>{calls.push('consent');return {status:'OBTAINED',canRequestAds:false}};
  assert.equal(await controller.run(),'consent-blocked');
  assert.deepEqual(calls,['consent','consent']);
  assert.equal(controller.busy,false);
});
test('privacy options remain accessible while ads are blocked and do not initialize the SDK',async()=>{
  const {calls,plugin}=mock({status:'OBTAINED',canRequestAds:false});
  plugin.showPrivacyOptionsForm=async()=>{calls.push('privacy')};
  const controller=createTestAds(plugin);
  assert.equal(await controller.run('privacy'),'privacy-updated');
  assert.deepEqual(calls,['consent','privacy']);
  assert.equal(await controller.run(),'consent-blocked');
  assert.deepEqual(calls,['consent','privacy','consent']);
});
