import { MAX_AUTHORS_PER_READ } from '../lib/iamreal/feed.js';
import { username } from '../lib/iamreal/index.js';

export function listenForReads(runtime, sync) {
  runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'IAMREAL_READ' || sender.id !== runtime.id ||
        !sender.tab || sender.frameId !== 0 || !sender.url?.startsWith('https://www.threads.com/')) return false;
    const { names, details, version } = message;
    if (typeof version !== 'string' || !version || typeof details !== 'boolean' ||
        !Array.isArray(names) || !names.length || names.length > (details ? 1 : MAX_AUTHORS_PER_READ) ||
        names.some(name => !name || username(name) !== name)) return false;

    // Only the sync controller can decide whether the snapshot is still current.
    sync.read(names, details, version).then(respond, () => respond(null));
    return true;
  });
}
