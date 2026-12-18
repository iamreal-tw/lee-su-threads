// Run after the regular build. Keep fixtures out of all shipping packages.
import { build } from 'esbuild';
import { cp, readFile, writeFile } from 'node:fs/promises';
import { messages } from './messages.js';

for (const browser of ['chrome', 'firefox']) {
  const outdir = 'dist/iamreal-demo/' + browser;
  await cp('dist/' + browser, outdir, { recursive: true });
  await build({
    entryPoints: ['demo/iamreal/background.js', 'demo/iamreal/demo.js', 'demo/iamreal/popup.js'],
    outdir, bundle: true, format: 'iife', target: ['chrome90', 'firefox90'],
    loader: { '.png': 'dataurl', '.css': 'text' }, sourcemap: true,
  });
  for (const file of ['demo.html', 'faces/LICENSE']) {
    await cp('demo/iamreal/' + file, outdir + '/' + file);
  }
  const manifestPath = outdir + '/manifest.json';
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.name = '__MSG_proof_demoName__';
  if (browser === 'firefox') manifest.browser_specific_settings.gecko.id = 'lee-su-threads-demo@iamreal.tw';
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  for (const [locale, strings] of Object.entries(messages)) {
    const path = outdir + '/_locales/' + locale + '/messages.json';
    const catalog = JSON.parse(await readFile(path, 'utf8'));
    for (const [key, message] of Object.entries(strings)) catalog['proof_' + key] = { message };
    await writeFile(path, JSON.stringify(catalog, null, 2));
  }
  console.log('Built ' + outdir);
}
