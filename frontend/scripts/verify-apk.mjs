// Stops the Vercel build if the committed APK does not match the checksum shown on the site.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const release = JSON.parse(readFileSync(new URL('src/release.json', root), 'utf8'));
const apk = new URL(`public${release.file}`, root);

if (!existsSync(apk)) {
  console.error(`Missing frontend/public${release.file}. Commit the APK produced by 'npm run build:apk'.`);
  process.exit(1);
}
const actual = createHash('sha256').update(readFileSync(apk)).digest('hex');
if (actual !== release.sha256) {
  console.error(`APK checksum ${actual} does not match ${release.sha256} in frontend/src/release.json.`);
  process.exit(1);
}
console.log(`Verified APK ${release.version} (${actual})`);
