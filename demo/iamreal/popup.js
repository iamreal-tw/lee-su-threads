import '../../src/popup.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
import { addProofSettings, shortDate } from '../../src/lib/iamreal/settings.js';
import { watchSettings } from '../../src/lib/iamreal/watchSetting.js';
import { save, statusText, t } from './settings.js';

document.addEventListener('DOMContentLoaded', () => {
  let scenario;
  const { toggle, output } = addProofSettings(browserAPI, t, enabled => save(enabled, scenario));
  const link = document.createElement('a');
  link.href = browserAPI.runtime.getURL('demo.html');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.cssText = 'color:inherit;text-decoration:underline';
  link.textContent = t('open');
  link.className = 'stat-sublabel';
  output.after(link);
  watchSettings(browserAPI.storage, ['iamrealDemo', 'iamrealDemoStatus'], values => {
    const { iamrealDemo: config, iamrealDemoStatus: status } = values;
    toggle.disabled = false;
    toggle.checked = !!config?.enabled;
    scenario = config?.scenario || 'all';
    output.title = statusText(config, status);
    output.textContent = !config?.enabled ? t('off')
      : !status || status.version !== config.version ? t('pending')
      : status.synced ? t('synced', shortDate(status.synced)) : t('unavailable');
  });
});
