import { openDatabase, readCurrentMeta, replace } from '../../../src/lib/iamreal/database.js';
import { lookup } from '../../../src/lib/iamreal/store.js';
import { downloadIndex } from '../../../src/lib/iamreal/download.js';
import { downloadArtwork } from '../../../src/lib/iamreal/artwork.js';
import { watchFeed } from '../../../src/lib/iamreal/feed.js';
import { createBadge } from '../../../src/lib/iamreal/card.js';
import { messages } from '../../../src/iamreal-sync/displayMessages.js';

const now = () => performance.now();
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
const batchAt = offset => Array.from({ length: 20 }, (_, i) => 'sample_' + String(offset + i).padStart(5, '0'));
const names = batchAt(0);
const translate = (key, value) => messages.zh_TW['proof_' + key].replace('$1', value);

function stats(samples) {
  samples.sort((a, b) => a - b);
  const percentile = p => +samples[Math.ceil(samples.length * p) - 1].toFixed(2);
  return { n: samples.length, median: percentile(0.5), p95: percentile(0.95) };
}

async function download(size) {
  const files = new Map();
  const paths = ['/' + size + '/summary.jsonl', '/' + size + '/account-owner-settings.jsonl',
    '/' + size + '/face-map.jsonl', '/faces/index.jsonl', '/bear.png'];
  const start = now();
  await Promise.all(paths.map(async path => {
    const response = await fetch(path);
    if (!response.ok) throw Error(path);
    files.set(path.split('/').pop(), await response.arrayBuffer());
  }));
  const ms = now() - start;
  // Replay already decompressed bytes to time parsing and IDB independently.
  const request = async url => {
    const key = url.includes('/summary/') ? 'summary.jsonl' :
      url.includes('/face-img/') ? 'bear.png' : new URL(url).pathname.split('/').pop();
    if (!files.has(key)) throw Error('Unexpected file');
    return new Response(files.get(key));
  };
  return { request, ms };
}

async function badge(db, name) {
  const article = document.createElement('article');
  const row = document.createElement('div');
  const author = document.createElement('a');
  author.href = '/@' + name;
  author.textContent = name;
  const post = document.createElement('a');
  post.href = author.href + '/post/1';
  const time = document.createElement('time');
  time.textContent = ' 1h ';
  post.append(time);
  row.append(author, post);
  article.append(row);
  const stop = watchFeed({
    read: async batch => ({ synced: Date.now(), rows: await lookup(db, batch, false) }),
    status() {},
    render: (item, load) => createBadge(item, load, translate, location.origin),
  });
  try {
    const start = now();
    document.querySelector('main').append(article);
    while (!article.querySelector('.iamreal-badge')) {
      if (now() - start > 5000) throw Error('Badge did not appear');
      await frame();
    }
    await frame();
    return now() - start;
  } finally {
    stop();
    article.remove();
  }
}

async function withDatabase(name, measure) {
  const db = await openDatabase(name);
  try {
    return await measure(db);
  } finally {
    db.close();
  }
}

async function measureBuilds(dbName, size) {
  const downloads = [], builds = [];
  for (let i = 0; i < 5; i++) {
    await withDatabase(dbName, async db => {
      await replace(db);
      const { request, ms } = await download(size);
      downloads.push(ms);
      const start = now();
      const index = await downloadIndex(request, new AbortController().signal, Date.now(), downloadArtwork);
      if (index.authors.size !== size * 0.98 || index.faces.size !== 1) throw Error('Incomplete index');
      await replace(db, index, { size });
      builds.push(now() - start);
    });
  }
  return { downloadMs: stats(downloads), buildMs: stats(builds) };
}

async function measureReads(dbName, size) {
  const reopen = [], batches = [], badges = [];
  for (let i = 0; i < 20; i++) {
    const start = now();
    await withDatabase(dbName, async db => {
      if ((await readCurrentMeta(db)).size !== size || (await lookup(db, names, false)).length !== 20) {
        throw Error('Restore failed');
      }
      reopen.push(now() - start);
    });
  }
  await withDatabase(dbName, async db => {
    for (let i = 0; i < 100; i++) {
      const batch = batchAt(i * (size / 100));
      const start = now();
      if ((await lookup(db, batch, false)).length !== 20) throw Error('Batch missed');
      batches.push(now() - start);
    }
    for (const name of names) badges.push(await badge(db, name));
  });
  return { reopenMs: stats(reopen), batchMs: stats(batches), badgeMs: stats(badges) };
}

async function run(size) {
  const dbName = 'local-iamreal-benchmark-' + size;
  try {
    const builds = await measureBuilds(dbName, size);
    const reads = await measureReads(dbName, size);
    return { size, ...builds, ...reads };
  } finally {
    indexedDB.deleteDatabase(dbName);
  }
}

async function main() {
  const results = [];
  for (const size of [10000, 100000]) results.push(await run(size));
  document.querySelector('pre').textContent = JSON.stringify(results, null, 2);
}
main().catch(error => { document.querySelector('pre').textContent = String(error); });
