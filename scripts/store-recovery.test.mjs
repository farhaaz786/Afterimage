// Execute the actual JS adapter against a controlled native StoreKit bridge.
// These are deterministic integration simulations, not StoreKit/device tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import harness from '../ios-test-assets/rewarded-ad-test.js';

const js=readFileSync(new URL('../ios-test-assets/rewarded-ad-test.js',import.meta.url),'utf8');
const cut=(a,b)=>{const start=js.indexOf(a),end=js.indexOf(b,start);assert.ok(start>=0&&end>start);return js.slice(start,end)};
const adapter=[
  cut('  async function deliver(', '  // Native-only purchase presentation.'),
  cut('  function buyTestOffer(', '  function renderCoinShop('),
  cut('  async function runStore(', '  function showStorePanel('),
  cut('  function refreshPendingStore(', '  // Refresh entitlements on return to the app')
].join('\n');
const prefix=harness.productPrefix;
const coin500=prefix+'coins500',coin2500=prefix+'coins2500',noads=prefix+'noads',premium=prefix+'premium';
const tx=(id,productId=coin500)=>({id,productId});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(saved={coins:100,testPurchaseIDs:[]}){
  const bridgeState={products:[{id:coin500,price:'£0.99'},{id:coin2500,price:'£2.99'}],entitlements:[],unfinished:[],
    buyResult:{status:'cancelled'},buyError:false,refreshError:false,finishError:false,failSave:false,ready:true};
  const calls=[],listeners=new Map();
  const snapshot=()=>structuredClone({products:bridgeState.products,entitlements:bridgeState.entitlements,unfinished:bridgeState.unfinished});
  const store={
    buy:async({productId})=>{calls.push(['buy',productId]);if(bridgeState.buyError)throw Error('Simulator interruption');return bridgeState.buyResult;},
    refresh:async()=>{calls.push(['refresh']);if(bridgeState.refreshError)throw Error('Unavailable');return snapshot();},
    restore:async()=>{calls.push(['restore']);return snapshot();},
    finish:async({id})=>{calls.push(['finish',id]);if(bridgeState.finishError)throw Error('Interrupted finish');bridgeState.unfinished=bridgeState.unfinished.filter(t=>t.id!==id);},
    addListener:(event,fn)=>{listeners.set(event,fn);return {remove:()=>listeners.delete(event)};}
  };
  const buttons=[{disabled:false,isConnected:true},{disabled:true,isConnected:true}];
  const policy=harness.createInterstitialPolicy(()=>1000000);
  const context=vm.createContext({
    store,controller:{busy:false},policy,profile:structuredClone(saved),state:'menu',document:{hidden:false},
    storeBusy:false,storeSnapshot:null,storeNotice:'',storeRefreshPending:false,removedAds:false,premiumOwned:false,premiumEquipped:false,
    productPrefix:prefix,coinProducts:{[coin500]:500,[coin2500]:2500},permanentProducts:new Set([noads,premium]),
    creditTestPurchase:harness.creditTestPurchase,subscribeStoreUpdates:harness.subscribeStoreUpdates,
    ensureProfileReady:()=>bridgeState.ready,
    commitProfileTransaction:fn=>{if(bridgeState.failSave)return false;fn();calls.push(['commit']);return true;},
    overlay:{querySelectorAll:()=>buttons,querySelector:()=>null}
  });
  vm.runInContext(adapter,context);
  return {c:context,b:bridgeState,calls,buttons,policy,emit:()=>listeners.get('localStoreChanged')(),
    buy:(id=coin500)=>context.buyTestOffer({id}),refresh:()=>context.runStore(()=>context.refreshStore()),
    restore:()=>context.runStore(()=>context.refreshStore(true))};
}
test('interrupted purchase recovery: error grants nothing; verified update delivers exactly once',async()=>{
 const a=fixture();a.b.buyError=true;await a.buy();
 assert.equal(a.c.profile.coins,100);assert.equal(a.c.storeBusy,false);assert.equal(a.buttons[0].disabled,false);assert.equal(a.buttons[1].disabled,true);
 a.b.buyError=false;a.b.unfinished=[tx('101')];a.emit();await settle();
 assert.equal(a.c.profile.coins,600);assert.deepEqual(a.c.profile.testPurchaseIDs,['101']);assert.equal(a.b.unfinished.length,0);
 assert.deepEqual(a.calls.filter(c=>c[0]==='commit'||c[0]==='finish'),[['commit'],['finish','101']]);
 a.b.unfinished=[tx('101')];a.emit();await settle();assert.equal(a.c.profile.coins,600);
});
test('Ask to Buy pending and cancelled purchases never credit before a verified native update',async()=>{
 const a=fixture();a.b.buyResult={status:'pending'};await a.buy();
 assert.match(a.c.storeNotice,/pending/i);assert.equal(a.c.profile.coins,100);assert.equal(a.calls.filter(c=>c[0]==='finish').length,0);
 a.b.buyResult={status:'cancelled'};await a.buy();assert.match(a.c.storeNotice,/cancelled/i);assert.equal(a.c.profile.coins,100);
 a.b.unfinished=[tx('102',coin2500)];a.emit();await settle();assert.equal(a.c.profile.coins,2600);
});
test('finish failure after durable credit, app reload and replay do not duplicate coins',async()=>{
 const a=fixture();a.b.unfinished=[tx('103')];a.b.finishError=true;await a.refresh();
 assert.equal(a.c.profile.coins,600);assert.equal(a.b.unfinished.length,1);assert.deepEqual(a.c.profile.testPurchaseIDs,['103']);
 const restarted=fixture(a.c.profile);restarted.b.unfinished=[tx('103')];await restarted.refresh();
 assert.equal(restarted.c.profile.coins,600);assert.equal(restarted.b.unfinished.length,0);
 assert.equal(restarted.calls.filter(c=>c[0]==='commit').length,0);
});
test('save failure and unavailable wallet never finish a transaction before durable grant; retry succeeds',async()=>{
 const a=fixture();a.b.unfinished=[tx('104')];a.b.failSave=true;await a.refresh();
 assert.equal(a.c.profile.coins,100);assert.equal(a.calls.some(c=>c[0]==='finish'),false);
 a.b.failSave=false;a.b.ready=false;await a.refresh();assert.equal(a.calls.some(c=>c[0]==='finish'),false);
 a.b.ready=true;await a.refresh();assert.equal(a.c.profile.coins,600);assert.equal(a.b.unfinished.length,0);
});
test('restore and revocation update permanent entitlements without restoring consumable balances',async()=>{
 const a=fixture();a.policy.enable(true);a.b.entitlements=[premium,noads];await a.restore();
 assert.equal(a.c.premiumOwned,true);assert.equal(a.c.removedAds,true);assert.equal(a.policy.enabled,false);assert.equal(a.c.profile.coins,100);
 a.c.premiumEquipped=true;a.b.entitlements=[];a.emit();await settle();
 assert.equal(a.c.premiumOwned,false);assert.equal(a.c.premiumEquipped,false);assert.equal(a.c.removedAds,false);
 assert.equal(a.policy.enabled,false);assert.equal(a.c.profile.coins,100);
});
test('network/refresh failure preserves wallet, clears stale catalog, disables ads, and allows recovery',async()=>{
 const a=fixture();a.b.unfinished=[tx('105')];a.policy.enable(true);a.b.refreshError=true;await a.refresh();
 assert.equal(a.c.storeSnapshot,null);assert.equal(a.c.profile.coins,100);assert.equal(a.policy.enabled,false);assert.equal(a.c.storeBusy,false);
 a.b.refreshError=false;await a.refresh();assert.equal(a.c.profile.coins,600);assert.equal(a.b.unfinished.length,0);
});
test('updates are deferred during gameplay, ads, and background; unsolicited hints never grant currency',async()=>{
 const a=fixture();a.b.unfinished=[tx('106')];a.c.state='playing';a.emit();await settle();assert.equal(a.calls.length,0);assert.equal(a.c.profile.coins,100);
 a.c.state='menu';a.c.controller.busy=true;a.c.refreshPendingStore();await settle();assert.equal(a.calls.length,0);
 a.c.controller.busy=false;a.c.document.hidden=true;a.c.refreshPendingStore();await settle();assert.equal(a.calls.length,0);
 a.c.document.hidden=false;a.c.refreshPendingStore();await settle();assert.equal(a.c.profile.coins,600);
 a.emit();await settle();assert.equal(a.c.profile.coins,600);
});
test('unrecognized transaction IDs, products and unentitled permanent purchases are never credited or finished',async()=>{
 const a=fixture();a.b.unfinished=[tx('invalid'),tx('107','arbitrary'),tx('108',premium)];
 await a.refresh();assert.equal(a.c.profile.coins,100);assert.equal(a.calls.some(c=>c[0]==='finish'),false);
});
