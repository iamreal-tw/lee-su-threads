const stores = ['authors', 'faces', 'meta'];

export function openDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      for (const name of stores) request.result.createObjectStore(name);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export function transaction(db, mode, run) {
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

export async function readCurrentMeta(db) {
  const read = await transaction(db, 'readonly', store => store('meta').get('current'));
  return read.result;
}

// A single transaction replaces the entire filtered snapshot, including artwork.
export function replace(db, snapshot, meta) {
  return transaction(db, 'readwrite', store => {
    for (const name of stores) store(name).clear();
    if (!snapshot) return;
    for (const name of ['authors', 'faces']) {
      for (const [key, value] of snapshot[name]) store(name).put(value, key);
    }
    store('meta').put(meta, 'current');
  });
}
