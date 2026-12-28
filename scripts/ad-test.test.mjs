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
function mock(consent = { canRequestAds: true }, reward = { amount: 1 }) {
  const calls = [];
  const plugin = {
    requestConsentInfo: async () => { calls.push('consent'); return consent },
    initialize: async opts => { calls.push(['init', opts]); },
    prepareRewardVideoAd: async opts => { calls.push(['prepare', opts]); },
    showRewardVideoAd: async () => { calls.push('show'); return reward }
  };
  return { calls, plugin };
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
    assert.equal(readFileSync(join(temp, 'www/index.html'), 'utf8').replace('<script src="rewarded-ad-test.js"></script>\n', ''), isolateTestProfile(readFileSync(join(temp, 'index.html'), 'utf8')));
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
