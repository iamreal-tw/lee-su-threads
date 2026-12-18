import '../background.js';
import { listenForReads } from './reads.js';
import { openDatabase, readCurrentMeta, replace } from '../lib/iamreal/database.js';
import { downloadArtwork } from '../lib/iamreal/artwork.js';
import { downloadIndex } from '../lib/iamreal/download.js';
import { lookup } from '../lib/iamreal/store.js';
import { createSync } from '../lib/iamreal/sync.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
const { runtime, storage } = browserAPI;

async function withDatabase(run) {
  const db = await openDatabase('iamreal-sync-test');
  try {
    return await run(db);
  } finally {
    db.close();
  }
}

const sync = createSync({
  storage: storage.local,
  database: {
    current: () => withDatabase(readCurrentMeta),
    read: (names, details) => withDatabase(db => lookup(db, names, details)),
    replace: (index, meta) => withDatabase(db => replace(db, index, meta)),
  },
  download: signal => downloadIndex(fetch, signal, Date.now(), downloadArtwork),
  notify() {
    const message = { type: 'IAMREAL_CHANGED' };
    // A popup or tab may close between enumeration and delivery.
    runtime.sendMessage(message).catch(() => {});
    browserAPI.tabs.query({ url: 'https://www.threads.com/*' }).then(tabs => {
      for (const tab of tabs) browserAPI.tabs.sendMessage(tab.id, message).catch(() => {});
    }).catch(() => {});
  },
});

runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== runtime.id || sender.url?.split(/[?#]/)[0] !== runtime.getURL('popup.html')) return false;
  let result;
  if (message.type === 'IAMREAL_STATUS') result = sync.status();
  else if (message.type === 'IAMREAL_SET' && typeof message.enabled === 'boolean') {
    result = sync.setEnabled(message.enabled);
  } else return false;
  result.then(respond, () => respond(null));
  return true;
});

listenForReads(runtime, sync, new Set(__IAMREAL_TEST_ACCOUNTS__));

// Finish a purge interrupted by worker shutdown, even with no popup open.
// A failed storage read is retried on the next status request.
sync.initialize().catch(() => {});
