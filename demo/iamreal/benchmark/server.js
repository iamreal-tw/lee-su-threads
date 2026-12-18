// Run from the repository root with node demo/iamreal/benchmark/server.js.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['demo/iamreal/benchmark/run.js'], bundle: true, write: false,
  loader: { '.css': 'text' },
});
const png = await readFile(new URL('../faces/p-bear-face.png', import.meta.url));
const files = new Map();

function jsonl(path, rows) {
  const raw = rows.map(row => JSON.stringify(row) + '\n').join('');
  const body = gzipSync(raw);
  files.set(path, body);
  console.log(path, Buffer.byteLength(raw), body.length);
}

function generate(size) {
  const cards = [], settings = [], faces = [];
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let seed = 7;
  function digit() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return alphabet[seed >>> 27];
  }
  const first = '2026-01-01', last = '2026-02-01';
  for (let i = 0; i < size; i++) {
    const scoped_id = Array.from({ length: 52 }, digit).join('');
    const username = 'sample_' + String(i).padStart(5, '0');
    const changed = i % 5 === 0;
    const threads = [{ username, from: changed ? last : first, to: null }];
    if (changed) threads.unshift({ username: 'former_' + i, from: first, to: last });
    cards.push({ scoped_id, first, last_card_proof: last, accounts: { threads },
      switch_count: { threads: Number(changed) } });
    if (i % 50 === 49) settings.push({ platform: 'threads', username, only: null, date: last });
    else faces.push({ scoped_id, face: 'bear' });
  }
  cards.sort((a, b) => a.scoped_id < b.scoped_id ? -1 : 1);
  faces.sort((a, b) => a.scoped_id < b.scoped_id ? -1 : 1);
  jsonl('/' + size + '/summary.jsonl', cards);
  jsonl('/' + size + '/account-owner-settings.jsonl', settings);
  jsonl('/' + size + '/face-map.jsonl', [{ as_of: '2026-02-01T00:00:00.000Z' }, ...faces]);
}
console.log('path, uncompressed bytes, gzip bytes');
generate(10000);
generate(100000);
jsonl('/faces/index.jsonl', [{ code: 'bear', name: '台灣黑熊', credit: '島民證明',
  licence: 'repository', sha256: 'a'.repeat(64) }]);
console.log('PNG bytes', png.length);

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src data:; style-src 'unsafe-inline'");
  if (path === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><title>Island Proof benchmark</title><main></main><pre>Running…</pre><script src="/run.js"></script>');
  } else if (path === '/run.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(outputFiles[0].contents);
  } else if (path === '/bear.png') {
    res.setHeader('Content-Type', 'image/png');
    res.end(png);
  } else if (files.has(path)) {
    res.writeHead(200, { 'Content-Encoding': 'gzip', 'Content-Type': 'application/x-ndjson' });
    res.end(files.get(path));
  } else {
    res.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'));
