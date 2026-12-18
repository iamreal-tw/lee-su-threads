import { buildIndex, DAY } from './index.js';

const stores = ['authors', 'faces', 'meta'];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('iamreal-proofs', 1);
    request.onupgradeneeded = () => {
      for (const name of stores) request.result.createObjectStore(name);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// A single transaction replaces the entire filtered snapshot, including artwork.
function transaction(db, mode, run) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const store = name => tx.objectStore(name);
    tx.onabort = () => reject(tx.error ?? new Error('Snapshot transaction aborted'));
    let result;
    tx.oncomplete = () => resolve(result);
    try {
      result = run(store);
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

function replace(db, snapshot, meta) {
  return transaction(db, 'readwrite', store => {
    for (const name of stores) store(name).clear();
    if (!snapshot) return;
    for (const name of ['authors', 'faces']) {
      for (const [key, value] of snapshot[name]) store(name).put(value, key);
    }
    store('meta').put(meta, 'current');
  });
}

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
      const db = await (database ??= openDatabase().catch(error => {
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
