import '../../src/popup.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
const t = key => browserAPI.i18n.getMessage('proof_' + key);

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
  panel.append(label, note, link);
  const { iamrealDemo } = await browserAPI.storage.local.get('iamrealDemo');
  toggle.checked = !!iamrealDemo?.enabled;
  toggle.addEventListener('change', () => browserAPI.storage.local.set({
    iamrealDemo: { enabled: toggle.checked, scenario: 'all', version: crypto.randomUUID() },
  }));
  document.querySelector('.stats').before(panel);
});
