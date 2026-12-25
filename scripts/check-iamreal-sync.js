// npm run build:iamreal-sync && CHROMIUM=/path/to/chromium node scripts/check-iamreal-sync.js
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launch } from '../demo/iamreal/chromium.js';

for (const name of ['chrome', 'firefox']) {
  const regular = 'dist/' + name + '/';
  const sync = 'dist/iamreal-sync/' + name + '/';
  const manifest = async dir => JSON.parse(await readFile(dir + 'manifest.json', 'utf8'));
  const base = await manifest(regular);
  const variant = await manifest(sync);
  assert.equal(variant.content_scripts[0].js.pop(), 'display.js');
  assert.match(await readFile(sync + 'display.js', 'utf8'), /IAMREAL_READ/);
  assert.match(await readFile(sync + 'background.js', 'utf8'), /IAMREAL_READ/);
  assert.deepEqual(variant.host_permissions, [...base.host_permissions, 'https://iamreal.tw/*']);
  for (const key of ['permissions', 'content_scripts', 'web_accessible_resources']) {
    assert.deepEqual(variant[key], base[key]);
  }
  for (const file of ['content.js', 'injected.js']) {
    assert.deepEqual(await readFile(sync + file), await readFile(regular + file));
  }
  const shipped = await Promise.all(['background.js', 'popup.js', 'display.js', 'manifest.json']
    .map(file => readFile(sync + file, 'utf8')));
  assert.doesNotMatch(shipped.join(''), /test(-data)?\.iamreal\.tw/);
  assert.match(shipped[0], /https:\/\/data\.iamreal\.tw/);
  for (const file of ['popup.js', 'background.js']) {
    assert.doesNotMatch(await readFile(regular + file, 'utf8'), /IAMREAL_READ|IAMREAL_SET|data\.iamreal\.tw/);
    assert.doesNotMatch(await readFile(sync + file, 'utf8'), /iamrealDemo|weekend\.walks/);
  }
}
console.log('PASS Chrome and Firefox build isolation and permissions');

