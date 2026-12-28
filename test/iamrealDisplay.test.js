// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { createSync } from '../src/lib/iamreal/sync.js';
import { messages } from '../src/iamreal-sync/displayMessages.js';
import { listenForReads } from '../src/iamreal-sync/reads.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('only forwards bounded, well-formed requests from this extension in a top-level Threads tab', async () => {
  let dispatch;
  const runtime = { id: 'test', onMessage: { addListener: fn => { dispatch = fn; } } };
  const meta = { version: 'v1', synced: Date.now(), asOf: null };
  const database = { current: async () => meta, read: vi.fn().mockResolvedValue([]) };
  const sync = createSync({
    storage: { get: async () => ({ iamreal: { enabled: true, version: 'v1' } }) },
    database,
  });
  listenForReads(runtime, sync);
  const tab = { id: 'test', url: 'https://www.threads.com/@alice/post/1', tab: { id: 3 }, frameId: 0 };
  const request = { type: 'IAMREAL_READ', names: ['alice', 'bob'], details: false, version: 'v1' };
  const respond = vi.fn();
  for (const override of [{ id: 'other' }, { frameId: 2 }, { tab: undefined },
    { url: 'https://www.threads.com.example.org/' }, { url: 'chrome-extension://test/popup.html' }]) {
    expect(dispatch(request, { ...tab, ...override }, respond)).toBe(false);
  }
  for (const override of [{ names: [] }, { names: ['Alice'] }, { names: ['@alice'] }, { names: ['alice', null] }, { names: 'alice' },
    { names: Array(51).fill('alice') }, { details: true }, { details: 1 }, { version: null }]) {
    expect(dispatch({ ...request, ...override }, tab, respond)).toBe(false);
  }
  expect(database.read).not.toHaveBeenCalled();
  expect(dispatch({ ...request, version: 'stale' }, tab, respond)).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenCalledWith(null));
  expect(database.read).not.toHaveBeenCalled();
  expect(dispatch(request, tab, respond)).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ...meta, rows: [] }));
  expect(database.read).toHaveBeenCalledWith(['alice', 'bob'], false);
  database.read.mockRejectedValueOnce(new Error('unavailable'));
  expect(dispatch({ ...request, details: true, names: ['alice'] }, tab, respond)).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenLastCalledWith(null));
});

it('names proofs without a test label in all five languages', () => {
  expect(Object.fromEntries(Object.entries(messages).map(([locale, strings]) => [locale, strings.proof_name]))).toEqual({
    zh_TW: '島民證明', zh_CN: '岛民证明', en: 'Island Proof', ja: '島民証明', ko: '섬 주민 증명',
  });
});

it('batches every visible author, reads details on demand and drops stale views on change', async () => {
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
  const api = { runtime, storage, i18n: {
    getMessage: (key, value) => messages.zh_TW[key.slice('sync_'.length)].replace('$1', value),
  } };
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
    profile.textContent = name;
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
  const row = { name: 'alice', count: 2, items: [{ last: '2020-09-01', switches: 2 }] };
  const result = { version: 'v1', synced: Date.now(), asOf: null, rows: [row] };
  watchThreads(api);
  try {
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenCalledOnce());
    expect(runtime.sendMessage).toHaveBeenCalledWith({
      type: 'IAMREAL_READ', names: ['alice', 'bob', 'outsider'], details: false, version: 'v1',
    });
    expect(badges()).toBe(0);
    runtime.sendMessage.mockResolvedValue(result);
    update();
    await vi.waitFor(() => expect(badges()).toBe(2));
    expect(runtime.sendMessage).toHaveBeenCalledTimes(2);
    const firstBadge = () => shadow.mock.results.find(({ value }) => posts[0].contains(value.host))?.value;
    expect(firstBadge().querySelector('.late')).toBeTruthy();
    setting({ iamrealMarkAge: { newValue: false } }, 'local');
    await vi.waitFor(() => expect(firstBadge().querySelector('.late')).toBeNull());
    expect(firstBadge().querySelector('.switches')).toBeTruthy();
    setting({ iamrealMarkChanges: { newValue: false } }, 'local');
    await vi.waitFor(() => expect(firstBadge().querySelector('.switches')).toBeNull());
    expect(firstBadge().querySelector('button').textContent).toBe('島民證明＋1 張');
    setting({ iamrealMarkAge: { newValue: true }, iamrealMarkChanges: { newValue: true } }, 'local');
    await vi.waitFor(() => expect(firstBadge().querySelector('.late')).toBeTruthy());
    const root = firstBadge();
    runtime.sendMessage.mockClear();
    expect(root.querySelector('button').textContent).toContain('[改填2次]＋1 張');
    expect(root.host.shadowRoot).toBeNull();
    root.host.dispatchEvent(new Event('pointerenter'));
    root.host.dispatchEvent(new Event('focusin'));
    expect(runtime.sendMessage).not.toHaveBeenCalled();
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
    expect(root.querySelector('.hero a').href).toBe('https://iamreal.tw/p/7K2Q9FM4XD');
    expect(root.querySelector('.span a').href).toBe('https://www.threads.com/@alice');
    for (const link of root.querySelectorAll('a')) {
      expect(link.rel).toBe('noopener noreferrer');
      expect(link.target).toBe('_blank');
      expect(link.referrerPolicy).toBe('no-referrer');
    }
    expect(root.querySelector('aside').textContent).toContain('未提供改填次數');
    expect(root.querySelector('aside').textContent).toContain('〔已隱去的帳號〕');
    expect(root.querySelector('footer').textContent).toContain('資料發布日：不明');
    posts[0].firstChild.firstChild.data = 'bob'; // React has not updated either href yet.
    await vi.waitFor(() => expect(badges()).toBe(1));
    expect(root.querySelector('aside')).toBeNull();
    let finish;
    runtime.sendMessage.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    update();
    expect(badges()).toBe(0);
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenCalledTimes(2));
    runtime.sendMessage.mockResolvedValue(null);
    update();
    await vi.waitFor(() => expect(runtime.sendMessage).toHaveBeenCalledTimes(3));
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

it('keeps the proof after the location without another read when the location arrives late', async () => {
  const { watchFeed } = await import('../src/lib/iamreal/feed.js');
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback; }
    observe(target) { this.callback([{ target, isIntersecting: true }]); }
    disconnect() {}
    unobserve() {}
  });
  document.body.innerHTML = `<article><div><a href="/@alice">alice</a>
    <span><a href="/@alice/post/abc"><time>1h</time></a></span><span id="author">· Author</span></div></article>`;
  const span = document.querySelector('span');
  const host = document.createElement('span');
  host.className = 'iamreal-badge';
  const dismiss = vi.fn();
  const read = vi.fn().mockResolvedValue({ synced: Date.now(), rows: [{ name: 'alice' }] });
  const stop = watchFeed({ read, status() {}, render: () => ({ host, dismiss }) });
  try {
    await vi.waitFor(() => expect(host.previousSibling).toBe(span.firstChild));
    const button = document.createElement('button');
    button.className = 'threads-fetch-btn';
    span.after(button);
    await vi.waitFor(() => expect(host.previousSibling).toBe(button));
    const place = document.createElement('span');
    place.className = 'threads-profile-info-badge';
    // The extension keeps the button, hidden, after the location it fetched.
    button.before(place);
    button.style.display = 'none';
    await vi.waitFor(() => expect(host.previousSibling).toBe(button));
    expect(place.nextSibling).toBe(button);
    expect(host.nextSibling.id).toBe('author');
    dismiss.mockClear();
    button.remove();
    host.remove();
    await vi.waitFor(() => expect(host.previousSibling).toBe(place));
    expect(dismiss).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledOnce();
  } finally {
    stop();
  }
});

