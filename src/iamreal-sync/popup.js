import '../popup.js';
import { DAY } from '../lib/iamreal/index.js';
import { watchSetting } from '../lib/iamreal/watchSetting.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
const { runtime, storage } = browserAPI;
const t = (key, value) => browserAPI.i18n.getMessage('sync_' + key, value);

document.addEventListener('DOMContentLoaded', () => {
  const panel = document.createElement('section');
  panel.className = 'stat-card';
  panel.style.cssText = 'align-items:stretch;text-align:start;margin-bottom:12px;line-height:1.5;font-size:12px';
  const label = document.createElement('label');
  label.style.cssText = 'display:flex;gap:8px;font-size:14px;font-weight:600;cursor:pointer';
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.id = 'iamrealToggle';
  toggle.disabled = true;
  const notice = document.createElement('p');
  notice.id = 'iamrealNotice';
  notice.style.margin = '6px 0';
  notice.textContent = t('notice');
  toggle.setAttribute('aria-describedby', notice.id);
  label.append(toggle, t('toggle'));
  const output = document.createElement('output');
  output.id = 'iamrealStatus';
  output.style.whiteSpace = 'pre-line';
  panel.append(label, notice, output);
  document.querySelector('.stats').before(panel);

  let revision = 0;
  let timer;
  async function refresh(message = { type: 'IAMREAL_STATUS' }) {
    clearTimeout(timer);
    const current = ++revision;
    const status = await runtime.sendMessage(message).catch(() => null);
    if (current !== revision) return;
    toggle.disabled = false;
    if (!status) {
      const saved = await storage.local.get('iamreal').catch(() => null);
      if (current !== revision) return;
      if (saved) toggle.checked = !!saved.iamreal?.enabled;
      output.textContent = t('unavailable');
      if (toggle.checked) timer = setTimeout(refresh, 60000);
      return;
    }
    toggle.checked = status.enabled;
    const lines = [t(status.state ?? 'off')];
    if (status.state === 'ready') {
      lines.push(t('date', status.asOf ?? t('unknown')), t('synced', new Date(status.synced).toLocaleString()));
    }
    if (status.enabled) {
      // A worker can be stopped mid-download without sending a notification.
      const delay = status.state === 'ready' ? status.synced + DAY - Date.now() : 60000;
      timer = setTimeout(refresh, Math.max(0, delay));
    }
    output.textContent = lines.join('\n');
  }

  toggle.addEventListener('change', () => {
    toggle.disabled = true;
    refresh({ type: 'IAMREAL_SET', enabled: toggle.checked });
  });
  runtime.onMessage.addListener(message => {
    if (message.type === 'IAMREAL_CHANGED') refresh();
  });
  watchSetting(storage, config => {
    toggle.checked = !!config?.enabled;
    refresh();
    return () => { output.textContent = ''; };
  });
});
