import { expect, it, onTestFinished, vi } from 'vitest';
import { downloadIndex } from '../src/lib/iamreal/download.js';

const now = Date.parse('2026-12-17T16:01:00Z');
const origin = 'https://test-data.iamreal.tw/';
const id = '7K2Q9FM4XDM9S346Q3D25VT4F5V37E3S3E28JT97KB6CQ643D800';
const other = id.slice(0, 10) + '0'.repeat(42);
const card = (scoped_id, username = 'alice') => ({
  scoped_id, first: '2026-11-02', last_card_proof: '2026-11-28',
  accounts: { threads: [{ username, from: '2026-11-02', to: null }] },
});
const setting = (only, username = 'alice', platform = 'threads') =>
  ({ platform, username, only, date: '2026-12-06' });
const lines = rows => rows.map(row => JSON.stringify(row) + '\n').join('');
function files(summary, settings, missing = []) {
  return vi.fn(async url => {
    if (missing.includes(url.slice(origin.length))) return new Response('', { status: 404 });
    return new Response(url.endsWith('/account-owner-settings.jsonl') ? settings : lines(summary));
  });
}

it('downloads two bulk files for the Taiwan day without user data and accepts empty settings', async () => {
  const request = files([card(id), card(other)], '');
  const signal = new AbortController().signal;
  const index = await downloadIndex(request, signal, now);
  expect(index.asOf).toBe('2026-12-18');
  expect(index.authors.get('alice')).toHaveLength(2);
  expect(request.mock.calls.map(([url]) => url).sort()).toEqual([
    origin + 'account-owner-settings.jsonl', origin + 'summary/2026-12-18.jsonl',
  ]);
  for (const [, options] of request.mock.calls) {
    expect(options).toEqual({ credentials: 'omit', referrerPolicy: 'no-referrer',
      cache: 'no-cache', redirect: 'error', signal });
  }
});

it.each([
  [['summary/2026-12-18.jsonl'], '2026-12-17', 'summary/2026-12-17.jsonl'],
  [['summary/2026-12-18.jsonl', 'summary/2026-12-17.jsonl'], null, 'summary/latest.jsonl'],
])('falls back only on 404, keeping an unknown publication date distinct from sync time', async (missing, asOf, path) => {
  const request = files([card(id)], '', missing);
  const index = await downloadIndex(request, undefined, now);
  expect(index.asOf).toBe(asOf);
  expect(request.mock.calls.at(-1)[0]).toBe(origin + path);
  expect(index.authors.size).toBe(1);
});

it('applies owner settings per full ID, platform and name, including historical names', async () => {
  const selected = card(id, 'Alice');
  selected.switch_count = { threads: 1 };
  selected.accounts.threads.unshift(
    { username: null, from: '2026-11-02', to: '2026-11-02' },
    { username: 'previous', from: '2026-11-02', to: '2026-11-02' },
  );
  const hidden = card('2'.repeat(49) + '000', 'hidden');
  const settings = lines([setting(id), setting(null, 'alice', 'other'),
    setting(other, 'previous'), setting(null, 'hidden')]);
  const index = await downloadIndex(files([card(other), selected, hidden], settings), undefined, now);
  expect([...index.authors.keys()]).toEqual(['alice']);
  expect(index.authors.get('alice').map(c => c.id)).toEqual([id]);
  expect(index.authors.get('alice')[0].switches).toBe(1);
  expect(index.authors.get('alice')[0].history.map(span => span.name)).toEqual(['alice', null, null]);
  selected.accounts.threads.at(-1).to = '2026-11-28';
  expect((await downloadIndex(files([card(other), selected], settings), undefined, now)).authors.size).toBe(0);
});

