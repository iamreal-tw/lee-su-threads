import { isFresh } from './index.js';

const RETRY_DELAY = 60000;

// Only the extension background writes the setting. Serialize settings and IDB
// commits, never network I/O: turning off must not wait for a slow download.
export function createSync({ storage, database, download, notify }) {
  let queue = Promise.resolve();
  let active;
  let status;
  let retryAt = 0;

  function enqueue(job) {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  }

  async function purge() {
    await database.replace();
    await storage.remove('iamrealRetry');
    retryAt = 0;
  }

  async function restore() {
    if (status) return status;
    const { iamreal } = await storage.get('iamreal');
    if (!iamreal?.enabled) {
      // An interrupted disable may have persisted the switch but not the purge.
      if (iamreal) await purge();
      status = { enabled: false };
      return status;
    }
    const meta = await database.current();
    const { iamrealRetry } = await storage.get('iamrealRetry');
    if (iamrealRetry?.version === iamreal.version) retryAt = iamrealRetry.retryAt;
    status = meta?.version === iamreal.version && !retryAt
      ? { enabled: true, state: 'ready', ...meta }
      : { ...iamreal, state: 'error' };
    return status;
  }

  async function run(version, controller) {
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const index = await download(controller.signal);
      if (controller.signal.aborted) throw new Error('Sync cancelled');
      await enqueue(async () => {
        if (controller !== active) return;
        if (retryAt) await storage.remove('iamrealRetry');
        const meta = { version, asOf: index.asOf, synced: Date.now() };
        await database.replace(index, meta);
        retryAt = 0;
        status = { enabled: true, state: 'ready', ...meta };
      });
    } catch (error) {
      controller.abort();
      await enqueue(async () => {
        if (controller !== active) return;
        // Never move the snapshot's confirmation time on failure. Persist only
        // the retry deadline so a new worker also respects Retry-After.
        retryAt = Math.max(Date.now() + RETRY_DELAY, error?.retryAt ?? 0);
        status = { enabled: true, version, state: 'error' };
        await storage.set({ iamrealRetry: { version, retryAt } }).catch(() => {});
      });
    } finally {
      clearTimeout(timeout);
      if (controller === active) {
        active = undefined;
        notify();
      }
    }
  }

  function start(version) {
    status = { enabled: true, version, state: 'waiting' };
    active = new AbortController();
    void run(version, active);
  }

  function refreshIfDue() {
    return enqueue(async () => {
      const current = await restore();
      const expired = current.state === 'ready' && !isFresh(current.synced);
      if (expired || (current.state === 'error' && Date.now() >= retryAt)) {
        start(current.version);
        notify();
      }
      return status;
    });
  }

  return {
    // A worker can wake for unrelated location queries. Don't sync until use.
    initialize: () => enqueue(restore),
    status: refreshIfDue,
    async read(names, details, version) {
      const before = await refreshIfDue();
      if (before.state !== 'ready' || before.version !== version) return null;
      const rows = await database.read(names, details).catch(() => null);
      // A new status object invalidates all in-flight reads, even if the
      // switch version stayed the same through a daily replacement.
      if (!rows || await refreshIfDue() !== before) return null;
      return { version, asOf: before.asOf, synced: before.synced, rows };
    },
    setEnabled: enabled => enqueue(async () => {
      if (enabled && (await restore()).enabled) return status;
      const iamreal = { enabled, version: crypto.randomUUID() };
      if (!enabled) {
        active?.abort();
        active = undefined;
        status = undefined;
        try {
          await storage.set({ iamreal });
          await purge();
          status = { enabled: false };
        } catch (error) {
          retryAt = Date.now() + RETRY_DELAY;
          throw error;
        } finally {
          notify();
        }
      } else {
        await storage.set({ iamreal });
        start(iamreal.version);
      }
      return status;
    }),
  };
}
