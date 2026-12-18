const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
export const t = (key, value) => browserAPI.i18n.getMessage('proof_' + key, String(value ?? ''));

export function save(enabled, scenario) {
  return browserAPI.storage.local.set({
    iamrealDemo: { enabled, scenario, version: crypto.randomUUID() },
    iamrealDemoStatus: null,
  });
}

export function statusText(config, status) {
  if (!config?.enabled) return t('off');
  if (!status || status.version !== config.version) return t('waiting');
  if (!status.synced) return t('error');
  return t('asOf', status.asOf) + ' · ' + t('fullSync', new Date(status.synced).toLocaleString());
}
