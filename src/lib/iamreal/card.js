import { element } from './dom.js';
import style from './card.css';
import { daysSince } from './index.js';
import { site } from './site.js';

function link(text, href) {
  const node = element('a', text);
  node.href = href;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  node.referrerPolicy = 'no-referrer';
  return node;
}

function picture(image, fallback, withCredit = false) {
  const face = element(withCredit ? 'figure' : 'span', fallback);
  // The filtered index omits the allowed flag. Never load a remote image.
  if (image?.allowed === false || !image?.credit?.trim() ||
      !image.src?.startsWith('data:image/png;base64,')) return face;
  const img = element('img');
  img.alt = image.title;
  img.addEventListener('error', () => { face.textContent = fallback; }, { once: true });
  face.replaceChildren(img);
  if (withCredit) face.append(element('figcaption', image.credit));
  img.src = image.src;
  return face;
}

const date = iso => iso.replaceAll('-', '/');

function section(card, t, origin) {
  const body = element('section');
  const hero = element('div', '', 'hero');
  const face = picture(card.image, t('name'), true);
  const info = element('div');
  const number = link(card.number, origin + '/p/' + card.number);
  const days = daysSince(card.last);
  const when = element('div');
  when.append(element('strong', t('age', days), days > 90 ? 'late' : ''), '（' + date(card.last) + '）');
  info.append(t('number') + ' ', number, when,
    element('div', card.switches == null ? t('unknown') : t('count', card.switches), 'switch-count'));
  hero.append(face, info);
  body.append(hero, element('h3', t('history')));
  for (const { name, from, to } of card.history) {
    const row = element('div', '', 'span');
    row.append(element('span', to ? date(from) + ' – ' + date(to) : t('since', date(from))),
      name ? link('@' + name, 'https://www.threads.com/@' + name) : element('span', t('hidden')));
    body.append(row);
  }
  return body;
}

// Keep keyboard navigation within the same shadow tree as the trigger.
export function createBadge(row, loadDetails, t, origin = site, markers = {}) {
  const host = element('span', '', 'iamreal-badge');
  const root = host.attachShadow({ mode: 'closed' });
  const button = element('button', '', 'badge');
  button.type = 'button';
  button.setAttribute('aria-label', t('name') + ' · @' + row.name + ' · ' + t('total', row.count));
  button.setAttribute('aria-expanded', 'false');
  const first = row.items[0];
  button.append(picture(first.image, t('name')));
  const days = daysSince(first.last);
  if (markers.iamrealMarkAge !== false && days > 90) button.append(element('span', t('age', days), 'late'));
  if (markers.iamrealMarkChanges !== false && first.switches > 0) button.append(element('span', t('short', first.switches), 'switches'));
  if (row.count > 1) button.append(element('span', t('more', row.count - 1)));
  root.append(element('style', style), button);

  let panel, timer, pending;
  function dismiss() {
    clearTimeout(timer);
    pending = null;
    panel?.remove();
    panel = null;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', escape, true);
    window.removeEventListener('resize', position);
    window.removeEventListener('scroll', position, true);
  }
  function outside(event) {
    if (!event.composedPath().includes(host)) dismiss();
  }
  function escape(event) {
    if (event.key === 'Escape') {
      if (root.activeElement) button.focus({ preventScroll: true });
      dismiss();
    }
  }
  function position() {
    if (!panel) return;
    const rect = button.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const down = below >= above;
    panel.style.maxHeight = Math.min(innerHeight * 0.78, Math.max(0, below, above)) + 'px';
    panel.style.left = Math.max(8, Math.min(rect.left, innerWidth - panel.offsetWidth - 8)) + 'px';
    panel.style.top = (down ? rect.bottom + 8 : rect.top - panel.offsetHeight - 8) + 'px';
  }
  async function show() {
    clearTimeout(timer);
    if (panel || pending) return;
    const request = pending = loadDetails(row.name);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    const result = await request.catch(() => null);
    if (request !== pending) return;
    const detail = result?.rows[0];
    if (!host.isConnected || detail?.name !== row.name) return dismiss();
    panel = element('aside');
    const header = element('header');
    const close = element('button', '×');
    close.setAttribute('aria-label', t('close'));
    close.addEventListener('click', () => { button.focus({ preventScroll: true }); dismiss(); });
    header.append(element('span', t('name') + ' · @' + row.name), close);
    panel.append(header);
    if (detail.count > 1) panel.append(element('p', t('total', detail.count)));
    for (const card of detail.items) panel.append(section(card, t, origin));
    if (detail.items.some(card => card.history.length > 1)) panel.append(element('p', t('old')));
    const footer = element('footer', t('disclaimer'));
    footer.append(element('div', t('asOf', result.asOf ? date(result.asOf) : t('unknownDate'))));
    panel.append(footer);
    // The top layer keeps viewport coordinates inside Threads' transformed feed.
    panel.popover = 'manual';
    root.append(panel);
    panel.showPopover?.();
    button.setAttribute('aria-expanded', 'true');
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
  }
  host.addEventListener('pointerenter', e => { if (e.isTrusted && e.pointerType !== 'touch') show(); });
  host.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'touch' && !root.activeElement) timer = setTimeout(dismiss, 240);
  });
  root.addEventListener('focusin', show);
  host.addEventListener('focusout', () => {
    queueMicrotask(() => { if (!root.activeElement) dismiss(); });
  });
  button.addEventListener('click', show);
  root.addEventListener('click', e => e.stopPropagation());
  return { host, dismiss };
}
