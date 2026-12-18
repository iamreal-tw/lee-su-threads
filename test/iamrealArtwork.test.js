import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { downloadArtwork } from '../src/lib/iamreal/artwork.js';
import { buildIndex } from '../src/lib/iamreal/index.js';
// iamreal-tw/iamreal spec/vectors/face-map.json (e066b064d)
import vector from './fixtures/face-map.json';

const [first, second] = vector.cards.map(row => row.scoped_id);
const mapURL = 'https://test-data.iamreal.tw/face-map.jsonl';
const listURL = 'https://test-data.iamreal.tw/faces/index.jsonl';
const sha256 = '0123456789abcdef'.repeat(4);
const thumbnail = 'https://test.iamreal.tw/face-img/' + sha256 + '.small.png';
const bear = { code: 'black-bear', name: '台灣黑熊', credit: '島民證明', credit_url: '',
  ink: 'light', shade: 'standard', sha256, licence: 'repository', designer: 'official' };
const png = readFileSync('demo/iamreal/faces/p-bear-face.png');
const src = 'data:image/png;base64,' + png.toString('base64');
const lines = rows => rows.map(row => JSON.stringify(row) + '\n').join('');

function files({ map = vector.file, list = lines([bear]), image } = {}) {
  return vi.fn(async url => {
    if (url === mapURL) return new Response(map);
    if (url === listURL) return new Response(list);
    if (image) return image(url);
    return new Response(png, { headers: { 'Content-Type': 'image/png' } });
  });
}

// Node has no bitmap decoder. The offline Chromium check decodes the real fixture.
beforeEach(() => vi.stubGlobal('createImageBitmap', async blob => {
  if (blob.size !== png.length) throw Error('Truncated PNG');
  return { close() {} };
}));
afterEach(() => vi.unstubAllGlobals());

it('joins the public vector by full ID after owner filtering, even with identical short numbers', async () => {
  const request = files();
  const signal = new AbortController().signal;
  const artwork = await downloadArtwork(request, signal);
  const summary = [first, second].map(scoped_id => ({
    scoped_id, last_card_proof: '2026-11-20',
    accounts: { threads: [{ username: 'alice', from: '2026-11-20', to: null }] },
  }));
  const index = settings => buildIndex({ asOf: '2026-11-21', summary, settings, artwork });
  expect(index([]).authors.get('alice').map(card => card.face)).toEqual(['black-bear', null]);
  expect(index([]).faces.get('black-bear')).toEqual({ title: '台灣黑熊', credit: '島民證明', src });
  const selected = index([{ platform: 'threads', username: 'alice', only: second }]);
  expect(selected.authors.get('alice').map(card => card.face)).toEqual([null]);
  expect(selected.faces.size).toBe(0);
  expect(request.mock.calls.map(([url]) => url)).toEqual([mapURL, listURL, thumbnail]);
  for (const [, options] of request.mock.calls) {
    expect(options).toMatchObject({ signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      cache: 'no-store', redirect: 'error' });
  }
});

const mapping = face => lines([{ as_of: vector.as_of }, vector.cards[0], { scoped_id: second, face }]);
it('prefetches the approved catalogue once per hash and crop, keeping each credit separate', async () => {
  const list = lines([
    bear,
    { ...bear, code: 'birds', credit: '@alice', licence: 'face-terms', name: '鳥' },
    { ...bear, code: 'lake', crop: '0-0-58', licence: 'iamreal-only' },
    { ...bear, code: 'sea', crop: '541-341-156' },
  ]);
  const request = files({ map: mapping('birds'), list });
  const artwork = await downloadArtwork(request);
  expect(artwork.get(first).credit).toBe('島民證明');
  expect(artwork.get(second)).toEqual({ key: 'birds', title: '鳥', credit: '@alice', allowed: true, src });
  expect(request.mock.calls.slice(2).map(([url]) => url).sort()).toEqual([
    thumbnail, thumbnail.replace('.png', '.0-0-58.png'), thumbnail.replace('.png', '.541-341-156.png'),
  ].sort());
});

it.each([
  { licence: 'unconfirmed' }, { licence: undefined }, { credit: '  ' }, { credit: undefined },
  { credit: 1 }, { credit: 'x'.repeat(61) }, { sha256: '../not-a-hash' }, { sha256: sha256.toUpperCase() },
  { crop: '00-0-58' }, { crop: '0-0-57' }, { crop: '0-0-157' }, { crop: null },
  { crop: '366-126-100' }, { crop: '365-231-100' }, { crop: '0-0-100?x' },
])('does not fetch or assign an unusable listing %j', async change => {
  const request = files({ list: lines([{ ...bear, ...change }]) });
  expect((await downloadArtwork(request)).size).toBe(0);
  expect(request).toHaveBeenCalledTimes(2);
});

