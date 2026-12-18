import { DAY, taiwanDate } from '../../src/lib/iamreal/index.js';

// Fixture only. The proof-to-face download format is not yet a stable contract.
const faces = [
  ['p-bear-face', '台灣黑熊・近看'],
  ['p-hsr', '高鐵'],
  ['p-magpie', '台灣藍鵲'],
  ['p-turtle-2', '龜山島'],
  ['p-temple', '廟的屋脊'],
];

export function sample(scenario, images, now = Date.now()) {
  const day = age => taiwanDate(now - age * DAY);
  const summary = [];
  const artwork = new Map();
  function add(number, name, age, switches, picture, previous = []) {
    const id = number.padEnd(52, '0');
    const [key, title] = faces[picture];
    const spans = [...previous, name].map((username, i) => ({
      username, from: day(age + (previous.length - i) * 45),
      to: i === previous.length ? null : day(age + (previous.length - i - 1) * 45),
    }));
    summary.push({
      scoped_id: id, last_card_proof: day(age), first: spans[0].from,
      accounts: { threads: spans },
      ...(switches === undefined ? {} : { switch_count: { threads: switches } }),
    });
    artwork.set(id, {
      key, title, credit: '島民證明', src: images[key],
      allowed: scenario !== 'withdrawn' || picture !== 2,
    });
    return id;
  }
  add('7K2Q9FM4XD', 'alice', 12, 2, 0, ['island_notes', 'weekend.walks']);
  add('3ND5X3Q4RK', 'island_notes', 104, 0, 1);
  add('86MQ1K5WXJ', 'weekend.walks', 104, 2, 2, ['weekend.walks', null]);
  const older = scenario === 'collision'
    ? add('86MQ1K5WXJ1', 'weekend.walks', 104, 1, 3, ['coast_demo'])
    : add('2AM3V78REG', 'weekend.walks', 187, 1, 3, ['coast_demo']);
  if (scenario === 'inactive') summary.at(-1).accounts.threads.at(-1).to = day(1);
  if (scenario === 'reassigned') {
    const card = summary.at(-1);
    card.accounts.threads.at(-1).to = day(1);
    card.accounts.threads.push({ username: 'new_trip', from: day(1), to: null });
    card.switch_count.threads = 2;
    card.last_card_proof = day(1);
  }
  add('79CB2PYNKX', 'slow.train.photography', 1, 0, 4);
  add('41JETQVRBX', 'slow.train.photography', 18, 2, 0, ['slow.train.photography', null]);
  add('02EKRM98YW', 'slow.train.photography', 33, 0, 1);
  add('64FE9W5VTB', 'slow.train.photography', 67, 1, 3, ['coast_demo']);
  add('7ARP2QDTH4', 'slow.train.photography', 90, 0, 2);
  add('27YWE4PGF8', 'yama_diary', 90, 0, 3);
  add('8AS7NV9M6Y', 'island_window', 91, undefined, 1, [null, null]);
  const settings = ['only', 'none', 'inactive', 'reassigned'].includes(scenario)
    ? [{ platform: 'threads', username: 'weekend.walks', only: scenario === 'none' ? null : older }]
    : [];
  return { asOf: day(0), summary, settings, artwork };
}
