import { existsSync, copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildWeb } from './build-web.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
if (process.platform !== 'darwin') {
  console.error('iOS setup must run on a Mac with Xcode installed.');
  process.exit(1);
}
const config = JSON.parse(readFileSync(join(root, 'capacitor.config.json'), 'utf8'));
const cap = join(root, 'node_modules', '.bin', 'cap');
execFileSync('xcodebuild', ['-version'], { stdio: 'inherit' });
buildWeb(root, { adTest: true });
if (!existsSync(join(root, 'ios', 'App', 'App.xcodeproj'))) {
  if (existsSync(join(root, 'ios'))) throw new Error('An incomplete ios/ folder exists. Do not delete it before checking its contents.');
  execFileSync(cap, ['add', 'ios', '--packagemanager', 'SPM'], { cwd: root, stdio: 'inherit' });
}
const iconSet = join(root, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
const iconManifest = JSON.parse(readFileSync(join(iconSet, 'Contents.json'), 'utf8'));
const icon = iconManifest.images.find(image => image.size === '1024x1024' && image.filename && !image.appearances);
if (!icon) throw new Error('No standard app icon slot found. Configure it manually in Xcode.');
copyFileSync(join(root, 'app-icon.png'), join(iconSet, icon.filename));
execFileSync(cap, ['sync', 'ios'], { cwd: root, stdio: 'inherit' });
console.log('Prepared ' + config.appName + '. Next: npm run ios:open');
