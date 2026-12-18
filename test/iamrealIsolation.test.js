import { expect, it, vi } from 'vitest';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';

it('refuses proof requests from Threads, unrelated extension pages and other extensions', async () => {
  // Exercise the bundled message handlers with browser-supplied sender metadata.
  // No actual Threads page, network or populated database is needed.
  const { outputFiles } = await build({
    entryPoints: ['demo/iamreal/background.js'], bundle: true, write: false,
    loader: { '.png': 'dataurl' },
  });
  const listeners = [];
  const runtime = {
    id: 'demo',
    getURL: path => 'chrome-extension://demo/' + path,
    onMessage: { addListener: fn => listeners.push(fn) },
    onInstalled: { addListener() {} },
    onStartup: { addListener() {} },
  };
  const storage = { onChanged: { addListener() {} } };
  runInNewContext(outputFiles[0].text, { browser: { runtime, storage } });
  const request = { type: 'IAMREAL_READ', names: ['alice'], details: true, version: 'test' };
  const respond = vi.fn();
  const dispatch = sender => listeners.some(handler => handler(request, sender, respond));
  for (const url of ['https://www.threads.com/', 'https://www.threads.com/demo.html',
    runtime.getURL('popup.html'), runtime.getURL('demo.html?from=threads'), undefined]) {
    expect(dispatch({ id: runtime.id, url })).toBe(false);
  }
  const url = runtime.getURL('demo.html');
  expect(dispatch({ id: 'other', url })).toBe(false);
  expect(respond).not.toHaveBeenCalled();
  expect(dispatch({ id: runtime.id, url })).toBe(true);
});
