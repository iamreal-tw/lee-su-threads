// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { watchSetting } from '../src/lib/iamreal/watchSetting.js';
import { messages } from '../src/iamreal-sync/messages.js';

it('dismisses open details and removes badges in both tabs, ignoring a late initial read', async () => {
  const listeners = new Set();
  const storage = {
    onChanged: { addListener: fn => listeners.add(fn) },
    local: { get: async () => ({ iamreal: { enabled: true, version: 'old' } }) },
  };
  const update = newValue => listeners.forEach(fn => fn({ iamreal: { newValue } }, 'local'));
  const dismiss = vi.fn();
  for (let tab = 0; tab < 2; tab++) {
    watchSetting(storage, config => {
      if (!config?.enabled) return;
      const host = document.createElement('span');
      host.append(document.createElement('aside'));
      document.body.append(host);
      return () => { dismiss(); host.remove(); };
    });
  }
  update({ enabled: true, version: 'new' });
  expect(document.querySelectorAll('aside')).toHaveLength(2);
  update({ enabled: false, version: 'off' });
  await Promise.resolve();
  expect(dismiss).toHaveBeenCalledTimes(2);
  expect(document.body.childElementCount).toBe(0);
});

it('discloses the only file domain and separates both dates in all five languages', () => {
  expect(Object.keys(messages).sort()).toEqual(['en', 'ja', 'ko', 'zh_CN', 'zh_TW']);
  for (const strings of Object.values(messages)) {
    expect(Object.keys(strings).sort()).toEqual(Object.keys(messages.zh_TW).sort());
    expect(strings.notice).toContain('test-data.iamreal.tw');
    expect(strings.notice).toContain('IP');
    expect(strings.date).toContain('$1');
    expect(strings.synced).toContain('$1');
  }
});
