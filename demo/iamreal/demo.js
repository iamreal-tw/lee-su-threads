import { createBadge } from '../../src/lib/iamreal/card.js';
import { watchFeed } from '../../src/lib/iamreal/feed.js';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;
const t = (key, value) => browserAPI.i18n.getMessage('proof_' + key, String(value ?? ''));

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
  output.textContent = enabled.checked ? '正在建立本機索引…' : '已關閉。請勾選「顯示島民證明」試用。';
  if (!enabled.checked) return;
  stop = watchFeed({
    read: (names, details) => browserAPI.runtime.sendMessage({
      type: 'IAMREAL_READ', names, details, version: config.version,
    }),
    render: (row, load) => createBadge(row, load, t),
    status: result => {
      output.textContent = result ? '模擬資料截至 ' + result.asOf + ' · 本機同步於 ' +
        new Date(result.synced).toLocaleTimeString() : '無法讀取本機資料，稍後重試。';
    },
  });
}
function save() {
  browserAPI.storage.local.set({ iamrealDemo: {
    enabled: enabled.checked, scenario: scenario.value, version: crypto.randomUUID(),
  } });
}
enabled.onchange = scenario.onchange = save;
browserAPI.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.iamrealDemo) apply(changes.iamrealDemo.newValue);
});
browserAPI.storage.local.get('iamrealDemo').then(({ iamrealDemo }) => apply(iamrealDemo));
