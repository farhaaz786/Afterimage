import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,copyFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {assets,buildWeb} from './build-web.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const html=readFileSync(join(root,'index.html'),'utf8');
const extract=(a,b)=>{const at=html.indexOf(a);assert.ok(at>=0);const end=html.indexOf(b,at);assert.ok(end>at);return html.slice(at,end)};
test('gameplay unlock and qualification enforce campaign progression independently of rendered buttons',()=>{
 const c=vm.createContext({levels:[{}, {}, {}],profile:{clearedLevels:1}});
 vm.runInContext(extract('const levelUnlocked=','const numberLabel=')+'this.unlocked=levelUnlocked;'+extract('function campaignRunStars(','function campaignStarTotal('),c);
 assert.equal(c.unlocked(0),true);assert.equal(c.unlocked(1),true);assert.equal(c.unlocked(2),false);assert.equal(c.unlocked(-1),false);assert.equal(c.unlocked('1'),false);
 const l={coinGoal:72,baseline:669};
 assert.equal(c.campaignRunStars(l,{physicalCoins:71,skillPoints:500},1200),1);
 assert.equal(c.campaignRunStars(l,{physicalCoins:72,skillPoints:399},1200),2);
 assert.equal(c.campaignRunStars(l,{physicalCoins:72,skillPoints:400},1068),2);
 assert.equal(c.campaignRunStars(l,{physicalCoins:72,skillPoints:400},1069),3);
 assert.match(html,/if\(!ensureProfileReady\(\)\|\|\(levelIndex!==null&&!levelUnlocked\(levelIndex\)\)\)return false/);
});
test('power-up calls enforce price, inventory cap and stale upgrade quotes, without UI checks',()=>{
 const profile={coins:100,stock:{shield:8,rush:0},upgrades:{shield:0}};
 const c=vm.createContext({profile,MAX_STOCK:9,state:'menu',powerCatalog:{shield:{price:100},rush:{price:null}},upgradeCatalog:{shield:{costs:[50,80]}},ensureProfileReady:()=>true,commitProfileTransaction:fn=>{fn();return true}});
 vm.runInContext(extract('function buyPower(','const atFinish='),c);
 assert.equal(c.buyPower('rush'),false);assert.equal(c.buyPower('nope'),false);
 assert.equal(c.buyPower('shield'),true);assert.equal(profile.coins,0);assert.equal(profile.stock.shield,9);
 profile.coins=200;assert.equal(c.buyPower('shield'),false);
 assert.equal(c.buyUpgrade('shield',0),true);assert.equal(profile.coins,150);assert.equal(c.buyUpgrade('shield',0),false);assert.equal(profile.upgrades.shield,1);
 c.state='playing';assert.equal(c.buyUpgrade('shield',1),false);
});
test('campaign completion refuses unfinished runs and only grants first-clear reward once',()=>{
 const profile={clearedLevels:0,coins:0,levelStars:[0],levelBest:[0]};
 const c=vm.createContext({profile,state:'playing',levelRun:{index:0,finishCrossed:false,cleared:1,physicalCoins:72,skillPoints:400},levels:[{route:[1],reward:40,boss:false,coinGoal:72,baseline:669}],score:1069,queueReward(){},addCampaignBase(){},challengeRunEnded(){},progressionRunEnded(){},recordRun(){},finishRunMilestones(){},clearMovementInput(){},updateRunTools(){},syncGameAudio(){},playCue(){},tactile(){}});
 vm.runInContext(extract('function campaignRunStars(','function campaignStarTotal(')+extract('function completeLevel(','// Use the same coin glyph'),c);
 assert.equal(c.completeLevel(),false);assert.equal(profile.coins,0);
 c.levelRun.finishCrossed=true;assert.equal(c.completeLevel(),true);assert.equal(profile.coins,40);assert.equal(profile.levelStars[0],3);
 assert.equal(c.completeLevel(),false);c.state='playing';assert.equal(c.completeLevel(),true);assert.equal(profile.coins,40);
});
test('wallet menu commit rolls back coin deductions on persistence failure',()=>{
 const profile={coins:100,stock:1};let halted=0;
 const c=vm.createContext({profile,noticeQueue:[],runUnlocks:[],ensureProfileReady:()=>true,unlockAchievements:()=>[],persistProfile:()=>false,haltOnSaveFailure:()=>halted++,state:'menu'});
 vm.runInContext(extract('function commitProfileTransaction(','function acquireWalletSession('),c);
 assert.equal(c.commitProfileTransaction(()=>{profile.coins-=20;profile.stock++}),false);assert.equal(profile.coins,100);assert.equal(profile.stock,1);assert.equal(halted,1);
});
test('clean bundle cannot load test wallet or magnet trial; test bundle isolates UI and cache',()=>{
 const tmp=mkdtempSync(join(tmpdir(),'nova-release-gate-'));
 try{
  for(const p of assets)copyFileSync(join(root,p),join(tmp,p));
  mkdirSync(join(tmp,'ios-test-assets'));copyFileSync(join(root,'ios-test-assets/rewarded-ad-test.js'),join(tmp,'ios-test-assets/rewarded-ad-test.js'));
  buildWeb(tmp);const clean=readFileSync(join(tmp,'www/index.html'),'utf8');
  assert.match(clean,/<script src="compact-ui.js"><\/script>/);
  assert.doesNotMatch(clean,/source==="trial"|testPurchaseIDs|rewarded-ad-test\.js|nova\.adtest/);
  buildWeb(tmp,{adTest:true});const debug=readFileSync(join(tmp,'www/index.html'),'utf8');
  assert.doesNotMatch(debug,/<script src="compact-ui.js">/);assert.match(debug,/<script src="rewarded-ad-test.js">/);
  const worker=readFileSync(join(tmp,'www/sw.js'),'utf8'),core=JSON.parse(worker.match(/const core=(\[[^\n]+\]);/)[1]);
  assert.ok(core.includes('rewarded-ad-test.js'));const digest=createHash('sha256');
  for(const p of core){digest.update(p+'\0');digest.update(readFileSync(join(tmp,'www',p)));digest.update('\0');}
  assert.ok(worker.includes('nova-streak-launch-'+digest.digest('hex').slice(0,16)));
  const native=readFileSync(join(root,'ios/App/App/SceneDelegate.swift'),'utf8');
  assert.match(native,/#if !DEBUG\s+#error\(/);assert.match(native,/NOVA_LOCAL_STOREKIT.*== "1"/);
  assert.match(native,/case \.verified\(let transaction\)/);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
