import { expect, it, vi } from 'vitest';
import { createSync } from '../src/lib/iamreal/sync.js';

function environment() {
  const local = { autoQueryEnabled: false, profileCache: { alice: { location: 'Taiwan' } } };
  const storage = {
    get: async key => ({ [key]: local[key] }),
    set: async values => Object.assign(local, values),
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
