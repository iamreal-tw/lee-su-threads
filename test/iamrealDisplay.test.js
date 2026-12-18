// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { listenForReads } from '../src/iamreal-sync/reads.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('only forwards bounded, allowlisted requests from this extension in a top-level Threads tab', async () => {
  let dispatch;
  const runtime = { id: 'test', onMessage: { addListener: fn => { dispatch = fn; } } };
  const snapshot = { version: 'v1', synced: 123, asOf: null, rows: [] };
  const sync = { read: vi.fn().mockResolvedValue(snapshot) };
  listenForReads(runtime, sync, new Set(['alice', 'bob']));
  const tab = { id: 'test', url: 'https://www.threads.com/@alice/post/1', tab: { id: 3 }, frameId: 0 };
  const request = { type: 'IAMREAL_READ', names: ['alice', 'bob'], details: false, version: 'v1' };
  const respond = vi.fn();
  for (const override of [{ id: 'other' }, { frameId: 2 }, { tab: undefined },
    { url: 'https://www.threads.com.example.org/' }, { url: 'chrome-extension://test/popup.html' }]) {
    expect(dispatch(request, { ...tab, ...override }, respond)).toBe(false);
  }
  for (const override of [{ names: [] }, { names: ['elsewhere'] }, { names: 'alice' },
    { names: Array(51).fill('alice') }, { details: true }, { details: 1 }, { version: null }]) {
    expect(dispatch({ ...request, ...override }, tab, respond)).toBe(false);
  }
  expect(sync.read).not.toHaveBeenCalled();
  expect(dispatch(request, tab, respond)).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenCalledWith(snapshot));
  expect(sync.read).toHaveBeenCalledWith(['alice', 'bob'], false, 'v1');
  sync.read.mockRejectedValueOnce(new Error('unavailable'));
  expect(dispatch({ ...request, details: true, names: ['alice'] }, tab, respond)).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenLastCalledWith(null));
});

it('batches only visible test authors, reads details on demand and drops stale views on change', async () => {
  const { watchThreads } = await import('../src/iamreal-sync/threads.js');
  let setting, changed, intersect;
  const storage = {
    onChanged: { addListener: fn => { setting = fn; } },
    local: { get: async () => ({ iamreal: { enabled: true, version: 'v1' } }) },
  };
  const runtime = {
    id: 'test',
    onMessage: { addListener: fn => { changed = fn; }, removeListener: vi.fn() },
    sendMessage: vi.fn().mockResolvedValue(null),
  };
  const api = { runtime, storage, i18n: { getMessage: (key, value) => key + value } };
  const update = () => changed({ type: 'IAMREAL_CHANGED' }, { id: 'test' });
  const disable = () => setting({ iamreal: { newValue: { enabled: false } } }, 'local');
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { intersect = callback; }
    observe(target) { intersect([{ target, isIntersecting: !target.id }]); }
    disconnect() {}
    unobserve() {}
  });
  const shadow = vi.spyOn(Element.prototype, 'attachShadow');
  const posts = ['alice', 'bob', 'alice', 'outsider', 'carol'].map(name => {
    const post = document.createElement('article');
    const profile = document.createElement('a');
    profile.href = '/@' + name;
    const permalink = document.createElement('a');
    permalink.href = profile.getAttribute('href') + '/post/abc';
    const time = document.createElement('time');
    if (name === 'carol') time.id = 'below';
    permalink.append(time);
    post.append(profile, permalink);
    document.body.append(post);
    return post;
  });
  // Both mobile and desktop timestamps can coexist in the same author row.
  posts[0].append(posts[0].lastChild.cloneNode(true));
  const badges = () => document.querySelectorAll('.iamreal-badge').length;
  const row = { name: 'alice', count: 2, items: [{ last: '2026-09-01', switches: 2 }] };
  const result = { version: 'v1', synced: Date.now(), asOf: null, rows: [row] };
  watchThreads(api, new Set(['alice', 'bob', 'carol']));
  try {
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenCalledOnce());
    expect(runtime.sendMessage).toHaveBeenCalledWith({
      type: 'IAMREAL_READ', names: ['alice', 'bob'], details: false, version: 'v1',
    });
    expect(badges()).toBe(0);
    runtime.sendMessage.mockResolvedValue(result);
    update();
    await vi.waitFor(() => expect(badges()).toBe(2));
    expect(runtime.sendMessage).toHaveBeenCalledTimes(2);
    const root = shadow.mock.results[0].value;
    expect(root.querySelector('button').textContent).toContain('sync_proof_short2sync_proof_more1');
    expect(root.host.shadowRoot).toBeNull();
    root.host.dispatchEvent(new Event('pointerenter'));
    root.host.dispatchEvent(new Event('focusin'));
    expect(runtime.sendMessage).toHaveBeenCalledTimes(2);
    const items = ['7K2Q9FM4XD', '7K2Q9FM4XE'].map(number => ({
      number, last: '2026-09-01', history: [{ name: null, from: '2026-01-02', to: '2026-02-03' },
        { name: 'alice', from: '2026-02-03', to: null }],
    }));
    runtime.sendMessage.mockResolvedValueOnce({ ...result, rows: [{ ...row, items }] });
    root.querySelector('button').click();
    await vi.waitFor(() => expect(root.querySelectorAll('section')).toHaveLength(2));
    expect(runtime.sendMessage).toHaveBeenLastCalledWith({
      type: 'IAMREAL_READ', names: ['alice'], details: true, version: 'v1',
    });
    expect(root.querySelector('.hero a').href).toBe('https://test.iamreal.tw/p/7K2Q9FM4XD');
    expect(root.querySelector('.span a').href).toBe('https://www.threads.com/@alice');
    for (const link of root.querySelectorAll('a')) {
      expect(link.rel).toBe('noopener noreferrer');
      expect(link.target).toBe('_blank');
      expect(link.referrerPolicy).toBe('no-referrer');
    }
    expect(root.querySelector('aside').textContent).toContain('proof_unknown');
    expect(root.querySelector('aside').textContent).toContain('proof_hidden');
    expect(root.querySelector('footer').textContent).toContain('proof_unknownDate');
    posts[0].firstChild.href = '/@outsider';
    await vi.waitFor(() => expect(badges()).toBe(1));
    expect(root.querySelector('aside')).toBeNull();
    let finish;
    runtime.sendMessage.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    update();
    expect(badges()).toBe(0);
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenCalledTimes(4));
    runtime.sendMessage.mockResolvedValue(null);
    update();
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenCalledTimes(5));
    finish(result);
    await Promise.resolve();
    await Promise.resolve();
    expect(badges()).toBe(0);
    intersect([{ target: posts[4].querySelector('time'), isIntersecting: true }]);
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ names: ['carol'], details: false })));
  } finally {
    disable();
  }
  expect(runtime.onMessage.removeListener).toHaveBeenCalledWith(changed);
  expect(badges()).toBe(0);
});
