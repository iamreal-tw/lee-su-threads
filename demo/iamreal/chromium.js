// Smoke-test the unpacked extension in a disposable Chromium profile. Use a
// private DevTools pipe so the test never attaches to a user's browser.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export async function until(check, description) {
  const deadline = Date.now() + 20000;
  do {
    const value = await check();
    if (value) return value;
    await delay(40);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

export async function launch(executable, directory = 'dist/iamreal-demo/chrome', fixtures = new Map()) {
  const profile = await mkdtemp(join(tmpdir(), 'iamreal-demo-'));
  const extension = resolve(directory);
  const child = spawn(executable, [
    '--headless', '--log-level=3', '--no-first-run', '--disable-background-networking',
    '--disable-component-update', '--use-mock-keychain', '--password-store=basic',
    '--host-resolver-rules=MAP * ~NOTFOUND', '--no-proxy-server',
    '--remote-debugging-pipe', '--user-data-dir=' + profile,
    '--disable-extensions-except=' + extension, '--load-extension=' + extension,
    '--window-size=1100,1400', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'] });
  const pending = new Map();
  const requests = [];
  let sequence = 0;
  let buffer = '';
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    const messages = (buffer + chunk).split('\0');
    buffer = messages.pop();
    for (const message of messages) {
      const { id, result, error, method, params } = JSON.parse(message);
      if (method === 'Fetch.requestPaused') {
        requests.push(params.request);
        const { requestId, request, resourceType } = params;
        const fixture = fixtures.get(request.url);
        if (resourceType === 'Document' && typeof fixture === 'string') {
          send('Fetch.fulfillRequest', {
            requestId, responseCode: 200, body: Buffer.from(fixture).toString('base64'),
            responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
          });
        } else if (fixture?.body !== undefined) {
          send('Fetch.fulfillRequest', { requestId, responseCode: 200, ...fixture });
        } else {
          send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
        }
      }
      if (!pending.has(id)) continue;
      const { resolve, reject } = pending.get(id);
      pending.delete(id);
      if (error) reject(new Error(error.message));
      else resolve(result);
    }
  });
  child.once('exit', () => {
    for (const { reject } of pending.values()) reject(new Error('Chromium exited'));
  });
  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  // Unpacked extensions without a key derive their ID from the absolute path.
  // Chrome also starts built-in workers named background.js.
  const id = createHash('sha256').update(extension, process.platform === 'win32' ? 'utf16le' : 'utf8')
    .digest('hex').slice(0, 32).replace(/./g, digit => 'abcdefghijklmnop'[parseInt(digit, 16)]);
  async function target(suffix) {
    return until(async () => (await send('Target.getTargets')).targetInfos.find(
      info => info.url === 'chrome-extension://' + id + suffix
    ), suffix);
  }
  async function attach(targetId) {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const command = (method, params) => send(method, params, sessionId);
    async function evaluate(expression) {
      const { result, exceptionDetails } = await command('Runtime.evaluate', {
        expression, awaitPromise: true, returnByValue: true, userGesture: true,
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
      return result.value;
    }
    const wait = expression => until(async () => {
      try { return await evaluate(expression); } catch (error) {
        if (!error.message.includes('execution context')) throw error;
      }
    }, expression);
    return { command, evaluate, wait };
  }
  await once(child, 'spawn');
  return {
    send, target, attach, requests,
    async close() {
      if (child.exitCode === null && !child.signalCode) {
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
      await rm(profile, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
