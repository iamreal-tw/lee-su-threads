import { findPostContainer, isUserListContext } from '../domHelpers.js';
import { username, taiwanDate, DAY, isFresh } from './index.js';

export const MAX_AUTHORS_PER_READ = 50;

function authorRow(time) {
  const { pathname } = time.ownerDocument.location;
  if (/^\/activity(?:\/|$)|\/(?:followers|following|likes)\/?$/.test(pathname) ||
      time.closest('[role="dialog"], dialog, [hidden], [aria-hidden="true"]')) return null;
  const post = findPostContainer(time);
  if (!post || isUserListContext(post)) return null;
  const path = time.closest('a')?.getAttribute('href') || '';
  const permalink = path.match(/^\/@([\w.]+)\/post\//)?.[1]?.toLowerCase();
  // Only trust a unique profile in the nearest author row. Do not borrow a
  // reposter, a quoted author or a mention from elsewhere in the thread.
  const start = permalink ? time.parentElement : anchor(time).parentElement;
  for (let row = start; row && post.contains(row); row = row.parentElement) {
    if (row === post && !permalink) break;
    const names = new Set();
    for (const a of row.querySelectorAll('a[href^="/@"]')) {
      const name = username(a.getAttribute('href').match(/^\/@([\w.]+)(?:[?#]|$)/)?.[1]);
      if (!name || findPostContainer(a) !== post) continue;
      // A mention can have its @ inside the link or immediately before it.
      const label = a.textContent.trim();
      if (label.startsWith('@') || a.previousSibling?.textContent?.trimEnd().endsWith('@')) continue;
      if (!permalink && (a.parentElement !== row ||
          !(a.compareDocumentPosition(time) & a.DOCUMENT_POSITION_FOLLOWING))) continue;
      // React can replace the visible handle before either link changes.
      const displayed = username(label);
      if (displayed && displayed !== name) return null;
      names.add(name);
    }
    if (names.size) {
      const [name] = names;
      return names.size === 1 && (!permalink || permalink === name) ? { name, row } : null;
    }
    if (!permalink || row === post) break;
  }
  return null;
}

export function authorOf(time) {
  return authorRow(time)?.name ?? null;
}

function anchor(time) {
  return time.closest('a') || time.closest('span') || time;
}

// The location badge, or the button that fetches it, may arrive after ours.
// content.js and postUI.js insert them beside the span that holds the time.
// Stay outside the post link even when that span is inside it.
function placement(time) {
  let last = anchor(time);
  const outer = time.closest('span') || time.parentElement;
  let next = (outer.contains(last) ? outer : last).nextElementSibling;
  while (next?.matches('.threads-profile-info-badge, .threads-fetch-btn, .iamreal-badge')) {
    if (!next.matches('.iamreal-badge')) last = next;
    next = next.nextElementSibling;
  }
  return last;
}

// Authors sharing a row can follow the same location. Any order will do.
function follows(host, last) {
  let previous = host.previousSibling;
  while (previous !== last && previous?.matches?.('.iamreal-badge')) previous = previous.previousSibling;
  return previous === last;
}

// The page never receives a list of proofs. Only visible time elements can
// initiate a local lookup; history is requested separately on interaction.
export function watchFeed({ read, render, status }) {
  const tracked = new Map();
  let disposed = false;
  let revision = 0;
  let frame, timer, retry, synced, today;

  function remove(entry) {
    entry.badge?.dismiss();
    entry.badge?.host.remove();
    entry.badge = null;
    entry.name = null;
  }
  function invalidate() {
    revision++;
    synced = undefined;
    clearTimeout(timer);
    clearTimeout(retry);
    retry = undefined;
    for (const entry of tracked.values()) remove(entry);
    schedule();
  }
  function outdated(result) {
    return today !== taiwanDate() || !isFresh(synced) || (result && result.synced !== synced);
  }
  function refresh() {
    if (disposed) return;
    if (outdated()) invalidate();
  }
  function plan(result) {
    status(result);
    if (!result) {
      retry ??= setTimeout(invalidate, 60000);
      return;
    }
    clearTimeout(timer);
    today = taiwanDate();
    synced = result.synced;
    const midnight = Date.parse(today) + DAY - 8 * 3600000;
    timer = setTimeout(invalidate, Math.max(0, Math.min(midnight, synced + DAY) - Date.now()));
  }
  async function batch(entries) {
    const current = revision;
    const names = [...new Set(entries.map(e => e.name))];
    const response = await read(names, false).catch(() => null);
    if (disposed || current !== revision) return;
    const result = isFresh(response?.synced) ? response : null;
    // A suspended tab may receive a new batch before its old timer fires.
    // Re-read every visible row before adopting a different snapshot.
    if (synced !== undefined && outdated(result)) {
      invalidate();
      return;
    }
    plan(result);
    const rows = new Map(result?.rows.map(row => [row.name, row]));
    for (const { time, name, entry } of entries) {
      const row = rows.get(name);
      if (!row || tracked.get(time) !== entry || entry.name !== name ||
          !time.isConnected || authorOf(time) !== name || entry.badge) continue;
      entry.badge = render(row, async name => {
        const detail = await read([name], true);
        if (disposed || current !== revision) return null;
        if (outdated(detail)) {
          invalidate();
          return null;
        }
        return detail;
      });
      placement(time).after(entry.badge.host);
    }
  }
  const visibility = new IntersectionObserver(changes => {
    for (const { target, isIntersecting } of changes) {
      const entry = tracked.get(target);
      if (!entry) continue;
      entry.visible = isIntersecting;
      if (!isIntersecting) remove(entry);
    }
    schedule();
  });
  function scan() {
    frame = null;
    for (const [time, entry] of tracked) {
      if (time.isConnected) continue;
      remove(entry);
      visibility.unobserve(time);
      tracked.delete(time);
    }
    const pending = [];
    const rows = new Set();
    for (const time of document.querySelectorAll('time')) {
      if (!tracked.has(time)) {
        tracked.set(time, {});
        visibility.observe(time);
      }
      const entry = tracked.get(time);
      if (!entry.visible) continue;
      const { name, row } = authorRow(time) ?? {};
      if (!name || rows.has(row)) {
        if (entry.name) remove(entry);
        continue;
      }
      rows.add(row);
      if (name === entry.name) {
        const last = placement(time);
        if (entry.badge && !follows(entry.badge.host, last)) {
          entry.badge.dismiss(); // Moving the host hides an open popover.
          last.after(entry.badge.host);
        }
        continue;
      }
      remove(entry);
      entry.name = name;
      pending.push({ time, name, entry });
    }
    for (let i = 0; i < pending.length; i += MAX_AUTHORS_PER_READ) {
      batch(pending.slice(i, i + MAX_AUTHORS_PER_READ));
    }
  }
  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(scan);
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    childList: true, subtree: true, attributes: true, characterData: true,
    attributeFilter: ['href', 'role', 'hidden', 'aria-hidden', 'data-pressable-container'],
  });
  document.addEventListener('visibilitychange', refresh);
  scan();
  return () => {
    disposed = true;
    observer.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', refresh);
    clearTimeout(timer);
    clearTimeout(retry);
    cancelAnimationFrame(frame);
    for (const entry of tracked.values()) remove(entry);
    tracked.clear();
  };
}
