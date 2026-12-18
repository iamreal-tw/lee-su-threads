import { MAX_AUTHORS_PER_READ } from '../lib/iamreal/feed.js';

export function listenForReads(runtime, sync, accounts) {
  runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'IAMREAL_READ' || sender.id !== runtime.id ||
        !sender.tab || sender.frameId !== 0 || !sender.url?.startsWith('https://www.threads.com/')) return false;
    const { names, details, version } = message;
    if (typeof version !== 'string' || !version || typeof details !== 'boolean' ||
        !Array.isArray(names) || !names.length || names.length > (details ? 1 : MAX_AUTHORS_PER_READ) ||
        names.some(name => !accounts.has(name))) return false;

    // Only the sync controller can decide whether the snapshot is still current.
    Promise.resolve().then(() => sync.read(names, details, version)).then(respond, () => respond(null));
    return true;
  });
}
