import '../../src/popup.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
import { save, statusText, t } from './settings.js';

document.addEventListener('DOMContentLoaded', async () => {
  const panel = document.createElement('div');
  panel.className = 'stat-card';
  panel.style.marginBottom = '12px';
  const label = document.createElement('label');
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.id = 'iamrealToggle';
  label.append(toggle, ' ' + t('enabled'));
  const note = document.createElement('p');
  note.textContent = t('local');
  note.style.cssText = 'font-size:12px;line-height:1.5;margin:6px 0';
  const link = document.createElement('a');
  link.href = browserAPI.runtime.getURL('demo.html');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.cssText = 'color:inherit;text-decoration:underline';
  link.textContent = t('open');
  const status = document.createElement('p');
  status.style.fontSize = '12px';
  panel.append(label, note, link, status);
  let scenario;
  async function refresh() {
    const { iamrealDemo, iamrealDemoStatus } =
      await browserAPI.storage.local.get(['iamrealDemo', 'iamrealDemoStatus']);
    toggle.checked = !!iamrealDemo?.enabled;
    scenario = iamrealDemo?.scenario || 'all';
    status.textContent = statusText(iamrealDemo, iamrealDemoStatus);
  }
  browserAPI.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.iamrealDemo || changes.iamrealDemoStatus)) refresh();
  });
  await refresh();
  toggle.addEventListener('change', () => save(toggle.checked, scenario));
  document.querySelector('.stats').before(panel);
});
