import { markerKeys, watchSettings } from '../lib/iamreal/watchSetting.js';
import { watchFeed } from '../lib/iamreal/feed.js';
import { createBadge } from '../lib/iamreal/card.js';
import { site } from '../lib/iamreal/site.js';

export function watchThreads({ storage, runtime, i18n }, accounts) {
  if (!accounts.size) return;
  const t = (key, value) => i18n.getMessage('sync_proof_' + key, String(value ?? ''));
  watchSettings(storage, ['iamreal', ...markerKeys], ({ iamreal: config, ...markers }) => {
    if (!config?.enabled) return;
    let stop;
    function refresh() {
      stop?.();
      stop = watchFeed({
        accounts,
        status: () => {},
        read: (names, details) => runtime.sendMessage({
          type: 'IAMREAL_READ', names, details, version: config.version,
        }),
        render: (row, load) => createBadge(row, load, t, site, markers),
      });
    }
    function changed(message, sender) {
      if (sender.id === runtime.id && message?.type === 'IAMREAL_CHANGED') refresh();
    }
    runtime.onMessage.addListener(changed);
    refresh();
    return () => {
      runtime.onMessage.removeListener(changed);
      stop();
    };
  });
}
