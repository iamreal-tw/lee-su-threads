// Build isolated proof variants from a clean regular build. The entry points
// and message catalog determine what ships in each variant.
import { build } from 'esbuild';
import { cp, readFile, writeFile } from 'node:fs/promises';

export async function buildProofExtension({
  variant, entryPoints, messages, prefix, nameKey, firefoxId, define, contentScript, hostPermissions = [],
}) {
  for (const browser of ['chrome', 'firefox']) {
    const outdir = 'dist/' + variant + '/' + browser;
    await cp('dist/' + browser, outdir, { recursive: true });
    await build({
      entryPoints, outdir, define, bundle: true, format: 'iife', target: ['chrome90', 'firefox90'],
      loader: { '.png': 'dataurl', '.css': 'text' }, sourcemap: true,
    });
    const manifestPath = outdir + '/manifest.json';
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.host_permissions.push(...hostPermissions);
    if (contentScript) manifest.content_scripts[0].js.push(contentScript);
    manifest.name = '__MSG_' + prefix + nameKey + '__';
    if (browser === 'firefox') manifest.browser_specific_settings.gecko.id = firefoxId;
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
    for (const [locale, strings] of Object.entries(messages)) {
      const path = outdir + '/_locales/' + locale + '/messages.json';
      const catalog = JSON.parse(await readFile(path, 'utf8'));
      for (const [key, message] of Object.entries(strings)) catalog[prefix + key] = { message };
      await writeFile(path, JSON.stringify(catalog, null, 2));
    }
    console.log('Built ' + outdir);
  }
}
