// Run after the normal build. No demo data or new host permissions.
import { build } from 'esbuild';
import { cp, readFile, writeFile } from 'node:fs/promises';
import { messages } from '../src/iamreal-sync/messages.js';

for (const browser of ['chrome', 'firefox']) {
  const outdir = 'dist/iamreal-sync/' + browser;
  await cp('dist/' + browser, outdir, { recursive: true });
  await build({
    entryPoints: ['src/iamreal-sync/background.js', 'src/iamreal-sync/popup.js'],
    outdir, bundle: true, format: 'iife', target: ['chrome90', 'firefox90'], sourcemap: true,
  });
  const manifestPath = outdir + '/manifest.json';
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.name = '__MSG_sync_name__';
  if (browser === 'firefox') manifest.browser_specific_settings.gecko.id = 'lee-su-threads-sync-test@iamreal.tw';
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  for (const [locale, strings] of Object.entries(messages)) {
    const path = outdir + '/_locales/' + locale + '/messages.json';
    const catalog = JSON.parse(await readFile(path, 'utf8'));
    for (const [key, message] of Object.entries(strings)) catalog['sync_' + key] = { message };
    await writeFile(path, JSON.stringify(catalog, null, 2));
  }
  console.log('Built ' + outdir);
}
