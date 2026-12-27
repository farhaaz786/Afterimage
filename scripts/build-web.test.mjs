import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, buildWeb } from './build-web.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
test('bundles only allowlisted assets, exactly byte-for-byte', () => {
  const temp = mkdtempSync(join(tmpdir(), 'nova-test-'));
  try {
    for (const asset of assets) writeFileSync(join(temp, asset), readFileSync(join(root, asset)));
    writeFileSync(join(temp, 'secret-test.txt'), 'must not ship');
    assert.equal(buildWeb(temp), assets.length);
    assert.deepEqual(readdirSync(join(temp, 'www')).sort(), [...assets].sort());
    for (const asset of assets) assert.deepEqual(readFileSync(join(temp, 'www', asset)), readFileSync(join(temp, asset)));
    // A missing source fails instead of packaging a partial build.
    rmSync(join(temp, 'audio-assets.js'));
    assert.throws(() => buildWeb(temp));
    assert.deepEqual(readdirSync(join(temp, 'www')).sort(), [...assets].sort());
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