// Allow the browser to enforce CORS. Only the data origin grants anonymous reads.
const vector = JSON.parse(await readFile('test/fixtures/face-map.json', 'utf8'));
const sha256 = 'b'.repeat(64);
const face = { code: 'black-bear', name: '台灣黑熊', credit: '島民證明', licence: 'iamreal-only', sha256 };
const png = await readFile('demo/iamreal/faces/p-bear-face.png', 'base64');
const jsonl = text => ({
  responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }],
  body: Buffer.from(text).toString('base64'),
});
const fixtures = new Map([
  ['https://data.iamreal.tw/face-map.jsonl', jsonl(vector.file)],
  ['https://data.iamreal.tw/faces/index.jsonl', jsonl(JSON.stringify(face) + '\n')],
  ['https://iamreal.tw/face-img/' + sha256 + '.small.png',
    { responseHeaders: [{ name: 'Content-Type', value: 'image/png' }], body: png }],
]);
const browser = await launch(process.env.CHROMIUM || 'chromium', 'dist/iamreal-sync/chrome', fixtures);
try {
  // Block HTTP(S) across the browser. Replace fetch only in the disposable worker.
  await browser.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }, { urlPattern: 'http://*' }] });
  const target = await browser.target('/background.js');
  const worker = await browser.attach(target.targetId);
  await worker.evaluate(`
    const calls = [];
    const pending = [];
    const card = {
      scoped_id: '7K2Q9FM4XDM9S346Q3D25VT4F5V37E3S3E28JT97KB6CQ643D800',
      first: '2026-11-02', last_card_proof: '2026-11-28', switch_count: { threads: 1 },
      accounts: { threads: [
        { username: 'previous', from: '2026-11-02', to: '2026-11-28' },
        { username: 'alice', from: '2026-11-28', to: null },
      ] },
    };
    const originalFetch = self.fetch;
    self.fetch = async (url, options) => {
      if (url.includes('/face')) return originalFetch(url, options);
      calls.push(url);
      if (url.endsWith('/account-owner-settings.jsonl')) {
        return new Response(JSON.stringify({ platform: 'threads', username: 'previous', only: null, date: '2026-12-06' }) + '\\n');
      }
      await new Promise(resolve => pending.push(resolve));
      return new Response(JSON.stringify(card) + '\\n');
    };
    void 0;
  `);
  async function openSettings() {
    const url = new URL('popup.html', target.url).href;
    const { targetId } = await browser.send('Target.createTarget', { url });
    const page = await browser.attach(targetId);
    await page.wait('document.querySelector("#iamrealToggle")?.disabled === false');
    await page.evaluate(`
      const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
      const t = key => browserAPI.i18n.getMessage('sync_' + key);
      const state = key => key === 'ready' ? iamrealStatus.title.includes(' · ') : iamrealStatus.textContent === t(key);
    `);
    return page;
  }
  const a = await openSettings();
  const b = await openSettings();
  const both = expression => Promise.all([a.wait(expression), b.wait(expression)]);
  await both('!iamrealToggle.checked && state("off")');
  assert.equal(await worker.evaluate('calls.length'), 0);
  await both('iamrealMarkChanges.checked && iamrealMarkAge.checked');
  await a.evaluate('iamrealMarkChanges.click()');
  await both('!iamrealMarkChanges.checked && iamrealMarkAge.checked');
  await a.command('Page.bringToFront');
  await a.wait('autoQueryToggle.checked');
  await a.evaluate('autoQueryToggle.click(); iamrealToggle.click()');
  await a.wait('document.querySelector("#iamrealNotice[open]")');
  assert.equal(await worker.evaluate('calls.length'), 0);
  const privacy = await a.evaluate(`(() => {
    const link = iamrealNotice.querySelector('a');
    return { text: link.textContent, url: decodeURI(link.href), target: link.target, rel: link.rel };
  })()`);
  assert.deepEqual(privacy, {
    text: await a.evaluate("t('details')"),
    url: 'https://github.com/iamreal-tw/lee-su-threads/blob/main/PRIVACY.md#' + await a.evaluate("t('privacySection')"),
    target: '_blank', rel: 'noopener noreferrer',
  });
  await a.evaluate('iamrealCancel.click()');
  await a.wait('!iamrealToggle.disabled && !document.querySelector("#iamrealNotice")');
  await both('!iamrealToggle.checked && state("off")');
  await a.evaluate('iamrealToggle.click()');
  await a.wait('document.querySelector("#iamrealNotice[open]")');
  await a.evaluate('iamrealConfirm.click()');
  await both('iamrealToggle.checked && state("waiting")');
  assert.equal(await worker.evaluate('calls.length'), 2);
  await worker.evaluate('pending.shift()()');
  await both('state("ready") && !iamrealStatus.textContent.includes("\\n")');
  await a.evaluate(`
    const database = new Promise(resolve => {
      const request = indexedDB.open('iamreal-sync-test');
      request.onsuccess = () => resolve(request.result);
    });
    const all = async name => {
      const db = await database;
      return new Promise((resolve, reject) => {
        const request = db.transaction(name).objectStore(name).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    };
    const empty = async () => {
      const stores = [...(await database).objectStoreNames];
      return (await Promise.all(stores.map(all))).every(rows => !rows.length);
    };
  `);
  assert.equal(await a.evaluate('(async () => (await all("authors"))[0][0].history[1].name === null)()'), true);
  assert.equal(await a.evaluate('(async () => (await all("meta")).length)()'), 1);
  assert.equal(await a.evaluate('(async () => (await all("authors"))[0][0].face)()'), face.code);
  const [image] = await a.evaluate('all("faces")');
  assert.equal(image.credit, face.credit);
  assert.equal(image.title, face.name);
  assert.ok(image.src === 'data:image/png;base64,' + png);
  console.log('PASS cross-origin map, listing, PNG decoding and local credit');
  console.log('PASS two settings tabs, one download, filtered history and separate dates');

  // Leave the same summary and account settings in place across daily refreshes.
  async function refresh(list) {
    fixtures.set('https://data.iamreal.tw/faces/index.jsonl', jsonl(list));
    await worker.evaluate('Date.now = ((now) => () => now() + 86401000)(Date.now); void 0');
    await a.evaluate('browserAPI.runtime.sendMessage({ type: "IAMREAL_STATUS" })');
    await both('state("waiting")');
    await worker.evaluate('pending.shift()()');
    await both('state("ready")');
  }
  await refresh('');
  assert.equal(await a.evaluate('(async () => (await all("authors"))[0][0].face)()'), null);
  assert.deepEqual(await a.evaluate('all("faces")'), []);
  await refresh(JSON.stringify({ ...face, credit: '@alice' }) + '\n');
  assert.equal(await a.evaluate('(async () => (await all("faces"))[0].credit)()'), '@alice');
  assert.equal(browser.requests.filter(request => request.url.includes('/face-img/')).length, 2);
  console.log('PASS listing withdrawal, replacement credit and unchanged proof');

  async function disable() {
    await b.evaluate('iamrealToggle.click()');
    await both('!iamrealToggle.checked && state("off")');
    assert.equal(await a.evaluate('empty()'), true);
  }
  await disable();
  await a.evaluate('iamrealToggle.click()');
  await both('state("waiting")');
  await disable();
  await worker.evaluate('pending.shift()(); new Promise(resolve => setTimeout(resolve, 0))');
  assert.equal(await a.evaluate('empty()'), true);
  assert.equal(await a.evaluate('autoQueryToggle.checked'), false);
  assert.equal(await worker.evaluate('calls.length'), 8);
  await worker.evaluate('self.fetch = async () => new Response("", { status: 500 }); void 0');
  await a.evaluate('iamrealToggle.click()');
  await both('state("error") && !iamrealMarkChanges.checked && iamrealMarkAge.checked');
  await disable();
  assert.ok(browser.requests.every(request => fixtures.has(request.url)));
  console.log('PASS purge after success and during sync, late response ignored, failure status, no external requests');
} finally {
  await browser.close();
}
