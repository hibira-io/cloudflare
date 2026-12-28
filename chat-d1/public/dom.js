// Small helpers to build the page. Text always goes in as text, never as
// HTML, so a message can't put markup or a script on the page.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  return el;
}

const ICONS = {
  send: 'M4 12l16-8-6 16-3-7z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5v.01M15 9.5v.01',
  reply: 'M10 7L5 12l5 5M5 12h9a5 5 0 0 1 5 5v1',
  edit: 'M5 19h3L18.5 8.5a2.1 2.1 0 0 0-3-3L5 16z',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12',
  block: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 6l12 12',
  clip: 'M8 12.5l5.5-5.5a2.8 2.8 0 0 1 4 4L10.5 18a4.5 4.5 0 0 1-6.4-6.4L11 4.7',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5a6 6 0 0 1 3 5.5',
  rooms: 'M4 7h16M4 12h16M4 17h10',
  close: 'M6 6l12 12M18 6L6 18',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5',
  down: 'M6 10l6 6 6-6',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

// An icon button with its name as a tooltip.
export function iconButton(name, label, onclick, className = '') {
  return h('button', { type: 'button', class: `icon ${className}`, 'aria-label': label, 'data-tip': label, onclick }, icon(name));
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"'`]+/g;

export function linkify(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(URL_IN_TEXT)) {
    const url = m[0].replace(/[.,;:!?)\]}、。，；：！？）」』】]+$/u, '');
    out.push(text.slice(at, m.index), h('a', { href: url, target: '_blank', rel: 'noopener noreferrer nofollow ugc' }, url));
    at = m.index + url.length;
  }
  out.push(text.slice(at));
  return out;
}

export function initials(name) {
  return [...String(name || '?').trim()][0]?.toUpperCase() || '?';
}

// The same person always gets the same avatar color. The golden angle keeps
// IDs that follow each other (user-1, user-2) far apart.
export function hue(id) {
  let n = 0;
  for (const c of String(id)) n = (n * 31 + c.charCodeAt(0)) % 100_003;
  return Math.round((n * 137.508) % 360);
}

export function avatar(id, name, picture) {
  const el = h('span', { class: 'avatar', 'aria-hidden': 'true', style: `--hue:${hue(id)}` }, initials(name));
  if (/^https:\/\//.test(picture || '')) {
    const img = h('img', { src: picture, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.remove());
    el.append(img);
  }
  return el;
}
