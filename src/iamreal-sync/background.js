import '../background.js';
import { openDatabase, transaction, replace } from '../lib/iamreal/database.js';
import { downloadIndex } from '../lib/iamreal/download.js';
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
    current: () => withDatabase(async db =>
      (await transaction(db, 'readonly', store => store('meta').get('current'))).result),
    replace: (index, meta) => withDatabase(db => replace(db, index, meta)),
  },
  download: signal => downloadIndex(fetch, signal),
  // The popup may have closed before the download completed.
  notify: () => runtime.sendMessage({ type: 'IAMREAL_CHANGED' }).catch(() => {}),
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
