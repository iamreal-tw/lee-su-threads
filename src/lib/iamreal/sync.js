// Only the extension background writes the setting. Serialize settings and IDB
// commits, never network I/O: turning off must not wait for a slow download.
export function createSync({ storage, database, download, notify }) {
  let queue = Promise.resolve();
  let active;
  let status;

  function enqueue(job) {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  }

  async function restore() {
    if (status) return status;
    const { iamreal } = await storage.get('iamreal');
    if (!iamreal?.enabled) {
      // An interrupted disable may have persisted the switch but not the purge.
      if (iamreal) await database.replace();
      status = { enabled: false };
      return status;
    }
    const meta = await database.current();
    status = meta?.version === iamreal.version
      ? { enabled: true, state: 'ready', ...meta }
      : { ...iamreal, state: 'error' };
    return status;
  }

  async function run(version, controller) {
    try {
      const index = await download(controller.signal);
      await enqueue(async () => {
        if (controller !== active) return;
        const meta = { version, asOf: index.asOf, synced: Date.now() };
        await database.replace(index, meta);
        status = { enabled: true, state: 'ready', ...meta };
      });
    } catch {
      if (controller !== active) return;
      controller.abort();
      status = { enabled: true, version, state: 'error' };
    } finally {
      if (controller === active) {
        active = undefined;
        notify();
      }
    }
  }

  return {
    status: () => enqueue(restore),
    setEnabled: enabled => enqueue(async () => {
      if (enabled && (await restore()).enabled) return status;
      const iamreal = { enabled, version: crypto.randomUUID() };
      if (!enabled) {
        active?.abort();
        active = undefined;
        status = undefined;
        try {
          await storage.set({ iamreal });
        } catch (error) {
          // Other tabs must also stop showing "waiting" if the write failed.
          notify();
          throw error;
        }
        await database.replace();
        status = { enabled: false };
      } else {
        await storage.set({ iamreal });
        status = { ...iamreal, state: 'waiting' };
        active = new AbortController();
        void run(iamreal.version, active);
      }
      return status;
    }),
  };
}
