import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = html.match(/let lastHaptic=-Infinity;[\s\S]*?(?=\nfunction setSetting\()/)?.[0];
assert.ok(source, 'Existing haptic function must be present');
function harness({ enabled = true, hidden = false, native = true } = {}) {
  const calls = [];
  let now = 1000;
  const settings = { haptics: enabled };
  const document = { hidden };
  const context = { settings, document, Date: { now: () => now },
    window: { Capacitor: native ? { Plugins: { Haptics: {
      impact: opts => { calls.push(opts.style); return Promise.resolve(); }
    } } } : undefined, navigator: { vibrate: value => calls.push(value) } } };
  runInNewContext(source + '\nthis.trigger = tactile;', context);
  return { calls, settings, document, trigger: context.trigger, advance: ms => { now += ms; } };
}
test('native haptics use light and heavy feedback with rate limit', () => {
  const h = harness();
  h.trigger('near'); h.trigger('power'); h.trigger('impact');
  h.advance(161); h.trigger('finish');
  assert.deepEqual(h.calls, ['LIGHT', 'HEAVY', 'LIGHT']);
});
test('haptics respect settings and background state', () => {
  const h = harness();
  h.settings.haptics = false; h.trigger('impact');
  h.settings.haptics = true; h.document.hidden = true; h.trigger('near');
  assert.deepEqual(h.calls, []);
});
test('web vibration fallback remains available', () => {
  const h = harness({ native: false });
  h.trigger('near'); h.trigger('impact');
  assert.deepEqual(h.calls, [12,45]);
});
