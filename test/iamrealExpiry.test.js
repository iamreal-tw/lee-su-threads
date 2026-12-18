// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { createBadge } from '../src/lib/iamreal/card.js';
import { watchFeed } from '../src/lib/iamreal/feed.js';
import { createSync } from '../src/lib/iamreal/sync.js';
import { downloadIndex } from '../src/lib/iamreal/download.js';
import { DAY } from '../src/lib/iamreal/index.js';

// Two independent observers each see just their own simulated tab's post.
function tab(read) {
  const post = document.createElement('article');
  const row = document.createElement('div');
  const profile = document.createElement('a');
  profile.href = '/@alice';
  const time = document.createElement('time');
  row.append(profile, time);
  post.append(row);
  document.body.append(post);
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback; }
    observe(target) {
      if (post.contains(target)) this.callback([{ target, isIntersecting: true }]);
    }
    disconnect() {}
  });
  const stop = watchFeed({
    read, status() {},
    render: (proof, load) => createBadge(proof, load, (key, n) => key + (n ?? '')),
  });
  return () => { stop(); post.remove(); };
}

function setup(onTestFinished) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-18T15:59:59Z'));
  const shadow = vi.spyOn(Element.prototype, 'attachShadow');
  const stops = [];
  onTestFinished(() => {
    for (const stop of stops) stop();
    shadow.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  return {
    open: read => stops.push(tab(read)),
    roots: () => shadow.mock.results.map(result => result.value).filter(root => root.host.isConnected),
  };
}

it('drops both open details at expiry and rebuilds from current files after an offline retry', async ({ onTestFinished }) => {
  const { open, roots } = setup(onTestFinished);
  async function openDetails() {
    for (const root of roots()) root.querySelector('button').click();
    await vi.advanceTimersByTimeAsync(0);
  }
  const card = digit => ({
    scoped_id: digit.repeat(52), last_card_proof: '2026-09-19',
    accounts: { threads: [
      { username: 'previous', from: '2026-08-01', to: '2026-09-19' },
      { username: 'alice', from: '2026-09-19', to: null },
    ] },
  });
  const summary = [card('1'), card('2')];
  let settings = '';
  let offline = false;
  const request = vi.fn(async url => {
    if (offline) throw new Error('offline');
    return new Response(url.includes('/summary/') ? summary.map(c => JSON.stringify(c)).join('\n') : settings);
  });
  const local = {};
  let snapshot;
  const worker = createSync({
    storage: {
      get: async key => ({ [key]: local[key] }),
      set: async values => Object.assign(local, values),
      remove: async key => { delete local[key]; },
    },
    database: {
      replace: async index => { snapshot = index; },
      read: async ([name]) => {
        const items = snapshot.authors.get(name);
        return items ? [{ name, count: items.length, items: items.map(c => ({ ...c, number: c.id.slice(0, 10) })) }] : [];
      },
    },
    download: signal => downloadIndex(request, signal),
    // Deliberately miss broadcasts to exercise each tab's own expiry timer.
    notify() {},
  });
  const { version } = await worker.setEnabled(true);
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 2; i++) open((names, details) => worker.read(names, details, version));
  await vi.advanceTimersByTimeAsync(50);
  expect(roots()).toHaveLength(2);
  for (const root of roots()) expect(root.querySelector('.late')).toBeNull();
  await vi.advanceTimersByTimeAsync(1000);
  expect(request).toHaveBeenCalledTimes(2);
  expect(roots()).toHaveLength(2);
  for (const root of roots()) {
    expect(root.querySelector('.late').textContent).toBe('age91');
    expect(root.querySelector('button').textContent).toContain('more1');
  }
  await openDetails();
  const old = roots();
  for (const root of old) expect(root.querySelector('aside').textContent).toContain('@previous');
  offline = true;
  await vi.advanceTimersByTimeAsync(DAY - 1050);
  expect(roots()).toHaveLength(0);
  for (const root of old) expect(root.querySelector('aside')).toBeNull();
  await vi.advanceTimersByTimeAsync(50);
  expect((await worker.status()).state).toBe('error');
  expect(roots()).toHaveLength(0);

  offline = false;
  settings = JSON.stringify({ platform: 'threads', username: 'alice', only: '1'.repeat(52) }) + '\n' +
    JSON.stringify({ platform: 'threads', username: 'previous', only: null });
  await vi.advanceTimersByTimeAsync(121000);
  expect(roots()).toHaveLength(2);
  for (const root of roots()) {
    expect(root.querySelector('button').textContent).not.toContain('more');
  }
  await openDetails();
  for (const root of roots()) expect(root.querySelector('aside').textContent).not.toContain('@previous');

  settings = '';
  summary[0].accounts.threads[0].username = null;
  await vi.advanceTimersByTimeAsync(DAY + 61000);
  expect(roots()).toHaveLength(2);
  for (const root of roots()) {
    expect(root.querySelector('button').textContent).toContain('more1');
  }
  await openDetails();
  for (const root of roots()) {
    const sections = root.querySelectorAll('section');
    expect(sections[0].textContent).not.toContain('@previous');
    expect(sections[1].textContent).toContain('@previous');
  }
});