it.each([
  ['outside a post link that contains the location',
    `<a href="/@alice">alice</a><a id="last" href="/@alice/post/abc"><span><time>1h</time></span>
      <span class="threads-profile-info-badge"></span></a>`, 1],
  ['without reordering two authors that share a location',
    `<span><b><a href="/@alice">alice</a><a href="/@alice/post/a"><time>1h</time></a></b>
      <b><a href="/@bob">bob</a><a href="/@bob/post/b"><time>1h</time></a></b></span
      ><span id="last" class="threads-profile-info-badge"></span>`, 2],
])('places proofs %s', async (_, html, count) => {
  const { watchFeed } = await import('../src/lib/iamreal/feed.js');
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback; }
    observe(target) { this.callback([{ target, isIntersecting: true }]); }
    disconnect() {}
    unobserve() {}
  });
  document.body.innerHTML = '<article><div>' + html + '</div></article>';
  const dismiss = vi.fn();
  const stop = watchFeed({
    read: async names => ({ synced: Date.now(), rows: names.map(name => ({ name })) }),
    status() {},
    render: () => {
      const host = document.createElement('span');
      host.className = 'iamreal-badge';
      return { host, dismiss };
    },
  });
  try {
    await vi.waitFor(() => expect(document.querySelectorAll('.iamreal-badge')).toHaveLength(count));
    expect(document.querySelector('#last').nextSibling.className).toBe('iamreal-badge');
    await new Promise(resolve => setTimeout(resolve, 100)); // Several frames, to catch a loop.
    expect(dismiss).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});

it('shows local artwork with its credit and falls back to text for unavailable or disallowed images', async () => {
  const { createBadge } = await import('../src/lib/iamreal/card.js');
  const shadows = vi.spyOn(Element.prototype, 'attachShadow');
  const image = { src: 'data:image/png;base64,AA==', title: 'Coast', credit: 'Artist', allowed: true };
  const items = [image, { ...image, allowed: false }, undefined, { ...image, src: 'https://example.org/image' }]
    .map((image, i) => ({ image, last: '2026-01-02', number: '7K2Q9FM4X' + i, history: [] }));
  const row = { name: 'alice', count: 4, items };
  const badge = createBadge(row, async () => ({ rows: [row], asOf: '2026-01-03' }),
    key => key, 'https://proofs.example');
  document.body.append(badge.host);
  try {
    const root = shadows.mock.results[0].value;
    expect(root.querySelector('button img').src).toBe(image.src);
    root.querySelector('button').click();
    await vi.waitFor(() => expect(root.querySelectorAll('figure')).toHaveLength(4));
    expect([...root.querySelectorAll('figure')].map(node => node.textContent)).toEqual(['Artist', 'name', 'name', 'name']);
    expect(root.querySelectorAll('figure img')).toHaveLength(1);
    expect(root.querySelector('figure img').alt).toBe('Coast');
    expect(root.querySelector('.hero a').href).toBe('https://proofs.example/p/7K2Q9FM4X0');
    root.querySelector('figure img').dispatchEvent(new Event('error'));
    expect(root.querySelector('figure').textContent).toBe('name');
  } finally {
    badge.dismiss();
  }
});
