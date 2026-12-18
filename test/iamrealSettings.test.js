// @vitest-environment jsdom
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

it('discloses the only file domain and separates both dates in all five languages', () => {
  expect(Object.keys(messages).sort()).toEqual(['en', 'ja', 'ko', 'zh_CN', 'zh_TW']);
  for (const strings of Object.values(messages)) {
    expect(Object.keys(strings).sort()).toEqual(Object.keys(messages.zh_TW).sort());
    expect(strings.notice).toContain('test-data.iamreal.tw');
    expect(strings.notice).toContain('IP');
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
    watchSetting(storage, config => config?.enabled ? watchFeed({
      read: async () => ({ asOf: '2026-12-18', synced: Date.now(), rows: [proof] }),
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
