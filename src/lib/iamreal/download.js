import { buildIndex, DAY, taiwanDate } from './index.js';

const origin = 'https://test-data.iamreal.tw/';

async function rows(response) {
  if (response.status !== 200) throw new Error('Proof file unavailable');
  const text = await response.text();
  if (!text) return [];
  return text.replace(/\r?\n$/, '').split('\n').map(line => JSON.parse(line));
}

async function readSummary(get, now) {
  for (const asOf of [taiwanDate(now), taiwanDate(now - DAY)]) {
    const response = await get('summary/' + asOf + '.jsonl');
    if (response.status !== 404) return { asOf, summary: await rows(response) };
  }
  return { asOf: null, summary: await rows(await get('summary/latest.jsonl')) };
}

export async function downloadIndex(request, signal, now = Date.now(), downloadArtwork) {
  const get = async path => {
    if (signal?.aborted) throw new Error('Sync cancelled');
    // Fetch supplies the cached body after a 304. A bare 304 has no usable body.
    const response = await request(origin + path, {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', redirect: 'error', signal,
    });
    if (response.status === 429) {
      const value = response.headers.get('Retry-After');
      const retryAt = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
      const error = new Error('Proof download rate limited');
      if (Number.isSafeInteger(retryAt)) error.retryAt = retryAt;
      throw error;
    }
    return response;
  };
  const files = await Promise.allSettled([
    readSummary(get, now),
    get('account-owner-settings.jsonl').then(rows),
    downloadArtwork?.(request, signal),
  ]);
  // The whole batch retries together, so respect every file's Retry-After.
  const failures = files.filter(file => file.status === 'rejected');
  if (failures.length) {
    failures.sort((a, b) => (b.reason?.retryAt ?? 0) - (a.reason?.retryAt ?? 0));
    throw failures[0].reason;
  }
  const [{ asOf, summary }, settings, artwork] = files.map(file => file.value);
  // latest has no publication date. Today is only an upper bound for validation.
  const index = buildIndex({ asOf: asOf ?? taiwanDate(now), summary, settings, artwork });
  return { ...index, asOf };
}
