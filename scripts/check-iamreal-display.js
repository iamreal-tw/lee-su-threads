// Requires the sync.read and IAMREAL_CHANGED implementation from #5.
// IAMREAL_TEST_ACCOUNTS=alice,bob npm run build:iamreal-sync
// CHROMIUM=/path/to/chromium node scripts/check-iamreal-display.js
import assert from 'node:assert/strict';
import { launch, until } from '../demo/iamreal/chromium.js';

const url = 'https://www.threads.com/';
const post = name => `<div><a href="/@${name}">${name}</a>
  <a href="/@${name}/post/abc"><time>1h</time></a></div>`;
const html = `<!doctype html><link rel="icon" href="data:,">
  <article><a href="/@bob">Repost</a>${post('alice')}<article>${post('bob')}</article></article>
  <article>${post('outside')}</article><div role="dialog"><article>${post('alice')}</article></div>
  <article style="margin-top:200vh">${post('alice')}</article>`;
const browser = await launch(process.env.CHROMIUM || 'chromium', 'dist/iamreal-sync/chrome', new Map([[url, html]]));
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
    self.fetch = async url => {
      calls.push(url);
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
  const page = await open(url);
  await worker.wait('reads.length > 0 && !!finish');
  const count = 'document.querySelectorAll(".iamreal-badge").length';
  assert.equal(await page.evaluate(count), 0);
  await worker.evaluate('finish()');
  await page.wait(count + ' === 2');
  assert.deepEqual(await worker.evaluate('reads.at(-1)'), [['alice', 'bob'], false]);
  assert.equal(await page.evaluate('document.querySelector(".iamreal-badge").shadowRoot'), null);
  await page.evaluate(`window.postMessage({type: 'IAMREAL_READ', names: ['outside'], details: true}, '*')`);
  await page.evaluate('document.querySelector(".iamreal-badge").remove()');
  await page.wait(count + ' === 2');
  assert.ok(await worker.evaluate('reads.every(([names, detail]) => !detail && !names.includes("outside"))'));
  const point = await page.evaluate(`(() => {
    const { left, top, width, height } = document.querySelector('.iamreal-badge').getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  })()`);
  await page.command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
  const dom = async () => JSON.stringify(await page.command('DOM.getDocument', { depth: -1, pierce: true }));
  await until(async () => (await dom()).includes('https://test.iamreal.tw/p/7K2Q9FM4X3'), 'second proof');
  assert.deepEqual(await worker.evaluate('reads.filter(([, detail]) => detail)'), [[['alice'], true]]);
  const details = await dom();
  assert.match(details, /https:\/\/www\.threads\.com\/@alice/);
  assert.doesNotMatch(details, /hidden_old/);
  await page.evaluate('scrollTo(0, document.body.scrollHeight)');
  await page.wait(count + ' === 1 && !!document.querySelector("body > article:last-of-type .iamreal-badge")');
  assert.doesNotMatch(await dom(), /test\.iamreal\.tw\/p\//);
  await page.evaluate('document.querySelector("body > article:last-of-type a").href = "/@outside"');
  await page.wait(count + ' === 0');
  await page.evaluate('scrollTo(0, 0)');
  await page.wait(count + ' === 2');
  await popup.evaluate('iamrealToggle.click()');
  await page.wait(count + ' === 0');
  assert.equal(await worker.evaluate('calls.length'), 2);
  assert.equal(await worker.evaluate(`(async () => {
    const { profileCache = {} } = await browserAPI.storage.local.get('profileCache');
    return Object.keys(profileCache).length;
  })()`), 0);
  assert.deepEqual(browser.requests.map(request => request.url), [url]);
  console.log('PASS fixed feed, first sync, redraw, lazy details, scrolling, reuse, disable, no per-author network');
} finally {
  await browser.close();
}
