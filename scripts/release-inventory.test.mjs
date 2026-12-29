import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assets} from './build-web.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=path=>readFileSync(join(root,path));
test('native app icon is 1024 square true-color PNG without alpha; web icon sizes match manifest',()=>{
 for(const [path,size] of [['app-icon.png',1024],['app-icon-192.png',192],['app-icon-512.png',512],['ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',1024]]){
  const b=read(path);
  assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(b.toString('ascii',12,16),'IHDR');
  assert.equal(b.readUInt32BE(16),size);
  assert.equal(b.readUInt32BE(20),size);
  assert.equal(b[25],2,'RGB, no alpha channel');
  // Check actual transparency chunk as well as color type.
  for(let pos=8;pos+12<=b.length;){const len=b.readUInt32BE(pos);assert.ok(pos+12+len<=b.length);assert.notEqual(b.toString('ascii',pos+4,pos+8),'tRNS');pos+=len+12;}
 }
 const manifest=JSON.parse(read('manifest.webmanifest'));
 for(const item of manifest.icons) assert.ok(assets.includes(item.src.replace(/^\.\//,'')));
});
test('founder Debug scheme cannot archive; app does not advertise live IDs or tracking usage text',()=>{
 const scheme=read('ios/App/App.xcodeproj/xcshareddata/xcschemes/Nova-Local-Test.xcscheme').toString();
 assert.match(scheme,/buildForArchiving="NO"/);
 assert.doesNotMatch(scheme,/<ArchiveAction\b/);
 const plist=read('ios/App/App/Info.plist').toString();
 assert.match(plist,/<key>GADApplicationIdentifier<\/key>\s*<string>ca-app-pub-3940256099942544~1458002511<\/string>/);
 assert.doesNotMatch(plist,/NSUserTrackingUsageDescription|NSAppTransportSecurity/);
 const config=JSON.parse(read('capacitor.config.json'));assert.equal(config.webDir,'www');assert.equal(config.server,undefined);
});
test('draft legal pages and test-only ledger remain outside the game asset allowlist',()=>{
 assert.ok(assets.every(a=>!a.includes('release-drafts')&&!a.includes('ledger')&&!a.endsWith('.md')));
 for(const path of ['privacy','terms','support']){
  const html=read('release-drafts/'+path+'.html').toString();
  assert.match(html,/noindex,nofollow/);assert.match(html,/NOT FOR PUBLICATION/);
  assert.doesNotMatch(html,/<script\b|<iframe\b|<form\b/i);
 }
});
test('dependency manifest lists exact runtime package versions and licenses for review',()=>{
 const pkg=JSON.parse(read('package.json'));const lock=JSON.parse(read('package-lock.json'));
 for(const [name,version] of Object.entries(pkg.dependencies)){
  assert.match(version,/^\d+\.\d+\.\d+$/);
  assert.equal(lock.packages['node_modules/'+name].version,version);
  assert.ok(lock.packages['node_modules/'+name].license);
 }
});
