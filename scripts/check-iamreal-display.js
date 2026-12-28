// npm run build:iamreal-sync
// CHROMIUM=/path/to/chromium node scripts/check-iamreal-display.js
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launch, until } from '../demo/iamreal/chromium.js';

const url = 'https://www.threads.com/';
const post = name => `<div><a href="/@${name}">${name}</a>
  <a href="/@${name}/post/abc"><time>1h</time></a></div>`;
// Threads transforms the feed, which moves fixed descendants off screen.
const html = `<!doctype html><link rel="icon" href="data:,"><style>body { transform: translateX(0); margin: 100px 200px }</style>
  <article><a href="/@bob">Repost</a>${post('alice')}<article>${post('bob')}</article></article>
  <article>${post('outside')}</article><div role="dialog"><article>${post('alice')}</article></div>
  <article style="margin-top:200vh">${post('alice')}</article>`;
const sha256 = 'a'.repeat(64);
const thumbnail = 'https://iamreal.tw/face-img/' + sha256 + '.small.365-126-100.png';
const fixtures = new Map([[url, html], [thumbnail, {
  body: await readFile('demo/iamreal/faces/p-bear-face.png', 'base64'),
  responseHeaders: [{ name: 'Content-Type', value: 'image/png' }],
}]]);
const browser = await launch(process.env.CHROMIUM || 'chromium', 'dist/iamreal-sync/chrome', fixtures);
try {
  await browser.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }, { urlPattern: 'http://*' }] });
  const target = await browser.target('/background.js');
  const worker = await browser.attach(target.targetId);
  await worker.wait("(typeof browser !== 'undefined' ? browser : globalThis.chrome)?.runtime?.id");
  await worker.evaluate(`
    const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
    const calls = [], reads = [];
    browserAPI.runtime.onMessage.addListener(message => {
      if (message.type === 'IAMREAL_READ') reads.push([message.names, message.details]);
    });
    const lines = records => new Response(records.map(row => JSON.stringify(row) + '\\n').join(''));
    const cards = ['alice', 'bob', 'outside', 'alice'].map((username, i) => ({
      scoped_id: '7K2Q9FM4X' + i + '0'.repeat(42),
      first: '2026-01-01', last_card_proof: i === 3 ? '2026-01-01' : '2026-01-02',
      accounts: { threads: [
        { username: 'hidden_old', from: '2026-01-01', to: '2026-01-01' },
        { username, from: '2026-01-01', to: null },
      ] },
    }));
    cards[0].switch_count = { threads: 2 };
    let finish;
    const originalFetch = self.fetch;
    const face = { name: 'Bear', code: 'bear', credit: 'Artist A', sha256: '${sha256}', crop: '365-126-100', licence: 'face-terms' };
    let listed = true;
    self.fetch = async (url, options) => {
      calls.push(url);
      if (url.includes('/face-img/')) return originalFetch(url, options);
      if (url.endsWith('/face-map.jsonl')) return lines([
        { as_of: '2026-11-20T16:00:05.000Z' },
        { scoped_id: cards[0].scoped_id, face: 'bear' },
        { scoped_id: cards[3].scoped_id, face: 'shared' },
      ]);
      if (url.endsWith('/faces/index.jsonl')) return lines(listed
        ? [face, { ...face, code: 'shared', credit: 'Artist B' }] : []);
      if (url.endsWith('/account-owner-settings.jsonl')) {
        return lines([{ platform: 'threads', username: 'hidden_old', only: null, date: '2026-01-01' }]);
      }
      await new Promise(resolve => { finish = resolve; });
      return lines(cards);
    };
    browserAPI.storage.local.set({ autoQueryEnabled: false });
  `);
  async function open(url) {
    const { targetId } = await browser.send('Target.createTarget', { url });
    return browser.attach(targetId);
  }
  const popup = await open(new URL('popup.html', target.url).href);
  await popup.wait('document.querySelector("#iamrealToggle")?.disabled === false');
  await popup.evaluate('iamrealToggle.click()');
  await popup.wait('document.querySelector("#iamrealNotice[open]")');
  await popup.evaluate('iamrealConfirm.click()');
  const page = await open(url);
  await worker.wait('reads.length > 0 && !!finish');
  const count = 'document.querySelectorAll(".iamreal-badge").length';
  assert.equal(await page.evaluate(count), 0);
  await worker.evaluate('finish()');
  await page.wait(count + ' === 3');
  assert.deepEqual(await worker.evaluate('reads.at(-1)'), [['alice', 'bob', 'outside'], false]);
  assert.equal(await page.evaluate('document.querySelector(".iamreal-badge").shadowRoot'), null);
  await page.evaluate(`window.postMessage({type: 'IAMREAL_READ', names: ['outside'], details: true}, '*')`);
  await page.evaluate('document.querySelector(".iamreal-badge").remove()');
  await page.wait(count + ' === 3');
  assert.ok(await worker.evaluate('reads.every(([, detail]) => !detail)'));
  const point = await page.evaluate(`(() => {
    const { left, top, width, height } = document.querySelector('.iamreal-badge').getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  })()`);
  await page.command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
  const dom = async () => JSON.stringify(await page.command('DOM.getDocument', { depth: -1, pierce: true }));
  await until(async () => (await dom()).includes('https://iamreal.tw/p/7K2Q9FM4X3'), 'second proof');
  assert.deepEqual(await worker.evaluate('reads.filter(([, detail]) => detail)'), [[['alice'], true]]);
  assert.ok(await page.evaluate(`(() => {
    const badge = document.querySelector('.iamreal-badge');
    const { left, bottom } = badge.getBoundingClientRect();
    return document.elementFromPoint(left + 20, bottom + 30) === badge;
  })()`), 'details open below the badge');
  const details = await dom();
  assert.ok(details.includes('Artist A') && details.includes('Artist B'));
  assert.equal(details.match(/data:image\/png;base64,/g)?.length, 3); // Badge and both proofs.
  assert.ok(details.includes('https://iamreal.tw/p/7K2Q9FM4X0'));
  assert.match(details, /https:\/\/www\.threads\.com\/@alice/);
  assert.doesNotMatch(details, /hidden_old/);
  assert.equal(await worker.evaluate('calls.length'), 5);
  // A location arriving with the details open moves the badge. They must reopen.
  await page.evaluate(`(() => {
    const place = document.createElement('span');
    place.className = 'threads-profile-info-badge';
    place.textContent = 'Taiwan';
    document.querySelector('.iamreal-badge').after(place);
  })()`);
  await page.wait('document.querySelector(".iamreal-badge").previousElementSibling.matches(".threads-profile-info-badge")');
  await until(async () => !(await dom()).includes('https://iamreal.tw/p/7K2Q9FM4X3'), 'details closed by the move');
  const moved = await page.evaluate(`(() => {
    const { left, top, width, height } = document.querySelector('.iamreal-badge').getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  })()`);
  await page.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  await page.command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...moved });
  await until(async () => (await dom()).includes('https://iamreal.tw/p/7K2Q9FM4X3'), 'details after the move');
  // Expire the snapshot with a detail open. A withdrawn listing removes all
  // copies of the image, while the same summary still permits both proofs.
  await worker.evaluate('listed = false; finish = null; const now = Date.now; Date.now = () => now() + 86401000; void 0');
  await popup.evaluate(`
    const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
    browserAPI.runtime.sendMessage({ type: 'IAMREAL_STATUS' });
  `);
  await worker.wait('!!finish');
  await page.wait(count + ' === 0');
  assert.ok(!(await dom()).includes('Artist A'));
  await worker.evaluate('Date.now = now; finish()');
  await page.wait(count + ' === 3');
  await page.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  await page.command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
  await until(async () => (await dom()).includes('https://iamreal.tw/p/7K2Q9FM4X3'), 'text-only details');
  const withdrawn = await dom();
  assert.ok(!/Artist [AB]|data:image\/png;base64,/.test(withdrawn));
  console.log('PASS one shared crop, both credits and proof links, withdrawal with an open detail');
  await page.evaluate('scrollTo(0, document.body.scrollHeight)');
  await page.wait(count + ' === 1 && !!document.querySelector("body > article:last-of-type .iamreal-badge")');
  assert.doesNotMatch(await dom(), /https:\/\/iamreal\.tw\/p\//);
  await page.evaluate('document.querySelector("body > article:last-of-type a").href = "/@outside"');
  await page.wait(count + ' === 0');
  await page.evaluate('scrollTo(0, 0)');
  await page.wait(count + ' === 3');
  await popup.evaluate('iamrealToggle.click()');
  await page.wait(count + ' === 0');
  assert.equal(await worker.evaluate('calls.length'), 9);
  assert.equal(await worker.evaluate(`(async () => {
    const { profileCache = {} } = await browserAPI.storage.local.get('profileCache');
    return Object.keys(profileCache).length;
  })()`), 0);
  assert.deepEqual(browser.requests.map(request => request.url).sort(), [url, thumbnail].sort());
  console.log('PASS fixed feed, first sync, redraw, lazy details, scrolling, reuse, disable, no per-author network');
} finally {
  await browser.close();
}
