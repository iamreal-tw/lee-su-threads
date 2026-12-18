import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { launch, until } from './chromium.js';

const manifest = async dir => JSON.parse(await readFile(dir + '/manifest.json', 'utf8'));
for (const dir of ['dist/chrome', 'dist/firefox', 'dist/safari', 'dist/shared']) {
  for (const file of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = file.parentPath + '/' + file.name;
    assert.doesNotMatch(path, /\/demo\.(html|js)$/);
    assert.doesNotMatch(await readFile(path, 'utf8'), /iamrealDemo|IAMREAL_READ|weekend\.walks|proof_demoName/, path);
  }
}
for (const name of ['chrome', 'firefox']) {
  const demo = await manifest('dist/iamreal-demo/' + name);
  const regular = await manifest('dist/' + name);
  assert.notEqual(demo.name, regular.name);
  if (name === 'firefox') {
    assert.notEqual(demo.browser_specific_settings.gecko.id, regular.browser_specific_settings.gecko.id);
    assert.equal(demo.browser_specific_settings.gecko.update_url, undefined);
  } else {
    // Unpacked Chrome IDs are path-based unless the manifest supplies a key.
    assert.equal(demo.key, undefined);
  }
  assert.deepEqual(demo.web_accessible_resources, regular.web_accessible_resources);
  for (const file of ['content.js', 'injected.js']) {
    assert.deepEqual(await readFile('dist/iamreal-demo/' + name + '/' + file),
      await readFile('dist/' + name + '/' + file));
  }
}
console.log('PASS shipping packages, demo identities and Threads scripts');

