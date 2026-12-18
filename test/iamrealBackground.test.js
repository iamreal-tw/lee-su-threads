import { expect, it, vi } from 'vitest';
import { createSync } from '../src/lib/iamreal/sync.js';

function environment() {
  const local = { autoQueryEnabled: false, profileCache: { alice: { location: 'Taiwan' } } };
  const storage = {
    get: async key => ({ [key]: local[key] }),
    set: async values => Object.assign(local, values),
    remove: async key => { delete local[key]; },
  };
  let meta, saved;
  const database = {
    current: async () => meta,
    replace: async (index, info) => { saved = index; meta = info; },
  };
  const pending = [];
  const download = vi.fn(() => new Promise(resolve => pending.push(resolve)));
  const notify = vi.fn();
  const start = () => createSync({ storage, database, download, notify });
  return { local, storage, database, start, download, pending, notify, saved: () => saved };
}

it('shares the initial download across settings tabs and restores the result from the database', async () => {
  const env = environment();
  const worker = env.start();
  expect(await worker.status()).toEqual({ enabled: false });
  expect(env.download).not.toHaveBeenCalled();
  const [a, b] = await Promise.all([worker.setEnabled(true), worker.setEnabled(true)]);
  expect(a).toEqual(b);
  expect(a).toMatchObject({ enabled: true, state: 'waiting' });
  expect(env.download).toHaveBeenCalledOnce();
  env.pending[0]({ asOf: '2026-12-17', authors: new Map(), faces: new Map() });
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalled());
  const ready = await worker.status();
  expect(ready).toMatchObject({ enabled: true, state: 'ready', asOf: '2026-12-17', synced: expect.any(Number) });
  expect(await env.start().status()).toEqual(ready);
  expect(env.download).toHaveBeenCalledOnce();
  await worker.setEnabled(false);
  expect(env.saved()).toBeUndefined();
  expect(await worker.status()).toEqual({ enabled: false });
  expect(env.local).toEqual({ autoQueryEnabled: false, profileCache: { alice: { location: 'Taiwan' } },
    iamreal: { enabled: false, version: expect.any(String) } });
});

it('purges immediately and ignores a late response even after the user turns sync back on', async () => {
  const env = environment();
  const worker = env.start();
  await worker.setEnabled(true);
  const oldSignal = env.download.mock.calls[0][0];
  await worker.setEnabled(false);
  expect(oldSignal.aborted).toBe(true);
  expect(env.notify).toHaveBeenCalledOnce();
  env.notify.mockClear();
  expect(await worker.status()).toEqual({ enabled: false });
  await worker.setEnabled(true);
  env.pending[1]({ asOf: null });
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalledOnce());
  env.pending[0]({ asOf: '2026-12-17' });
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(env.saved()).toEqual({ asOf: null });
  expect(await worker.status()).toMatchObject({ state: 'ready', asOf: null });
});

it('reports download failure without storing the error or exposing account names', async () => {
  const env = environment();
  env.download.mockRejectedValueOnce(new Error('private account'));
  const worker = env.start();
  await worker.setEnabled(true);
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalled());
  expect(await worker.status()).toEqual({ ...env.local.iamreal, state: 'error' });
  expect(env.saved()).toBeUndefined();
  expect(JSON.stringify(env.local)).not.toContain('private account');
});

it('retries an interrupted purge before reporting off, even after a background restart', async () => {
  const env = environment();
  const worker = env.start();
  await worker.setEnabled(true);
  env.pending[0]({ asOf: '2026-12-17' });
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalledOnce());
  vi.spyOn(env.database, 'replace').mockRejectedValueOnce(new Error('transaction aborted'));
  await expect(worker.setEnabled(false)).rejects.toThrow();
  expect(env.local.iamreal.enabled).toBe(false);
  expect(await env.start().status()).toEqual({ enabled: false });
  expect(env.saved()).toBeUndefined();
  expect(env.download).toHaveBeenCalledOnce();
});

it('cancels a pending download even if saving the off switch fails', async () => {
  const env = environment();
  const worker = env.start();
  await worker.setEnabled(true);
  vi.spyOn(env.storage, 'set').mockRejectedValueOnce(new Error('storage unavailable'));
  await expect(worker.setEnabled(false)).rejects.toThrow();
  expect(env.download.mock.calls[0][0].aborted).toBe(true);
  env.pending[0]({ asOf: '2026-12-17' });
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(env.saved()).toBeUndefined();
  expect(await worker.status()).toMatchObject({ enabled: true, state: 'error' });
  expect(await worker.setEnabled(false)).toEqual({ enabled: false });
});

