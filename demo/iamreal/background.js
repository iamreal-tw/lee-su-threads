import '../../src/background.js';
import { createProofStore } from '../../src/lib/iamreal/store.js';
import { MAX_AUTHORS_PER_READ } from '../../src/lib/iamreal/feed.js';
import { username } from '../../src/lib/iamreal/index.js';
import { sample } from './data.js';
import bear from './faces/p-bear-face.png';
import train from './faces/p-hsr.png';
import bird from './faces/p-magpie.png';
import turtle from './faces/p-turtle-2.png';
import temple from './faces/p-temple.png';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
const config = async () => (await browserAPI.storage.local.get('iamrealDemo')).iamrealDemo;
const store = createProofStore(({ scenario }) => sample(scenario, {
  'p-bear-face': bear, 'p-hsr': train, 'p-magpie': bird, 'p-turtle-2': turtle, 'p-temple': temple,
}), config);

browserAPI.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.iamrealDemo) store.clear();
});

browserAPI.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== 'IAMREAL_READ' || sender.id !== browserAPI.runtime.id) return false;
  const { names, details, version } = message;
  // No access from actual Threads tabs, even when the demo setting is on.
  if (sender.url !== browserAPI.runtime.getURL('demo.html') ||
      !Array.isArray(names) || names.length > (details ? 1 : MAX_AUTHORS_PER_READ) ||
      names.some(name => !name || username(name) !== name)) return false;
  store.read(names, details, version).then(respond, () => respond(null));
  return true;
});
