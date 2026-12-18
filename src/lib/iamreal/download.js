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

export async function downloadIndex(request, signal, now = Date.now()) {
  const get = path => {
    if (signal?.aborted) throw new Error('Sync cancelled');
    return request(origin + path, {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', signal,
    });
  };
  const [{ asOf, summary }, settings] = await Promise.all([
    readSummary(get, now),
    get('account-owner-settings.jsonl').then(rows),
  ]);
  // latest has no publication date. Today is only an upper bound for validation.
  const index = buildIndex({ asOf: asOf ?? taiwanDate(now), summary, settings });
  return { ...index, asOf };
}
