import { it, expect, describe } from 'vitest';
import { JSDOM } from 'jsdom';
import { buildIndex, daysSince, taiwanDate } from '../src/lib/iamreal/index.js';
import { authorOf } from '../src/lib/iamreal/feed.js';
import { sample } from '../demo/iamreal/data.js';
import { messages } from '../demo/iamreal/messages.js';

const now = Date.parse('2026-12-18T15:59:59.999Z');
const fixture = (scenario = 'all') => sample(scenario, { 'p-magpie': 'data:image/png;base64,AA==' }, now);
const user = 'weekend.walks';

describe('local proof index', () => {
  it('computes the age from the Taiwan date at midnight', () => {
    expect(taiwanDate(now)).toBe('2026-12-18');
    expect(daysSince('2026-09-19', now)).toBe(90);
    expect(daysSince('2026-09-19', now + 1)).toBe(91);
  });

  it('returns zero, one, two and five visible cards with the newest first', () => {
    const { authors } = buildIndex(fixture());
    expect(authors.has('a_day_out')).toBe(false);
    expect(authors.get('alice')).toHaveLength(1);
    expect(authors.get(user).map(c => daysSince(c.last, now))).toEqual([104, 187]);
    expect(authors.get('slow.train.photography')).toHaveLength(5);
  });

  it('matches on full ID even with identical short IDs and a tie on date', () => {
    const data = fixture();
    const [a, b] = data.summary.slice(2, 4);
    b.scoped_id = a.scoped_id.slice(0, 10) + '1'.repeat(40) + '00';
    b.last_card_proof = a.last_card_proof;
    data.summary.reverse();
    expect(buildIndex(data).authors.get(user).map(c => c.id)).toEqual([a.scoped_id, b.scoped_id]);
    data.settings = [{ platform: 'threads', username: user.toUpperCase(), only: b.scoped_id }];
    expect(buildIndex(data).authors.get(user).map(c => c.id)).toEqual([b.scoped_id]);
  });

  it.each(['inactive', 'none', 'reassigned'])('never falls back to another card when %s', scenario => {
    const { authors } = buildIndex(fixture(scenario));
    expect(authors.has(user)).toBe(false);
    if (scenario === 'reassigned') {
      expect(authors.get('new_trip')[0].history.map(span => span.name)).toEqual(['new_trip', user, 'coast_demo']);
      expect(authors.get('alice')[0].history[1].name).toBeNull();
    } else {
      expect(JSON.stringify([...authors])).not.toContain(user);
    }
  });

  it('applies a restriction to historical aliases, without changing the switch count', () => {
    const data = fixture('only');
    const { authors } = buildIndex(data);
    expect(authors.get(user).map(c => daysSince(c.last, now))).toEqual([187]);
    expect(authors.get('alice')[0].history.map(span => span.name)).toEqual(['alice', null, 'island_notes']);
    expect(authors.get('alice')[0].switches).toBe(2);
    data.settings = [];
    expect(buildIndex(data).authors.get('alice')[0].history[1].name).toBe(user);
  });

  it('hides a redacted current name and preserves consecutive redacted periods', () => {
    const data = fixture();
    const spans = data.summary[0].accounts.threads;
    spans[0].username = spans[1].username = null;
    delete data.summary[0].switch_count;
    const [card] = buildIndex(data).authors.get('alice');
    expect(card.history.map(span => span.name)).toEqual(['alice', null, null]);
    expect(card.switches).toBeUndefined();
    spans[2].username = null;
    expect(buildIndex(data).authors.has('alice')).toBe(false);
  });

  it('does not treat invalid or missing settings as an empty file', () => {
    const data = fixture();
    for (const settings of [undefined, null, {}, [{ platform: 'threads', username: user, only: 'wrong' }]]) {
      expect(() => buildIndex({ ...data, settings })).toThrow();
    }
    expect(buildIndex(data).authors.has(user)).toBe(true);
  });

  it('drops withdrawn or unattributed art without losing the proof', () => {
    const data = fixture();
    expect(buildIndex(data).faces.size).toBe(1);
    expect(buildIndex(fixture('withdrawn')).authors.get(user)[0].face).toBeNull();
    data.artwork.get(data.summary[2].scoped_id).credit = ' ';
    expect(buildIndex(data).authors.get(user)[0].face).toBeNull();
  });
});

describe('author identification', () => {
  function find(markup, path = '/') {
    const dom = new JSDOM(markup, { url: 'https://www.threads.com' + path });
    try {
      return authorOf(dom.window.document.querySelector('time'));
    } finally {
      dom.window.close();
    }
  }
  const row = '<a href="/@Alice">Alice</a><span><time>1h</time></span>';
  it.each(['/activity/mentions', '/@alice/followers', '/@alice/following', '/@alice/post/abc/likes'])(
    'skips post-like rows on list pages at %s', path => {
      expect(find('<article><div>' + row + '</div></article>', path)).toBeNull();
    });
  it('selects the nearer original author on reposts and nested replies', () => {
    expect(find('<article><a href="/@other"></a><div>' + row + '</div></article>')).toBe('alice');
    expect(find('<article><a href="/@other"></a><article><div>' + row + '</div></article></article>')).toBe('alice');
  });
  it('does not use a mention or repost label above an authorless row', () => {
    expect(find('<article><div><p><a href="/@alice">@alice</a> 轉貼</p>' +
      '<div><span><time>1h</time></span></div></div></article>')).toBeNull();
    expect(find('<article><div><a href="/@alice">@alice</a><time>1h</time></div></article>')).toBeNull();
    expect(find('<article><div>@<a href="/@alice">alice</a><span><time>2天</time></span></div></article>')).toBeNull();
  });
  it('skips ambiguous, inconsistent, notification and dialog rows', () => {
    expect(find('<article><div><time></time></div><p><a href="/@mention"></a></p></article>')).toBeNull();
    expect(find('<article><div><time></time><a href="/@mention"></a></div></article>')).toBeNull();
    expect(find('<article><a href="/@other"></a>' + row + '</article>')).toBeNull();
    expect(find('<article><a href="/@other"></a><a href="/@alice/post/1"><time></time></a></article>')).toBeNull();
    expect(find('<article>' + row + '</article>', '/activity')).toBeNull();
    expect(find('<div role="dialog"><article>' + row + '</article></div>')).toBeNull();
  });
});

it('includes all card and popup messages in each supported locale', () => {
  expect(messages.zh_TW.disclaimer).toBe(
    '有人用一張自然人憑證，表示這個 Threads 帳號是台灣人。這不代表帳號屬於持卡人。'
  );
  expect(Object.keys(messages).sort()).toEqual(['en', 'ja', 'ko', 'zh_CN', 'zh_TW']);
  for (const strings of Object.values(messages)) {
    expect(Object.keys(strings).sort()).toEqual(Object.keys(messages.zh_TW).sort());
    for (const [key, value] of Object.entries(strings)) {
      expect(value.includes('$1')).toBe(messages.zh_TW[key].includes('$1'));
    }
  }
});

it('offers a tied pair of distinct proofs and a 91-day proof with no reported count', () => {
  const data = fixture('collision');
  const { authors } = buildIndex(data);
  const [a, b] = authors.get(user);
  expect(a.id).not.toBe(b.id);
  expect(a.id.slice(0, 10)).toBe(b.id.slice(0, 10));
  expect(a.last).toBe(b.last);
  const [card] = authors.get('island_window');
  expect(daysSince(card.last, now)).toBe(91);
  expect(card.switches).toBeUndefined();
  expect(card.history.map(span => span.name)).toEqual(['island_window', null, null]);
});