it('ignores an expired response delivered after the tab resumes', async ({ onTestFinished }) => {
  const { open, roots } = setup(onTestFinished);
  const response = Promise.withResolvers();
  const synced = Date.now();
  open(() => response.promise);
  await vi.advanceTimersByTimeAsync(30);
  vi.setSystemTime(synced + DAY);
  response.resolve({ synced, asOf: '2026-12-18', rows: [
    { name: 'alice', count: 1, items: [{ last: '2026-12-17' }] },
  ] });
  await response.promise;
  await Promise.resolve();
  expect(roots()).toHaveLength(0);
});

it('removes the previous snapshot when a new batch beats the suspended expiry timer', async ({ onTestFinished }) => {
  const { open, roots } = setup(onTestFinished);
  let synced = Date.now();
  const item = { last: '2026-12-17', number: '7K2Q9FM4XD', history: [] };
  open(async names => ({
    synced, asOf: '2026-12-18',
    rows: names.map(name => ({ name, count: 1, items: [item] })),
  }));
  await vi.advanceTimersByTimeAsync(50);
  const [old] = roots();
  old.querySelector('button').click();
  await vi.advanceTimersByTimeAsync(0);
  expect(old.querySelector('aside')).toBeTruthy();

  // Another tab completed a refresh while this one was asleep. Its timer
  // hasn't fired yet, but the page has already inserted another visible post.
  synced += DAY + 1000;
  vi.setSystemTime(synced);
  const row = document.createElement('div');
  const link = document.createElement('a');
  link.href = '/@another';
  row.append(link, document.createElement('time'));
  document.querySelector('article').append(row);
  await vi.advanceTimersByTimeAsync(100);
  expect(old.host.isConnected).toBe(false);
  expect(old.querySelector('aside')).toBeNull();
  expect(roots()).toHaveLength(2);
});

it('withdraws the badge image and open credits in both tabs without hiding the proof', async ({ onTestFinished }) => {
  const { open, roots } = setup(onTestFinished);
  const image = { src: 'data:image/png;base64,AA==', title: '台灣黑熊', credit: '島民證明' };
  const card = { number: '7K2Q9FM4XD', last: '2026-12-17', history: [], image };
  const row = { name: 'alice', count: 1, items: [card] };
  const synced = Date.now() - DAY + 1000;
  let current = { asOf: '2026-12-18', synced, rows: [row] };
  for (let i = 0; i < 2; i++) open(async () => current);
  await vi.advanceTimersByTimeAsync(50);
  const old = roots();
  expect(old).toHaveLength(2);
  for (const root of old) root.querySelector('button').click();
  await vi.advanceTimersByTimeAsync(0);
  for (const root of old) {
    expect(root.querySelector('button img').src).toBe(image.src);
    expect(root.querySelector('aside figcaption').textContent).toBe(image.credit);
  }

  current = { ...current, synced: synced + DAY, rows: [{ ...row, items: [{ ...card, image: undefined }] }] };
  await vi.advanceTimersByTimeAsync(1050);
  for (const root of old) {
    expect(root.host.isConnected).toBe(false);
    expect(root.querySelector('aside')).toBeNull();
  }
  expect(roots()).toHaveLength(2);
  for (const root of roots()) root.querySelector('button').click();
  await vi.advanceTimersByTimeAsync(0);
  for (const root of roots()) {
    expect(root.querySelector('img, figcaption')).toBeNull();
    expect(root.querySelector('aside a').textContent).toBe(card.number);
  }
});
