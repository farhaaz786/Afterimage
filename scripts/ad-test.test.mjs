import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, buildWeb } from './build-web.mjs';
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
    assert.equal(readFileSync(join(temp, 'www/index.html'), 'utf8').replace('<script src="rewarded-ad-test.js"></script>\n', ''), readFileSync(join(temp, 'index.html'), 'utf8'));
    buildWeb(temp);
    assert.ok(!readdirSync(join(temp, 'www')).includes('rewarded-ad-test.js'));
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
