import { copyFileSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const assets = Object.freeze([
  'index.html', 'audio-assets.js', 'app-icon.png',
  'app-icon-192.png', 'app-icon-512.png', 'manifest.webmanifest', 'sw.js'
]);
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
      writeFileSync(join(stage, 'index.html'), html.replace('</body>', '<script src="rewarded-ad-test.js"></script>\n</body>'));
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
