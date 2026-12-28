import { copyFileSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const assets = Object.freeze([
  'index.html', 'compact-ui.js', 'audio-assets.js', 'app-icon.png',
  'app-icon-192.png', 'app-icon-512.png', 'manifest.webmanifest', 'sw.js'
]);
export function isolateTestProfile(html) {
  const matches = [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)];
  if (matches.length !== 1) throw new Error('Expected one inline game script for isolated test storage');
  const source = matches[0][1];
  let isolated = source;
  const keys = [
    ['afterimage.settings.v1', 'nova.adtest.settings.v1'],
    ['afterimageWeaveBest', 'nova.adtest.best.v1'],
    ['afterimage.progress.v1', 'nova.adtest.progress.v1'],
    ['nova-streak:progress:v1', 'nova-streak:adtest:progress:v1']
  ];
  for (const [from, to] of keys) {
    if (isolated.split('"'+from+'"').length !== 2) throw new Error('Unexpected storage key: '+from);
    isolated = isolated.replace('"'+from+'"', '"'+to+'"');
  }
  // Purchase IDs are kept in the same checksummed, atomic test-wallet record.
  const init = 'const p={coins:0,total:0,';
  if (isolated.split(init).length !== 2) throw new Error('Unexpected test profile initialization');
  isolated = isolated.replace(init, 'const p={testPurchaseIDs:[],coins:0,total:0,');
  const anchor = 'p.starter100Claimed=v.starter100Claimed===true;';
  if (isolated.split(anchor).length !== 2) throw new Error('Unexpected test wallet schema');
  isolated = isolated.replace(anchor, anchor+'p.testPurchaseIDs=Array.isArray(v.testPurchaseIDs)?[...new Set(v.testPurchaseIDs.filter(id=>typeof id==="string"&&/^[0-9]{1,20}$/.test(id)))]:[];');
  const magnet = 'magnet=magnetDuration=powerValue("magnet");';
  if (isolated.split(magnet).length !== 2) throw new Error('Unexpected magnet activation');
  isolated = isolated.replace(magnet, 'magnet=magnetDuration=source==="trial"?30:powerValue("magnet");');
  const hash = x => createHash('sha256').update(x).digest('base64');
  return html.replace("'sha256-"+hash(source)+"'", "'sha256-"+hash(isolated)+"'").replace(source, isolated);
}
export function buildWeb(root, { adTest = false } = {}) {
  const stage = mkdtempSync(join(root, '.nova-build-'));
  const destination = join(root, 'www');
  try {
    for (const asset of assets) {
      const source = join(root, asset);
      if (!statSync(source).isFile() || !statSync(source).size) throw new Error('Missing or empty asset: ' + asset);
      copyFileSync(source, join(stage, asset));
    }
    const html = readFileSync(join(stage, 'index.html'), 'utf8');
    if (!/<head[\s>]/i.test(html)) throw new Error('Missing HTML head');
    const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)];
    for (const [, source] of inlineScripts) {
      const digest = createHash('sha256').update(source).digest('base64');
      if (!html.includes("'sha256-" + digest + "'")) throw new Error('Inline script CSP hash mismatch');
    }
    if (adTest) {
      copyFileSync(join(root, 'ios-test-assets', 'rewarded-ad-test.js'), join(stage, 'rewarded-ad-test.js'));
      if (!html.includes('</body>')) throw new Error('Missing body close tag');
      // The device-specific UI supersedes the web overlay; never run both DOM adapters.
      const compactTag = '<script src="compact-ui.js"></script>\n';
      if (html.split(compactTag).length !== 2) throw new Error('Unexpected approved UI script');
      writeFileSync(join(stage, 'index.html'), isolateTestProfile(html).replace(compactTag, '').replace('</body>', '<script src="rewarded-ad-test.js"></script>\n</body>'));
    }
    if (adTest) {
      const workerPath = join(stage, 'sw.js');
      let worker = readFileSync(workerPath, 'utf8');
      const match = worker.match(/const core=(\[[^\n]+\]);/);
      if (!match) throw new Error('Missing cache asset list');
      const core = [...JSON.parse(match[1]), 'rewarded-ad-test.js'];
      const digest = createHash('sha256');
      for (const name of core) { digest.update(name+'\0'); digest.update(readFileSync(join(stage,name))); digest.update('\0'); }
      worker = worker.replace(match[0], 'const core='+JSON.stringify(core)+';').replace(/const VERSION="[^"]+";/, 'const VERSION="nova-streak-launch-'+digest.digest('hex').slice(0,16)+'";');
      writeFileSync(workerPath, worker);
    }
    // The native runtime loads local bundled contents, not the live website.
    rmSync(destination, { recursive: true, force: true });
    renameSync(stage, destination);
    return assets.length + Number(adTest);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  console.log('Bundled ' + buildWeb(root, { adTest: process.argv.includes("--ad-test") }) + ' local game assets into www/.');
}