it('keeps each published count when two redacted histories look identical', async () => {
  const summary = [id, other].map((fullId, i) => {
    const row = card(fullId);
    row.accounts.threads = [
      { username: null, from: '2026-11-02', to: '2026-11-05' },
      { username: null, from: '2026-11-09', to: '2026-11-28' },
      { username: 'alice', from: '2026-11-28', to: null },
    ];
    row.switch_count = { threads: i + 1 };
    return row;
  });
  const visible = async settings => {
    const index = await downloadIndex(files(summary, lines(settings)), undefined, now);
    return index.authors.get('alice')?.map(c => [c.id, c.switches]) ?? [];
  };
  expect(await visible([])).toEqual([[other, 2], [id, 1]]);
  expect(await visible([setting(id)])).toEqual([[id, 1]]);
  expect(await visible([setting(null)])).toEqual([]);
  expect(await visible([])).toEqual([[other, 2], [id, 1]]);
});

it.each([429, 500, 206])('rejects HTTP %i without trying a different summary', async status => {
  const request = vi.fn(async url => url.includes('/summary/') ? new Response('', { status }) : new Response(''));
  await expect(downloadIndex(request, undefined, now)).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(2);
});

it('never treats an absent or malformed owner file as permission to show all cards', async () => {
  for (const request of [files([card(id)], '', ['account-owner-settings.jsonl']),
    files([card(id)], '  '), files([card(id)], '{'), files([card(id)], lines([setting('short')]))]) {
    await expect(downloadIndex(request, undefined, now)).rejects.toThrow();
  }
});

it('revalidates through the HTTP cache and never treats a bare 304 as empty settings', async () => {
  // Fetch resolves a network 304 with the matching cached body and status 200.
  const cached = lines([setting(null)]);
  const request = vi.fn(async (url, options) => {
    if (url.includes('/summary/')) return new Response(lines([card(id)]));
    const response = new Response(null, { status: 304 });
    return options.cache === 'no-cache' && response.status === 304 ? new Response(cached) : response;
  });
  expect((await downloadIndex(request, undefined, now)).authors.size).toBe(0);
  await expect(downloadIndex(async url => url.includes('/summary/')
    ? new Response(lines([card(id)])) : new Response(null, { status: 304 }), undefined, now)).rejects.toThrow();
});

it.each(['120', 'Thu, 17 Dec 2026 16:03:00 GMT'])('respects Retry-After %s on either required file', async header => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  onTestFinished(() => clock.mockRestore());
  for (const path of ['/summary/', '/account-owner-settings']) {
    const request = async url => url.includes(path)
      ? new Response('', { status: 429, headers: { 'Retry-After': header } })
      : new Response('');
    await expect(downloadIndex(request, undefined, now)).rejects.toMatchObject({ retryAt: now + 120000 });
  }
});

it('waits for fresh artwork on each revalidation and never reuses a previous face', async () => {
  const image = { key: 'face', allowed: true, title: 'Island', credit: 'Artist', src: 'data:image/png;base64,AA==' };
  const signal = new AbortController().signal;
  const request = files([card(id)], '');
  const downloadArtwork = vi.fn()
    .mockResolvedValueOnce(new Map([[id, image]]))
    .mockResolvedValueOnce(new Map())
    .mockRejectedValueOnce(new Error('artwork unavailable'));
  const first = await downloadIndex(request, signal, now, downloadArtwork);
  expect(downloadArtwork).toHaveBeenCalledWith(request, signal);
  expect(first.authors.get('alice')[0].face).toBe('face');
  expect(first.faces.get('face').credit).toBe('Artist');
  const next = await downloadIndex(request, signal, now + 86400000, downloadArtwork);
  expect(next.authors.get('alice')[0].face).toBeNull();
  expect(next.faces.size).toBe(0);
  await expect(downloadIndex(request, signal, now, downloadArtwork)).rejects.toThrow('artwork unavailable');
});

it('waits for the longest Retry-After even when the other file fails first', async ({ onTestFinished }) => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  onTestFinished(() => clock.mockRestore());
  for (const status of [429, 500]) {
    const request = async url => url.includes('/summary/')
      ? new Response(null, { status, headers: { 'Retry-After': '120' } })
      : new Response(null, { status: 429, headers: { 'Retry-After': '600' } });
    await expect(downloadIndex(request, undefined, now)).rejects.toMatchObject({ retryAt: now + 600000 });
  }
});
