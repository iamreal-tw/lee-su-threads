import { shortDate } from '../../src/lib/iamreal/settings.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
export const t = (key, value) => browserAPI.i18n.getMessage('proof_' + key, String(value ?? ''));

export function save(enabled, scenario) {
  return browserAPI.storage.local.set({
    iamrealDemo: { enabled, scenario, version: crypto.randomUUID() },
    iamrealDemoStatus: null,
  });
}

export function statusText(config, status, compact = false) {
  if (!config?.enabled) return t('off');
  if (!status || status.version !== config.version) return t(compact ? 'pending' : 'waiting');
  if (!status.synced) return t(compact ? 'unavailable' : 'error');
  if (compact) return t('synced', shortDate(status.synced));
  return t('asOf', status.asOf) + ' · ' + t('fullSync', new Date(status.synced).toLocaleString());
}
