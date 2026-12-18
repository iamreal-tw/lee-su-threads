import { buildIndex, DAY } from './index.js';
import { openDatabase, transaction, replace } from './database.js';

function lookup(db, names, details) {
  return transaction(db, 'readonly', store => {
    const result = [];
    const images = new Map();
    for (const name of names) {
      const read = store('authors').get(name);
      read.onsuccess = () => {
        const cards = read.result;
        if (!cards) return;
        const items = (details ? cards : cards.slice(0, 1)).map(card => {
          const { last, switches, face } = card;
          const item = { last, switches };
          if (details) Object.assign(item, { number: card.id.slice(0, 10), history: card.history });
          if (face) {
            if (!images.has(face)) {
              const image = store('faces').get(face);
              const targets = [];
              images.set(face, targets);
              image.onsuccess = () => {
                for (const target of targets) target.image = image.result;
              };
            }
            images.get(face).push(item);
          }
          return item;
        });
        result.push({ name, count: cards.length, items });
      };
    }
    return result;
  });
}

// One worker owns updates across tabs. A configuration change invalidates pending
// reads immediately and queues a purge behind any transaction already committing.
export function createProofStore(load, getConfig) {
  let database;
  let generation = 0;
  let queue = Promise.resolve();
  function enqueue(job) {
    const revision = generation;
    const result = queue.then(async () => {
      if (revision !== generation) return null;
      const db = await (database ??= openDatabase('iamreal-proofs').catch(error => {
        database = undefined;
        throw error;
      }));
      const value = await job(db, () => revision === generation);
      return revision === generation ? value : null;
    });
    queue = result.catch(() => {});
    return result;
  }
  return {
    clear() {
      generation++;
      return enqueue(db => replace(db));
    },
    read(names, details, version) {
      return enqueue(async (db, current) => {
        const config = await getConfig();
        if (!config?.enabled || config.version !== version) return null;
        let meta = (await transaction(db, 'readonly', store => store('meta').get('current'))).result;
        const elapsed = Date.now() - meta?.synced;
        if (meta?.version !== version || !(elapsed >= 0 && elapsed < DAY)) {
          const snapshot = buildIndex(await load(config));
          if (!current()) return null;
          meta = { asOf: snapshot.asOf, synced: Date.now(), version };
          await replace(db, snapshot, meta);
        }
        return { ...meta, rows: await lookup(db, names, details) };
      });
    },
  };
}
