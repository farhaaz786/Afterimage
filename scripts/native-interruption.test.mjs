import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../ios-test-assets/rewarded-ad-test.js',import.meta.url),'utf8');
const swift=readFileSync(new URL('../ios/App/App/SceneDelegate.swift',import.meta.url),'utf8');
const source=js.slice(js.indexOf('  let nativeSceneInactive = false;'),js.indexOf('  const plugin = window.Capacitor'));
function harness(state='playing',page=''){
 const handlers=new Map();let pauses=0,resumes=0,panels=0;
 const c=vm.createContext({state,page,document:{hidden:false},window:{addEventListener:(key,fn)=>handlers.set(key,fn)},
   pauseGame(){pauses++;c.state='paused';c.page='pause';return true;},
   resumeGame(){resumes++;c.state='playing';return true;},
   showPausePanel(){panels++;c.page='pause';}});
 vm.runInContext(source,c);
 return {c,fire:key=>handlers.get(key)(),get pauses(){return pauses},get resumes(){return resumes},get panels(){return panels}};
}
test('UIKit deactivation and background forward the same pause event, activation never resumes',()=>{
 assert.match(swift,/func sceneWillResignActive\([^)]*\)\s*\{[^}]*triggerWindowJSEvent\(eventName: "novaSceneInactive"\)/);
 assert.match(swift,/func sceneDidEnterBackground\([^)]*\)\s*\{[^}]*triggerWindowJSEvent\(eventName: "novaSceneInactive"\)/);
 assert.match(swift,/func sceneDidBecomeActive\([^)]*\)\s*\{[^}]*triggerWindowJSEvent\(eventName: "novaSceneActive"\)/);
 const h=harness();h.fire('novaSceneInactive');h.fire('novaSceneInactive');
 assert.equal(h.pauses,1);assert.equal(h.c.state,'paused');
 assert.equal(h.c.resumeGame(),false);h.fire('novaSceneActive');
 assert.equal(h.resumes,0);assert.equal(h.c.state,'paused');assert.equal(h.c.resumeGame(),true);
});
test('blur pauses, native interruptions leave menus, results and manually paused runs untouched',()=>{
 const h=harness();h.fire('blur');assert.equal(h.pauses,1);
 for(const state of ['menu','over','ad-revive','paused']){const a=harness(state,'settings');a.fire('novaSceneInactive');a.fire('novaSceneActive');assert.equal(a.c.state,state);assert.equal(a.pauses,0);assert.equal(a.panels,0);}
});
test('an interrupted revive countdown becomes a manual pause and a hidden webview cannot resume',()=>{
 const h=harness('paused','revive-countdown');h.fire('novaSceneInactive');assert.equal(h.panels,1);h.fire('novaSceneActive');assert.equal(h.resumes,0);
 h.c.document.hidden=true;assert.equal(h.c.resumeGame(),false);h.c.document.hidden=false;assert.equal(h.c.resumeGame(),true);
});
