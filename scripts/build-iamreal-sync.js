import { buildProofExtension } from './build-proof-extension.js';
import { messages } from '../src/iamreal-sync/displayMessages.js';
import { username } from '../src/lib/iamreal/index.js';
import { site } from '../src/lib/iamreal/site.js';

// No test accounts by default. Never accept account lists from a page or storage.
const accounts = process.env.IAMREAL_TEST_ACCOUNTS?.split(',').map(name => username(name.trim())) ?? [];
if (accounts.includes(null)) throw new Error('Invalid IAMREAL_TEST_ACCOUNTS');

await buildProofExtension({
  variant: 'iamreal-sync',
  // The public data files allow CORS. Only the thumbnail site needs host access.
  hostPermissions: [site + '/*'],
  entryPoints: ['src/iamreal-sync/background.js', 'src/iamreal-sync/popup.js', 'src/iamreal-sync/display.js'],
  define: { __IAMREAL_TEST_ACCOUNTS__: JSON.stringify(accounts) },
  contentScript: 'display.js',
  messages, prefix: 'sync_', nameKey: 'name', firefoxId: 'lee-su-threads-sync-test@iamreal.tw',
});
