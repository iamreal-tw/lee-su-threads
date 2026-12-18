import { createBadge } from '../../src/lib/iamreal/card.js';
import { watchFeed } from '../../src/lib/iamreal/feed.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
import { save, statusText, t } from './settings.js';

const posts = [
  ['alice', '🇹🇼 台灣', '這張拍得好好看，從車窗看出去就是海耶。', '#496864'],
  ['island_notes', '🇨🇦 加拿大 · 作者', '我也是第一次搭這一段，回程還特地換到靠窗的位置。', '#926635', true],
  ['weekend.walks', '🇭🇰 香港', '想問這是在花蓮還是宜蘭拍的？', '#535678'],
  ['island_notes', '🇨🇦 加拿大 · 作者', '在宜蘭！快到龜山站的時候。', '#926635', true],
  ['slow.train.photography', '🇹🇼 台灣 · [改名]', '我每天通勤都會經過這裡，天氣好的時候可以看到龜山島。', '#44658c'],
  ['a_day_out', '🇹🇼 台灣', '下次我也要坐左邊。', '#996650'],
  ['yama_diary', '', '早上六點那班的日出也很漂亮。', '#684962'],
];

function node(tag, text = '', className = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}
for (const [name, location, copy, color, reply] of posts) {
  const post = node('article', '', reply ? 'reply' : '');
  const avatar = node('span', name[0].toUpperCase(), 'avatar');
  avatar.style.backgroundColor = color;
  const body = node('div');
  const by = node('div', '', 'by');
  const author = node('a', name);
  author.setAttribute('href', '/@' + name);
  author.addEventListener('click', e => e.preventDefault());
  const time = node('span', '');
  time.append(node('time', '2天'), location ? ' · ' + location : '');
  by.append(author, time);
  body.append(by, node('p', copy));
  post.append(avatar, body);
  document.querySelector('main').append(post);
}

const enabled = document.querySelector('#enabled');
const scenario = document.querySelector('#scenario');
const output = document.querySelector('output');
let stop;
function apply(config) {
  stop?.();
  enabled.checked = !!config?.enabled;
  scenario.value = config?.scenario || 'all';
  scenario.disabled = !enabled.checked;
  output.textContent = statusText(config);
  if (!enabled.checked) return;
  stop = watchFeed({
    read: (names, details) => browserAPI.runtime.sendMessage({
      type: 'IAMREAL_READ', names, details, version: config.version,
    }),
    render: (row, load) => createBadge(row, load, t),
    status: result => {
      const status = { version: config.version, synced: result?.synced, asOf: result?.asOf };
      output.textContent = statusText(config, status);
      browserAPI.storage.local.set({ iamrealDemoStatus: status });
    },
  });
}
enabled.onchange = scenario.onchange = () => save(enabled.checked, scenario.value);
browserAPI.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.iamrealDemo) apply(changes.iamrealDemo.newValue);
});
browserAPI.storage.local.get('iamrealDemo').then(({ iamrealDemo }) => apply(iamrealDemo));
