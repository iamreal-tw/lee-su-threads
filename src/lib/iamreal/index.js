// Daily summaries use Taiwan calendar days, independent of the reader's timezone.
export const DAY = 86400000;
export const taiwanDate = (now = Date.now()) =>
  new Date(now + 8 * 3600000).toISOString().slice(0, 10);

export function isFresh(synced) {
  const age = Date.now() - synced;
  return Number.isFinite(synced) && age >= 0 && age < DAY;
}

export function daysSince(date, now = Date.now()) {
  return (Date.parse(taiwanDate(now)) - Date.parse(date)) / DAY;
}

function check(valid) {
  if (!valid) throw new Error('Invalid proof snapshot');
}

function date(value) {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(value).toISOString().slice(0, 10) === value);
  return value;
}

function cardId(value) {
  check(typeof value === 'string' && /^[0-9A-HJKMNP-TV-Z]{52}$/.test(value));
  return value;
}

export function username(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_.]{1,30}$/.test(value)
    ? value.toLowerCase() : null;
}

// The source adapter supplies approved, locally available artwork separately.
// Never infer switches from the number of visible periods, or match on short IDs.
export function buildIndex({ asOf, summary, settings, artwork }) {
  date(asOf);
  check(Array.isArray(summary) && Array.isArray(settings));
  const owners = new Map();
  for (const row of settings) {
    check(typeof row.platform === 'string' && row.platform.length > 0);
    if (row.platform !== 'threads') continue;
    const name = username(row.username);
    check(name && !owners.has(name));
    owners.set(name, row.only === null ? null : cardId(row.only));
  }

  const authors = new Map();
  const faces = new Map();
  const seen = new Set();
  for (const row of summary) {
    const id = cardId(row.scoped_id);
    check(!seen.has(id));
    seen.add(id);
    const last = date(row.last_card_proof);
    check(last <= asOf && row.accounts && typeof row.accounts === 'object' && !Array.isArray(row.accounts));
    const spans = row.accounts.threads;
    if (spans === undefined) continue;
    check(Array.isArray(spans));
    const history = spans.map(span => {
      const name = span.username === null ? null : username(span.username);
      check(name || span.username === null);
      const from = date(span.from);
      const to = span.to === null ? null : date(span.to);
      check(from <= asOf && (to === null || (from <= to && to <= asOf)));
      return { name: owners.has(name) && owners.get(name) !== id ? null : name, from, to };
    });
    check(history.slice(0, -1).every(span => span.to !== null));
    const current = history.at(-1);
    if (!current?.name || current.to !== null) continue;

    const switches = row.switch_count?.threads;
    check(switches === undefined || (Number.isSafeInteger(switches) && switches >= 0));
    const image = artwork?.get(id);
    let face = null;
    if (image?.allowed === true && image.credit?.trim() && image.src?.startsWith('data:image/png;base64,')) {
      face = image.key;
      faces.set(face, { src: image.src, credit: image.credit, title: image.title });
    }
    if (!authors.has(current.name)) authors.set(current.name, []);
    authors.get(current.name).push({ id, last, switches, face, history: history.reverse() });
  }
  for (const cards of authors.values()) {
    cards.sort((a, b) => b.last.localeCompare(a.last) || a.id.localeCompare(b.id));
  }
  return { authors, faces, asOf };
}
