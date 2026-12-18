import '../popup.js';
import { addProofSettings, shortDate } from '../lib/iamreal/settings.js';
import { DAY } from '../lib/iamreal/index.js';
import { watchSetting } from '../lib/iamreal/watchSetting.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
const { runtime, storage } = browserAPI;
const t = (key, value) => browserAPI.i18n.getMessage('sync_' + key, value);

document.addEventListener('DOMContentLoaded', () => {
  const details = document.createElement('a');
  const section = browserAPI.i18n.getUILanguage().startsWith('zh')
    ? '選用的島民證明同步僅測試版' : 'optional-island-proof-sync-test-build-only';
  details.href = 'https://github.com/iamreal-tw/lee-su-threads/blob/main/PRIVACY.md#' + section;
  details.textContent = t('details');
  details.target = '_blank';
  details.rel = 'noopener noreferrer';
  const { toggle, output } = addProofSettings(browserAPI, t, enabled =>
    refresh({ type: 'IAMREAL_SET', enabled }), details);

  let revision = 0;
  let timer;
  async function refresh(message = { type: 'IAMREAL_STATUS' }) {
    clearTimeout(timer);
    const current = ++revision;
    const status = await runtime.sendMessage(message).catch(() => null);
    if (current !== revision) return;
    toggle.disabled = false;
    output.title = '';
    if (!status) {
      const saved = await storage.local.get('iamreal').catch(() => null);
      if (current !== revision) return;
      if (saved) toggle.checked = !!saved.iamreal?.enabled;
      output.textContent = t('unavailable');
      if (toggle.checked) timer = setTimeout(refresh, 60000);
      return;
    }
    toggle.checked = status.enabled;
    if (status.state === 'ready') {
      output.textContent = t('synced', shortDate(status.synced));
      output.title = [t('date', status.asOf ?? t('unknown')), t('synced', new Date(status.synced).toLocaleString())].join(' · ');
    } else {
      output.textContent = t(status.state ?? 'off');
      if (status.state === 'error') output.title = t('errorDetail');
    }
    if (status.enabled) {
      // A worker can be stopped mid-download without sending a notification.
      const delay = status.state === 'ready' ? status.synced + DAY - Date.now() : 60000;
      timer = setTimeout(refresh, Math.max(0, delay));
    }
  }

  runtime.onMessage.addListener(message => {
    if (message.type === 'IAMREAL_CHANGED') refresh();
  });
  watchSetting(storage, config => {
    toggle.checked = !!config?.enabled;
    refresh();
    return () => { output.textContent = ''; };
  });
});