it('expires at 24 hours across tabs and rejects a detail read still in flight', async () => {
  const env = environment();
  const worker = env.start();
  const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-17T16:01:00Z'));
  try {
    const { version } = await worker.setEnabled(true);
    env.pending[0]({ asOf: '2026-12-17' });
    await vi.waitFor(() => expect(env.notify).toHaveBeenCalledOnce());
    const { synced } = await worker.status();
    now.mockReturnValue(synced + 86399999);
    env.database.read = async () => [];
    expect(await worker.read(['alice'], false, version)).toEqual({
      version, asOf: '2026-12-17', synced, rows: [],
    });
    expect(await worker.read(['alice'], false, 'other')).toBeNull();
    const detail = Promise.withResolvers();
    const started = Promise.withResolvers();
    env.database.read = () => { started.resolve(); return detail.promise; };
    const pending = worker.read(['alice'], true, version);
    await started.promise;
    now.mockReturnValue(synced + 86400000);
    expect(await Promise.all([worker.read(['alice'], false, version),
      worker.read(['alice'], true, version)])).toEqual([null, null]);
    expect(env.download).toHaveBeenCalledTimes(2);
    expect(env.notify).toHaveBeenCalledTimes(2);
    env.pending[1]({ asOf: '2026-12-18' });
    await vi.waitFor(() => expect(env.notify).toHaveBeenCalledTimes(3));
    detail.resolve([{ name: 'alice' }]);
    expect(await pending).toBeNull();
    expect(await worker.status()).toMatchObject({ state: 'ready', synced: synced + 86400000 });
  } finally {
    now.mockRestore();
  }
});

it('keeps the original deadline through rate limits, restart, offline retry and recovery', async ({ onTestFinished }) => {
  const env = environment();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  onTestFinished(() => clock.mockRestore());
  const worker = env.start();
  const { version } = await worker.setEnabled(true);
  env.pending[0]({ asOf: null });
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalledOnce());
  const expiresAt = 1000 + 86400000;
  const retryAt = expiresAt + 120000;
  clock.mockReturnValue(expiresAt);
  env.download.mockRejectedValueOnce({ retryAt });
  expect(await worker.read(['alice'], false, version)).toBeNull();
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalledTimes(3));
  clock.mockReturnValue(retryAt - 1);
  const restarted = env.start();
  expect(await restarted.status()).toMatchObject({ state: 'error' });
  expect(await restarted.read(['alice'], true, version)).toBeNull();
  expect(env.download).toHaveBeenCalledTimes(2);
  clock.mockReturnValue(retryAt);
  env.download.mockRejectedValueOnce(new Error('offline'));
  await restarted.status();
  await vi.waitFor(() => expect(env.download).toHaveBeenCalledTimes(3));
  await vi.waitFor(async () => expect((await restarted.status()).state).toBe('error'));
  expect((await env.database.current()).synced).toBe(1000);
  clock.mockReturnValue(retryAt + 60000);
  expect((await restarted.status()).state).toBe('waiting');
  env.pending[1]({ asOf: '2026-12-18' });
  await vi.waitFor(async () => expect((await restarted.status()).state).toBe('ready'));
  expect(env.local.iamrealRetry).toBeUndefined();
});

it('resumes an interrupted first sync on use, then clears pending retries on disable', async () => {
  const env = environment();
  await env.start().setEnabled(true);
  const worker = env.start();
  env.download.mockRejectedValueOnce(new Error('offline'));
  await worker.status();
  await vi.waitFor(() => expect(env.local.iamrealRetry).toBeDefined());
  await worker.setEnabled(false);
  expect(env.local.iamrealRetry).toBeUndefined();
  expect(await env.start().status()).toEqual({ enabled: false });
  expect(env.download).toHaveBeenCalledTimes(2);
});

it('does not turn an unavailable local index into a negative result', async () => {
  const env = environment();
  const worker = env.start();
  const { version } = await worker.setEnabled(true);
  env.pending[0]({ asOf: '2026-12-17' });
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalledOnce());
  env.database.read = async () => { throw new Error('read interrupted'); };
  expect(await worker.read(['alice'], false, version)).toBeNull();
});

it('only resumes a stale download on use and never revives it after disable', async ({ onTestFinished }) => {
  const env = environment();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  onTestFinished(() => clock.mockRestore());
  const { version } = await env.start().setEnabled(true);
  env.pending[0]({ asOf: '2026-12-17' });
  await vi.waitFor(() => expect(env.notify).toHaveBeenCalledOnce());
  clock.mockReturnValue(1000 + 86400000);
  const worker = env.start();
  await worker.initialize();
  expect(env.download).toHaveBeenCalledOnce();
  expect(await worker.read(['alice'], false, version)).toBeNull();
  await worker.setEnabled(false);
  env.pending[1]({ asOf: '2026-12-18' });
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(env.saved()).toBeUndefined();
  expect(env.local.iamrealRetry).toBeUndefined();
  expect(await env.start().status()).toEqual({ enabled: false });
});