const browser = await launch(process.env.CHROMIUM || 'chromium');
try {
  // Fail every HTTP(S) request before it leaves Chromium, including new tabs.
  await browser.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }, { urlPattern: 'http://*' }] });
  const { url } = await browser.target('/background.js');
  const { targetId } = await browser.send('Target.createTarget', { url: new URL('popup.html', url).href });
  const popup = await browser.attach(targetId);
  await popup.wait('document.querySelector("#iamrealToggle")?.disabled === false');
  assert.equal(await popup.evaluate('iamrealToggle.checked'), false);
  await popup.wait('autoQueryToggle.checked');
  await popup.evaluate('autoQueryToggle.click()');
  await popup.wait('!autoQueryToggle.checked');
  await popup.evaluate('iamrealToggle.click()');
  await popup.wait('document.querySelector("#iamrealNotice[open]")');
  await popup.evaluate('iamrealConfirm.click()');
  await popup.wait('iamrealToggle.checked && !autoQueryToggle.checked');
  await popup.wait(`(async () => {
    const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
    const state = await browserAPI.storage.local.get(['autoQueryEnabled', 'iamrealDemo']);
    return state.autoQueryEnabled === false && state.iamrealDemo?.enabled;
  })()`);
  await popup.evaluate('document.querySelector(".stat-card a[target=_blank]").click()');
  const { evaluate, wait, command } = await browser.attach((await browser.target('/demo.html')).targetId);
  await wait('document.querySelectorAll(".iamreal-badge").length === 8');
  // Extension pages can inspect closed shadow trees without opening them to websites.
  const helpers = `
    const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
    const by = name => document.querySelector('.by > a[href="/@' + name + '"]')?.parentElement;
    const root = name => {
      const host = by(name)?.querySelector('.iamreal-badge');
      return host && browserAPI.dom.openOrClosedShadowRoot(host);
    };
    const badge = name => root(name)?.querySelector('.badge');
    const panel = name => root(name)?.querySelector('aside');
    const t = (key, value) => browserAPI.i18n.getMessage('proof_' + key, String(value ?? ''));
    const account = 'weekend.walks', train = 'slow.train.photography';
    const center = el => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    };
  `;
  await evaluate(helpers);
  async function hover(selector) {
    const point = await evaluate('center(' + selector + ')');
    await command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
  }
  async function key(key) {
    for (const type of ['keyDown', 'keyUp']) {
      await command('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: key === 'Tab' ? 9 : 27 });
    }
  }
  async function choose(value) {
    await evaluate(`scenario.value = "${value}"; scenario.dispatchEvent(new Event("change"))`);
    await wait(`badge('alice') && badge('alice') !== previousBadge`);
    await evaluate("previousBadge = badge('alice'); void 0");
  }
  const secondTab = await browser.send('Target.createTarget', { url: new URL('demo.html', url).href });
  const second = await browser.attach(secondTab.targetId);
  await second.wait('document.querySelectorAll(".iamreal-badge").length === 8');
  await second.evaluate(helpers);
  async function bothTabs(expression) {
    for (const page of [second, { command, wait }]) {
      await page.command('Page.bringToFront');
      await page.wait(expression);
    }
  }
  await popup.evaluate('iamrealMarkAge.click()');
  await bothTabs("badge(account)?.textContent === t('short', 2) + t('more', 1)");
  await popup.evaluate('iamrealMarkChanges.click()');
  await bothTabs("badge(account)?.textContent === t('more', 1) && !!badge(account).querySelector('img')");
  await popup.evaluate('iamrealMarkAge.click(); iamrealMarkChanges.click()');
  await bothTabs("badge(account)?.textContent === t('age', 104) + t('short', 2) + t('more', 1)");
  await browser.send('Target.closeTarget', { targetId: secondTab.targetId });
  await evaluate("let previousBadge = badge('alice')");
  assert.ok(await evaluate(`!document.querySelector('.repost .iamreal-badge') &&
    badge('island_notes').textContent === t('age', 104) &&
    document.querySelectorAll('article article .iamreal-badge').length === 2 &&
    !badge('a_day_out') && badge('alice').textContent === t('short', 2) &&
    badge('yama_diary').textContent === '' && badge('island_window').textContent === t('age', 91) &&
    badge(train).textContent === t('more', 4) &&
    badge(account).textContent === t('age', 104) + t('short', 2) + t('more', 1)`));
  assert.equal(await evaluate(`getComputedStyle(badge('island_window').querySelector('.late')).color`),
    await evaluate("matchMedia('(prefers-color-scheme: dark)').matches") ? 'rgb(255, 195, 109)' : 'rgb(154, 89, 0)');
  console.log('PASS popup, nested replies, repost, mention, 0/1/2/5 cards, 90/91 days');

  await hover("badge(train).lastElementChild");
  await wait("panel(train)?.querySelectorAll('section').length === 5");
  await hover("panel(train).querySelector('a')");
  await evaluate("new Promise(done => setTimeout(done, 300))");
  assert.deepEqual(await evaluate(`Array.from(panel(train).querySelectorAll('section'), section => {
    const hero = section.querySelector('.hero');
    const number = hero.querySelector('a');
    const age = hero.querySelector('strong');
    const date = age.nextSibling;
    const range = document.createRange();
    range.selectNodeContents(date);
    return [number.textContent, hero.querySelector('figcaption').textContent,
      number.getBoundingClientRect().left > hero.querySelector('figure').getBoundingClientRect().right,
      Math.abs(age.getBoundingClientRect().top - range.getBoundingClientRect().top) < 4,
      age.textContent, date.textContent, hero.querySelector('.switch-count').textContent];
  })`), await evaluate(`[
    ['79CB2PYNKX', 1, 0], ['41JETQVRBX', 18, 2], ['02EKRM98YW', 33, 0],
    ['64FE9W5VTB', 67, 1], ['7ARP2QDTH4', 90, 0],
  ].map(([id, days, count]) => {
    const day = new Date(Date.now() + 8 * 3600000 - days * 86400000).toISOString().slice(0,10);
    return [id, '島民證明', true, true, t('age', days), '（' + day.replaceAll('-', '/') + '）', t('count', count)];
  })`));
  assert.ok(await evaluate(`['old', 'disclaimer'].every(key => panel(train).textContent.includes(t(key))) &&
    panel(train).querySelector('footer div').textContent.includes(new Date(Date.now() + 8 * 3600000)
      .toISOString().slice(0,10).replaceAll('-', '/'))`));
  await command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await wait('!panel(train)');

  await evaluate("by('alice').querySelector('a').focus()");
  await key('Tab');
  await wait("panel('alice') && root('alice').activeElement === badge('alice')");
  await key('Tab');
  await key('Tab');
  assert.ok(await evaluate("root('alice').activeElement.matches('.hero a')"));
  const destinations = [
    'https://iamreal.tw/p/7K2Q9FM4XD', 'https://www.threads.com/@alice',
    'https://www.threads.com/@weekend.walks', 'https://www.threads.com/@island_notes',
  ];
  const pages = async () => (await browser.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page');
  const before = (await pages()).length;
  assert.equal(browser.requests.length, 0);
  for (const [i, href] of destinations.entries()) {
    await evaluate("panel('alice').querySelectorAll('a')[" + i + "].click()");
    const request = await until(() => browser.requests[i], href);
    assert.equal(request.url, href);
    assert.ok(!Object.keys(request.headers).some(name => name.toLowerCase() === 'referer'));
    assert.equal((await pages()).length, before + i + 1);
  }
  await command('Page.bringToFront');
  await key('Escape');
  await wait("!panel('alice') && root('alice').activeElement === badge('alice')");
  await command('Emulation.setTouchEmulationEnabled', { enabled: true });
  const point = await evaluate("center(badge('island_window'))");
  await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait("!!panel('island_window')");
  assert.ok(await evaluate(`panel('island_window').textContent.includes(t('unknown')) &&
    panel('island_window').textContent.split(t('hidden')).length === 3 &&
    panel('island_window').querySelectorAll('.span a').length === 1`));
  await key('Escape');
  await command('Emulation.setTouchEmulationEnabled', { enabled: false });
  console.log('PASS hover, pointer transfer, Tab, Esc, intercepted links, touch, redacted periods');

  await choose('only');
  assert.ok(await evaluate("badge(account).textContent === t('age', 187) + t('short', 1)"));
  await hover("badge('alice').querySelector('img')");
  await wait("!!panel('alice')");
  assert.ok(await evaluate(`panel('alice').textContent.includes(t('hidden')) &&
    !panel('alice').outerHTML.includes(account) && panel('alice').querySelectorAll('.span a').length === 2 &&
    Array.from(panel('alice').querySelectorAll('.span')).some(row =>
      !row.querySelector('a') && row.textContent.includes(' – ') && row.textContent.includes(t('hidden')))`));
  for (const scenario of ['inactive', 'reassigned', 'none']) {
    await choose(scenario);
    assert.equal(await evaluate('!!badge(account)'), false, scenario);
  }
  await choose('collision');
  await hover("badge(account).querySelector('img')");
  await wait("!!panel(account)");
  assert.deepEqual(await evaluate(`Array.from(panel(account).querySelectorAll('.hero'), hero =>
    [hero.querySelector('a').textContent, hero.querySelector('img').alt])`),
    [['86MQ1K5WXJ', '台灣藍鵲'], ['86MQ1K5WXJ', '龜山島']]);
  await choose('all');
  assert.ok(await evaluate("badge(account).textContent.endsWith(t('more', 1))"));
  await hover("badge('alice').querySelector('img')");
  await wait("!!panel('alice')");
  assert.ok(await evaluate("panel('alice').textContent.includes('@' + account)"));
  await evaluate(`const author = by('alice').querySelector('a'); author.href = '/@a_day_out';`);
  await wait("!previousBadge.isConnected");
  await evaluate("author.href = '/@alice'");
  await wait("!!badge('alice')");
  await evaluate("by('alice').querySelector('.iamreal-badge').remove()");
  await wait("by('alice').querySelectorAll('.iamreal-badge').length === 1");
  await popup.evaluate("iamrealToggle.click()");
  await wait("!enabled.checked && !document.querySelector('.iamreal-badge')");
  await evaluate('enabled.click()');
  await wait("!!badge('alice') && !document.querySelector('#iamrealNotice')");
  await popup.wait('iamrealToggle.checked');
  await evaluate('enabled.click()');
  await popup.wait('!iamrealToggle.checked');
  assert.equal(browser.requests.length, destinations.length);
  console.log('PASS selection, no fallback, hidden alias, collision, redraw, disable');
} finally {
  await browser.close();
}
