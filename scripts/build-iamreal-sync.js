import { buildProofExtension } from './build-proof-extension.js';
import { messages } from '../src/iamreal-sync/displayMessages.js';
import { site } from '../src/lib/iamreal/site.js';

await buildProofExtension({
  variant: 'iamreal-sync',
  // The public data files allow CORS. Only the thumbnail site needs host access.
  hostPermissions: [site + '/*'],
  entryPoints: ['src/iamreal-sync/background.js', 'src/iamreal-sync/popup.js', 'src/iamreal-sync/display.js'],
  contentScript: 'display.js',
  messages, prefix: 'sync_', nameKey: 'name', firefoxId: 'lee-su-threads-sync-test@iamreal.tw',
});
