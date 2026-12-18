import { cp } from 'node:fs/promises';
import { buildProofExtension } from '../../scripts/build-proof-extension.js';
import { messages } from './messages.js';

await buildProofExtension({
  variant: 'iamreal-demo',
  entryPoints: ['demo/iamreal/background.js', 'demo/iamreal/demo.js', 'demo/iamreal/popup.js'],
  messages, prefix: 'proof_', nameKey: 'demoName', firefoxId: 'lee-su-threads-demo@iamreal.tw',
});
for (const browser of ['chrome', 'firefox']) {
  for (const file of ['demo.html', 'faces/LICENSE']) {
    await cp('demo/iamreal/' + file, 'dist/iamreal-demo/' + browser + '/' + file);
  }
}
