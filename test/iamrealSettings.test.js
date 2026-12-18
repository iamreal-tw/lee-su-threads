// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { watchSetting } from '../src/lib/iamreal/watchSetting.js';
import { messages } from '../src/iamreal-sync/messages.js';

it('disposes both tab views and ignores a late initial read', async () => {
  const listeners = new Set();
  const storage = {
    onChanged: { addListener: fn => listeners.add(fn) },
    local: { get: async () => ({ iamreal: { enabled: true, version: 'old' } }) },
  };
  const update = newValue => listeners.forEach(fn => fn({ iamreal: { newValue } }, 'local'));
  const dismiss = vi.fn();
  for (let tab = 0; tab < 2; tab++) {
    watchSetting(storage, config => {
      if (!config?.enabled) return;
      return dismiss;
    });
  }
  update({ enabled: true, version: 'new' });
  expect(dismiss).not.toHaveBeenCalled();
  update({ enabled: false, version: 'off' });
  await Promise.resolve();
  expect(dismiss).toHaveBeenCalledTimes(2);
  update({ enabled: false, version: 'again' });
  expect(dismiss).toHaveBeenCalledTimes(2);
});

it('keeps the first-use summary short and links to the detailed disclosures in all five languages', () => {
  expect(Object.keys(messages).sort()).toEqual(['en', 'ja', 'ko', 'zh_CN', 'zh_TW']);
  const policy = readFileSync('PRIVACY.md', 'utf8');
  const sections = policy.split('### ').filter(text => /^(Optional Island Proof sync|選用的島民證明同步)/.test(text));
  expect(sections).toHaveLength(2);
  for (const section of sections) {
    expect(section).toContain('test-data.iamreal.tw');
    expect(section).toContain('test.iamreal.tw');
    expect(section).toContain('IP');
  }
  for (const [locale, strings] of Object.entries(messages)) {
    const heading = sections[locale.startsWith('zh') ? 1 : 0].split('\n')[0];
    expect(strings.privacySection).toBe(heading.toLowerCase().replace(/[()（）]/g, '').replaceAll(' ', '-'));
    expect(Object.keys(strings).sort()).toEqual(Object.keys(messages.zh_TW).sort());
    expect(strings.notice.match(/[。.!?]/g)).toHaveLength(3);
    expect(strings.notice).not.toMatch(/iamreal\.tw|\bIP\b/);
    expect(strings.details).toBeTruthy();
    expect(strings.date).toContain('$1');
    expect(strings.synced).toContain('$1');
  }
});

it('tears down a simulated feed and its open proof detail when the setting changes', async () => {
  const { watchFeed } = await import('../src/lib/iamreal/feed.js');
  const { createBadge } = await import('../src/lib/iamreal/card.js');
  let change;
  const storage = {
    onChanged: { addListener: fn => { change = fn; } },
    local: { get: async () => ({ iamreal: { enabled: true, version: 'on' } }) },
  };
  const article = document.createElement('article');
  const author = document.createElement('a');
  author.href = '/@alice';
  const time = document.createElement('time');
  const row = document.createElement('div');
  row.append(author, time);
  article.append(row);
  document.body.append(article);
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback; }
    observe(target) { this.callback([{ target, isIntersecting: true }]); }
    disconnect() {}
  });
  // Keep a test handle to the closed shadow tree to check what remains visible.
  const shadow = vi.spyOn(Element.prototype, 'attachShadow');
  try {
    const card = { number: '7K2Q9FM4XD', last: '2026-12-17', history: [] };
    const proof = { name: 'alice', count: 1, items: [card] };
    const synced = Date.now();
    watchSetting(storage, config => config?.enabled ? watchFeed({
      read: async () => ({ asOf: '2026-12-18', synced, rows: [proof] }),
      render: (result, load) => createBadge(result, load, key => key),
      status: () => {},
    }) : undefined);
    await vi.waitFor(() => expect(article.querySelector('.iamreal-badge')).toBeTruthy());
    const root = shadow.mock.results[0].value;
    root.querySelector('button').click();
    await vi.waitFor(() => expect(root.querySelector('aside')).toBeTruthy());
    change({ iamreal: { newValue: { enabled: false, version: 'off' } } }, 'local');
    expect(root.querySelector('aside')).toBeNull();
    expect(article.querySelector('.iamreal-badge')).toBeNull();
  } finally {
    article.remove();
    shadow.mockRestore();
    vi.unstubAllGlobals();
  }
});

it('refreshes open settings on expiry and automatically retries while showing the failure', async ({ onTestFinished }) => {
  vi.useFakeTimers();
  const html = readFileSync('src/popup.html', 'utf8');
  const popup = new DOMParser().parseFromString(html, 'text/html');
  document.body.append(popup.querySelector('.stats'));
  vi.doMock('../src/popup.js', () => ({}));
  const sendMessage = vi.fn()
    .mockResolvedValueOnce({ enabled: true, state: 'ready', synced: Date.now(), asOf: '2026-12-17' })
    .mockResolvedValueOnce({ enabled: true, state: 'error' })
    .mockResolvedValueOnce({ enabled: true, state: 'ready', synced: Date.now() + 86460000, asOf: '2026-12-18' });
  vi.stubGlobal('browser', {
    i18n: { getMessage: (key, value) => key + (value ?? '') },
    runtime: { sendMessage, onMessage: { addListener() {} } },
    storage: { local: { get: async () => ({ iamreal: { enabled: true } }) }, onChanged: { addListener() {} } },
  });
  onTestFinished(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.doUnmock('../src/popup.js');
    document.body.replaceChildren();
  });
  await import('../src/iamreal-sync/popup.js');
  document.dispatchEvent(new Event('DOMContentLoaded'));
  await vi.advanceTimersByTimeAsync(86399999);
  const output = document.querySelector('#iamrealStatus');
  const inputs = document.querySelectorAll('.stats > .stat-card .toggle-switch input');
  expect(inputs).toHaveLength(9);
  expect([...inputs].slice(-3).map(input => input.checked)).toEqual([true, true, true]);
  expect(output.textContent).toMatch(/^sync_synced\d\d-\d\d$/);
  expect(output.title).toContain('2026-12-17');
  await vi.advanceTimersByTimeAsync(1);
  expect(output.textContent).toBe('sync_error');
  await vi.advanceTimersByTimeAsync(60000);
  expect(output.title).toContain('2026-12-18');
});

it('restores a marker toggle and reports a failed preference write', async () => {
  const { addProofSettings } = await import('../src/lib/iamreal/settings.js');
  const html = new DOMParser().parseFromString(readFileSync('src/popup.html', 'utf8'), 'text/html');
  document.body.append(html.querySelector('.stats'));
  const storage = {
    local: { get: async () => ({}), set: async () => { throw new Error('Storage full'); } },
    onChanged: { addListener() {} },
  };
  try {
    addProofSettings({ storage }, key => key);
    await Promise.resolve();
    const marker = document.querySelector('#iamrealMarkAge');
    marker.click();
    await vi.waitFor(() => expect(marker.checked).toBe(true));
    expect(marker.closest('.stat-card').textContent).toContain('saveError');
  } finally {
    document.body.replaceChildren();
  }
});
