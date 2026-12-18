import { buildProofExtension } from './build-proof-extension.js';
import { messages } from '../src/iamreal-sync/messages.js';

await buildProofExtension({
  variant: 'iamreal-sync',
  // The public data files allow CORS. Only the thumbnail site needs host access.
  hostPermissions: ['https://test.iamreal.tw/*'],
  entryPoints: ['src/iamreal-sync/background.js', 'src/iamreal-sync/popup.js'],
  messages, prefix: 'sync_', nameKey: 'name', firefoxId: 'lee-su-threads-sync-test@iamreal.tw',
});
