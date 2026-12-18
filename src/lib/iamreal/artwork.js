const data = 'https://test-data.iamreal.tw/';
const pictures = 'https://test.iamreal.tw/face-img/';

async function rows(response) {
  if (response.status !== 200) throw new Error('Artwork file unavailable');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(await response.arrayBuffer());
  return text ? text.replace(/\n$/, '').split('\n').map(line => JSON.parse(line)) : [];
}

function validCode(code) {
  return typeof code === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,9}[a-z0-9])?$/.test(code);
}

function validCrop(crop) {
  if (typeof crop !== 'string' || !/^(0|[1-9]\d{0,2})-(0|[1-9]\d{0,2})-[1-9]\d{1,2}$/.test(crop)) return false;
  const [x, y, zoom] = crop.split('-').map(Number);
  return zoom >= 58 && zoom <= 156 && x + 49100 / zoom <= 856 && y + 31000 / zoom <= 540;
}

// sha256 identifies the original, not the bytes of the server-rendered crop.
function pictureURL({ code, sha256, crop, credit, licence }) {
  if (!validCode(code) || !['repository', 'face-terms', 'iamreal-only'].includes(licence) ||
      typeof credit !== 'string' || !credit.trim() || [...credit].length > 60 ||
      typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256) ||
      (crop !== undefined && !validCrop(crop))) return null;
  return pictures + sha256 + '.small' + (crop ? '.' + crop : '') + '.png';
}

function readMap([header, ...entries]) {
  const time = header?.as_of;
  if (typeof time !== 'string' || new Date(time).toISOString() !== time) throw new Error('Invalid snapshot time');
  let previous = '';
  for (const { scoped_id, face } of entries) {
    if (typeof scoped_id !== 'string' || !/^[0-9A-HJKMNP-TV-Z]{52}$/.test(scoped_id) ||
        scoped_id <= previous || (face !== null && !validCode(face))) throw new Error('Invalid face map');
    previous = scoped_id;
  }
  return entries;
}

async function thumbnail(response) {
  if (response.status !== 200) throw new Error('Thumbnail unavailable');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (![137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) throw new Error('Invalid PNG');
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  bitmap.close();
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return 'data:image/png;base64,' + btoa(binary);
}

// Fetch from the whole list, independently of the cards or accounts being read.
// A URL can belong to several codes with different credits and permissions.
async function downloadFaces(list, get, signal) {
  const faces = new Map();
  const pending = new Map();
  const seen = new Set();
  for (const row of list) {
    if (seen.has(row.code)) throw new Error('Ambiguous face listing');
    seen.add(row.code);
    const url = pictureURL(row);
    if (!url) continue;
    if (!pending.has(url)) pending.set(url, []);
    pending.get(url).push(row);
  }
  const queue = pending.entries();
  async function downloadQueuedThumbnails() {
    for (const [url, rows] of queue) {
      if (signal.aborted) return;
      let src;
      try {
        src = await thumbnail(await get(url));
      } catch {
        continue; // No old image or substitute for this crop.
      }
      for (const { code, name, credit } of rows) {
        faces.set(code, { key: code, title: typeof name === 'string' ? name : '', credit, allowed: true, src });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, pending.size) }, downloadQueuedThumbnails));
  return faces;
}

export async function downloadArtwork(request, signal) {
  if (signal?.aborted) return new Map();
  // Optional artwork must not consume the entire sync timeout.
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, 15000);
  const get = async url => request(url, {
    signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error',
  });
  try {
    const [entries, list] = await Promise.all([
      get(data + 'face-map.jsonl').then(rows).then(readMap),
      get(data + 'faces/index.jsonl').then(rows),
    ]);
    const faces = await downloadFaces(list, get, controller.signal);
    const artwork = new Map();
    if (!signal?.aborted) {
      for (const { scoped_id, face } of entries) {
        if (faces.has(face)) artwork.set(scoped_id, faces.get(face));
      }
    }
    return artwork;
  } catch {
    cancel();
    return new Map(); // Missing or invalid metadata leaves every proof text-only.
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