it('replaces artwork without another proof and never restores a missing or withdrawn face', async () => {
  const changed = { ...bear, code: 'new', credit: '@alice', sha256: '1'.repeat(64), crop: '365-126-100' };
  const list = lines([bear, changed]);
  const newMap = lines([{ as_of: vector.as_of }, { scoped_id: first, face: 'new', extra: true }]);
  const read = async options => (await downloadArtwork(files(options))).get(first);
  expect((await read({ list })).key).toBe('black-bear');
  const request = files({ map: newMap, list });
  expect(await downloadArtwork(request)).toEqual(new Map([[first,
    { key: 'new', credit: '@alice', title: bear.name, src, allowed: true }]]));
  expect(request.mock.calls.at(-1)[0]).toBe('https://test.iamreal.tw/face-img/' + '1'.repeat(64) + '.small.365-126-100.png');
  expect(await read({ map: newMap })).toBeUndefined();
  expect(await read({ list: '' })).toBeUndefined();
  expect(await read({ map: lines([{ as_of: vector.as_of }]) })).toBeUndefined();
  expect(await read({ list: lines([{ ...bear, licence: 'withdrawn' }, changed]) })).toBeUndefined();
  expect(await read({ list: lines([{ ...bear, credit: '@alice' }]) })).toMatchObject({ credit: '@alice' });
});

it.each([
  { map: '{' }, { list: 'not JSON' }, { map: '' }, { map: lines(vector.cards) },
  { map: lines([{ as_of: '2026-02-30T12:34:56.000Z' }, ...vector.cards]) },
  { map: vector.file + lines([vector.cards[0]]) }, { list: lines([bear, { ...bear, licence: '?' }]) },
])('fails closed for invalid or ambiguous metadata %j', async options => {
  const request = files(options);
  expect((await downloadArtwork(request)).size).toBe(0);
  expect(request).toHaveBeenCalledTimes(2);
});

it.each([mapURL, listURL])('keeps artwork optional if %s fails', async path => {
  const request = files();
  for (const failure of [() => new Response('', { status: 404 }), () => { throw Error('offline'); }]) {
    const result = await downloadArtwork(async url => url === path ? failure() : request(url));
    expect(result.size).toBe(0);
  }
  expect(request.mock.calls.some(([url]) => url === thumbnail)).toBe(false);
});

it('isolates a bad image, including a failed decode, without losing another crop of the same hash', async () => {
  const list = lines([bear, { ...bear, code: 'second', crop: '10-10-110' }]);
  const good = () => new Response(png, { headers: { 'Content-Type': 'image/png' } });
  for (const bad of [
    () => new Response(png, { status: 206 }), () => new Response('not a PNG', { headers: { 'Content-Type': 'image/png' } }),
    () => { throw Error('offline'); }, () => new Response(png.subarray(0, 20), { headers: { 'Content-Type': 'image/png' } }),
  ]) {
    const request = files({ map: mapping('second'), list, image: url => url === thumbnail ? bad() : good() });
    const result = await downloadArtwork(request);
    expect([...result.keys()]).toEqual([second]);
  }
});

it('stops starting downloads when disabled, even if a response arrives late', async () => {
  const controller = new AbortController();
  const request = files();
  const result = await downloadArtwork(async url => {
    const response = await request(url);
    controller.abort();
    return response;
  }, controller.signal);
  expect(result.size).toBe(0);
  expect(request).toHaveBeenCalledTimes(2);
});

it('abandons a stalled thumbnail before the proof sync deadline', async () => {
  vi.useFakeTimers();
  try {
    const request = files();
    const result = downloadArtwork((url, options) => {
      if (url !== thumbnail) return request(url);
      return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(Error('timeout'))));
    });
    await vi.advanceTimersByTimeAsync(16000);
    expect((await result).size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

it('drops only the withdrawn code when another listing still uses the same cropped PNG', async () => {
  const shared = { ...bear, code: 'shared', credit: '@alice', licence: 'face-terms', crop: '10-10-110' };
  const original = { ...bear, crop: shared.crop };
  const map = mapping(shared.code);
  const initial = await downloadArtwork(files({ map, list: lines([original, shared]) }));
  expect(initial.get(first).src).toBe(initial.get(second).src);

  // Stopped for new choices still means listed. Neither a shared URL nor a
  // stale map entry grants display permission to the other code.
  for (const list of [[shared], [{ ...original, licence: 'unknown' }, shared]]) {
    const request = files({ map, list: lines(list) });
    expect(await downloadArtwork(request)).toEqual(new Map([[second, {
      key: 'shared', title: bear.name, credit: '@alice', allowed: true, src,
    }]]));
    expect(request.mock.calls.slice(2).map(([url]) => url)).toEqual([
      'https://test.iamreal.tw/face-img/' + sha256 + '.small.10-10-110.png',
    ]);
  }
});
