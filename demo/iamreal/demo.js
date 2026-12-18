import { bindProofToggle } from '../../src/lib/iamreal/settings.js';
import { markerKeys, watchSettings } from '../../src/lib/iamreal/watchSetting.js';
import { element } from '../../src/lib/iamreal/dom.js';
import { createBadge } from '../../src/lib/iamreal/card.js';
import { watchFeed } from '../../src/lib/iamreal/feed.js';
import { save, statusText, t } from './settings.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

const posts = [
  ['island_notes', '🇨🇦 加拿大 · 作者', '今天搭早班車，剛好拍到海上的日出。', '#926635'],
  ['alice', '🇹🇼 台灣', '這張拍得好好看，從車窗看出去就是海耶。', '#496864'],
  ['island_notes', '🇨🇦 加拿大 · 作者', '我也是第一次搭這一段，回程還特地換到靠窗的位置。', '#926635', true],
  ['weekend.walks', '🇭🇰 香港', '想問這是在花蓮還是宜蘭拍的？', '#535678'],
  ['island_notes', '🇨🇦 加拿大 · 作者', '在宜蘭！快到龜山站的時候。', '#926635', true],
  ['slow.train.photography', '🇹🇼 台灣 · [改名]', '我每天通勤都會經過這裡，天氣好的時候可以看到龜山島。', '#44658c'],
  ['a_day_out', '🇹🇼 台灣', '下次我也要坐左邊。', '#996650'],
  ['yama_diary', '', '早上六點那班的日出也很漂亮。', '#684962'],
  ['island_window', '', '過了頭城就能看到海了。', '#44658c'],
];

function profile(name) {
  const link = element('a', name);
  link.setAttribute('href', '/@' + name);
  link.addEventListener('click', e => e.preventDefault());
  return link;
}

const main = document.querySelector('main');
const repost = element('div', '', 'repost');
repost.append(profile('yama_diary'), ' 轉貼了這篇貼文');
main.append(repost);
let parent;
for (const [name, location, copy, color, reply] of posts) {
  const post = element('article', '', reply ? 'reply' : '');
  const avatar = element('span', name[0].toUpperCase(), 'avatar');
  avatar.style.backgroundColor = color;
  const body = element('div');
  const by = element('div', '', 'by');
  const time = element('span', '');
  time.append(element('time', '2天'), location ? ' · ' + location : '');
  by.append(profile(name), time);
  const text = element('p', copy);
  if (name === 'a_day_out') text.prepend('@', profile('alice'), ' ');
  body.append(by, text);
  post.append(avatar, body);
  if (reply) parent.append(post);
  else {
    main.append(post);
    parent = body;
  }
}

const enabled = document.querySelector('#enabled');
const scenario = document.querySelector('#scenario');
const output = document.querySelector('output');
function apply({ iamrealDemo: config, ...markers }) {
  enabled.checked = !!config?.enabled;
  scenario.value = config?.scenario || 'all';
  scenario.disabled = !enabled.checked;
  output.textContent = statusText(config);
  if (!enabled.checked) return;
  return watchFeed({
    read: (names, details) => browserAPI.runtime.sendMessage({
      type: 'IAMREAL_READ', names, details, version: config.version,
    }),
    render: (row, load) => createBadge(row, load, t, undefined, markers),
    status: result => {
      const status = { version: config.version, synced: result?.synced, asOf: result?.asOf };
      output.textContent = statusText(config, status);
      browserAPI.storage.local.set({ iamrealDemoStatus: status });
    },
  });
}
bindProofToggle(browserAPI, t, enabled, output, value => save(value, scenario.value));
scenario.onchange = () => save(enabled.checked, scenario.value);
watchSettings(browserAPI.storage, ['iamrealDemo', ...markerKeys], apply);
