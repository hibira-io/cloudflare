// The chat page. Plain JavaScript without a build step: change it and
// deploy. room.js keeps the messages, connection.js talks to the Worker,
// text.js has the words and chat.css the looks.

import { call, connect, findToken, onSite, startSession, tellSite, visitor } from './connection.js';
import { avatar, h, icon, iconButton, linkify } from './dom.js';
import { Room } from './room.js';
import { TEXT, pickLang } from './text.js';

const settings = JSON.parse(document.getElementById('settings').textContent);
const params = new URLSearchParams(location.search);
const lang = pickLang([params.get('lang'), ...navigator.languages]);
const t = TEXT[lang];
const REACTIONS = ['👍', '❤️', '😂', '🎉', '😮', '🙏'];
const GROUP_MS = 5 * 60 * 1000;
const TYPING_SHOWN_MS = 6000;
const TYPING_EVERY_MS = 4000;
const POLL_LIVE_MS = 5 * 60_000;
const POLL_OFFLINE_MS = 10_000;
const FOLLOWED_ROOMS = 20;

document.documentElement.lang = lang;
if (['light', 'dark'].includes(params.get('theme'))) document.documentElement.dataset.theme = params.get('theme');
if (params.has('embed')) document.documentElement.dataset.embed = params.get('embed');

let session;
let pusher;
let room;
let presence;
let members = null; // user ID -> { name, ... }, null when unknown
let replyTo = null;
let editing = null;
let siteCanSignIn = false;
let lastTyping = 0;
const typing = new Map(); // user ID -> when to stop showing it
const names = new Map(); // user ID -> name, from messages and the online list
const unread = new Set();
const painted = new Map(); // key -> { el, mark }

// ---- the page ----

const ui = {
  title: h('h1', {}, settings.title),
  online: h('button', { type: 'button', class: 'online', hidden: true, 'aria-expanded': 'false', onclick: () => toggle('people') }),
  roomsButton: iconButton('rooms', t.rooms, () => toggle('rooms'), 'rooms-button'),
  rooms: h('nav', { class: 'rooms', 'aria-label': t.rooms }),
  people: h('aside', { class: 'people', 'aria-label': t.people }),
  list: h('div', { class: 'list', role: 'log', 'aria-live': 'polite' }),
  older: h('button', { type: 'button', class: 'older', hidden: true, onclick: loadOlder }, t.older),
  scroll: null,
  jump: h('button', { type: 'button', class: 'jump', hidden: true, onclick: () => toBottom() }, icon('down'), t.newOnes),
  typing: h('p', { class: 'typing', 'aria-live': 'polite' }),
  note: h('p', { class: 'note', role: 'status', hidden: true }),
  bottom: h('div', { class: 'bottom' }),
};
ui.roomsButton.hidden = true;
ui.scroll = h('div', { class: 'scroll', tabindex: '0' }, ui.older, ui.list);
const root = document.getElementById('chat');
root.append(
  h('header', {}, ui.roomsButton, ui.title, ui.online,
    params.get('embed') === 'bubble' && iconButton('close', t.close, () => tellSite('close'), 'close')),
  h('div', { class: 'body' }, ui.rooms, h('main', {}, ui.scroll, ui.jump, ui.typing, ui.note, ui.bottom), ui.people),
  h('footer', {}, h('a', { href: 'https://hibira.io', target: '_blank', rel: 'noopener' }, 'Powered by ', h('b', {}, 'Hibira'))),
);
// While someone is using a message's buttons, changes wait: a new message
// would move the buttons away under the pointer. Ten seconds at most.
const HOLD_MS = 10_000;
let pointerAt = 0;
let heldSince = 0;
let heldTimer;
function usingMenu() {
  const menu = ui.list.querySelector('.emoji, .sure');
  if (menu?.offsetParent) return true;
  return Date.now() - pointerAt < 1000 && Boolean(ui.list.querySelector('.actions:hover:not(.used)'));
}
function hold() {
  clearTimeout(heldTimer);
  if (!usingMenu() || (heldSince && Date.now() - heldSince > HOLD_MS)) {
    heldSince = 0;
    return false;
  }
  heldSince ||= Date.now();
  heldTimer = setTimeout(paint, 1000);
  return true;
}
ui.scroll.addEventListener('mousemove', () => { pointerAt = Date.now(); });
for (const type of ['mouseover', 'mouseleave']) ui.scroll.addEventListener(type, () => heldSince && paint());
ui.scroll.addEventListener('scroll', () => {
  if (atBottom()) ui.jump.hidden = true;
});

function toggle(panel) {
  const open = root.dataset.panel === panel ? '' : panel;
  root.dataset.panel = open;
  ui.online.setAttribute('aria-expanded', String(open === 'people'));
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (root.dataset.panel) root.dataset.panel = '';
  else if (replyTo || editing) stopDraft();
  else if (params.get('embed') === 'bubble') tellSite('close');
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.message')) closeMenus();
});

// ---- messages ----

const time = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' });
const date = new Intl.DateTimeFormat(lang, { month: 'long', day: 'numeric', weekday: 'short' });
const fullTime = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeStyle: 'short' });

function dayName(d) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? t.today : days === 1 ? t.yesterday : date.format(d);
}

// Draws what changed and leaves the rest alone.
function paint() {
  if (!room.loaded || hold()) return;
  const stick = atBottom();
  const messages = room.sorted();
  const items = [];
  let before = null;
  for (const m of [...messages, ...room.pending]) {
    if (m.sender && m.name) names.set(m.sender, m.name);
    const at = new Date(m.created_at);
    if (!before || at.toDateString() !== new Date(before.created_at).toDateString()) {
      items.push([`day-${at.toDateString()}`, dayName(at), () => h('p', { class: 'day' }, dayName(at))]);
      before = null;
    }
    const first = !before || before.sender !== m.sender || at - new Date(before.created_at) > GROUP_MS;
    const mark = JSON.stringify([m, first, session.can_write]);
    items.push([m.seq ? `m-${m.seq}` : `p-${m.client_id}`, mark, () => bubble(m, first)]);
    before = m;
  }
  const { keep_days: days } = session.rooms.find((r) => r.key === room.key);
  if (days && !room.more) items.unshift(['kept', '', () => h('p', { class: 'kept' }, t.kept.replace('{n}', days))]);
  if (!messages.length && !room.pending.length) items.push(['empty', '', () => h('p', { class: 'empty' }, t.empty)]);

  const keep = new Set();
  let at = ui.list.firstChild;
  for (const [key, mark, build] of items) {
    keep.add(key);
    const old = painted.get(key);
    let el = old?.el;
    if (!old || old.mark !== mark) {
      el = build();
      if (old) {
        const refocus = keepMenu(old.el, el);
        if (old.el === at) at = at.nextSibling;
        old.el.replaceWith(el);
        refocus?.focus();
      }
      painted.set(key, { el, mark });
    }
    if (el === at) at = at.nextSibling;
    else ui.list.insertBefore(el, at);
  }
  for (const [key, { el }] of painted) {
    if (!keep.has(key)) {
      el.remove();
      painted.delete(key);
    }
  }
  ui.older.hidden = !room.more;
  if (stick) toBottom();
}

function bubble(m, first) {
  const own = m.sender === session.user.id;
  const name = m.name || t.someone;
  const meta = m.metadata || {};
  const body = h('div', { class: 'bubble' });
  if (m.deleted_at) body.append(h('p', { class: 'gone' }, t.deleted));
  else {
    if (m.quote) {
      body.append(h('button', { type: 'button', class: 'quote', onclick: () => jumpTo(m.quote.seq) },
        h('b', {}, m.quote.name || t.someone), h('span', {}, m.quote.deleted ? t.deleted : m.quote.text || m.quote.attachment || '')));
    }
    if (m.text) body.append(h('p', { class: 'text' }, linkify(m.text)));
    for (const f of m.files || []) body.append(fileView(f));
    const link = m.links?.[0];
    if (link?.title && /^https?:\/\//.test(link.url)) {
      body.append(h('a', { class: 'card', href: link.url, target: '_blank', rel: 'noopener noreferrer nofollow ugc' },
        /^https:\/\//.test(link.image || '') && h('img', { src: link.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
        h('span', {}, h('b', {}, link.title), h('small', {}, link.site || new URL(link.url).hostname))));
    }
  }
  const el = h('article', { class: `message${own ? ' own' : ''}${first ? ' first' : ''}${m.seq ? '' : ' pending'}`, id: m.seq ? `m${m.seq}` : undefined },
    !own && (first ? avatar(m.sender, name, meta.picture) : h('span', { class: 'avatar none' })),
    h('div', { class: 'stack' },
      first && h('p', { class: 'by' }, !own && h('b', {}, name),
        !own && meta.moderator && h('span', { class: 'badge mod' }, t.moderator),
        !own && meta.guest && h('span', { class: 'badge' }, t.guest),
        h('time', { datetime: m.created_at, title: fullTime.format(new Date(m.created_at)) }, time.format(new Date(m.created_at)))),
      h('div', { class: 'row' }, body, m.seq && !m.deleted_at && session.can_write && actions(m, own, name)),
      m.edited_at && !m.deleted_at && h('small', { class: 'edited' }, t.edited),
      !m.deleted_at && reactions(m),
      m.failed && h('button', { type: 'button', class: 'failed', onclick: () => send(m) }, t.retry)));
  // On a touch screen a tap shows what a mouse shows by hovering.
  body.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const open = el.classList.contains('open');
    closeMenus();
    if (!open) el.classList.add('open');
  });
  return el;
}

function fileView(f) {
  if (!/^https?:\/\//.test(f.url || '')) return h('span', { class: 'file' }, icon('file'), h('span', {}, f.name));
  if (/^image\/(png|jpe?g|gif|webp|avif)$/.test(f.type)) {
    const img = h('img', { src: f.url, alt: f.name, loading: 'lazy' });
    img.addEventListener('load', () => atBottom(400) && toBottom());
    return h('a', { class: 'picture', href: f.url, target: '_blank', rel: 'noopener' }, img);
  }
  return h('a', { class: 'file', href: f.url, target: '_blank', rel: 'noopener' }, icon('file'), h('span', {}, f.name));
}

function reactions(m) {
  const entries = Object.entries(m.reactions || {}).filter(([, who]) => who.length);
  return entries.length > 0 && h('div', { class: 'reactions' }, entries.map(([emoji, who]) => {
    const mine = who.includes(session.user.id);
    const tip = who.slice(0, 8).map((id) => (id === session.user.id ? t.you : names.get(id) || t.someone)).join(', ');
    return h('button', {
      type: 'button', class: mine ? 'mine' : '', 'aria-pressed': String(mine), 'data-tip': tip, disabled: !session.can_write,
      onclick: () => attempt(() => room.react(m.seq, emoji, !mine)),
    }, emoji, h('span', {}, String(who.length)));
  }));
}

function actions(m, own, name) {
  const box = h('div', { class: 'actions' });
  const main = [
    iconButton('smile', t.react, () => box.replaceChildren(...REACTIONS.map((emoji) => h('button', {
      type: 'button',
      class: 'emoji',
      onclick: () => {
        closeMenus();
        box.replaceChildren(...main);
        box.classList.add('used');
        attempt(() => room.react(m.seq, emoji, !(m.reactions?.[emoji] || []).includes(session.user.id)));
      },
    }, emoji)))),
    iconButton('reply', t.reply, () => startReply(m, name)),
    own && m.text && iconButton('edit', t.edit, () => startEdit(m)),
    (own || session.user.moderator) && sure('trash', t.remove, t.removeSure, () => attempt(() => room.remove(m.seq))),
    !own && session.user.moderator && !m.metadata?.moderator && sure('block', t.block, t.blockSure, () => attempt(async () => {
      await call('POST', `/api/chat/users/${encodeURIComponent(m.sender)}/block`, {});
      note(t.blocked.replace('{name}', name));
    })),
  ].filter(Boolean);
  box.append(...main);
  box.addEventListener('mouseleave', () => box.replaceChildren(...main));
  return box;
}

// Asks once more before it does something that can't be taken back.
function sure(name, label, question, fn) {
  let timer;
  const button = iconButton(name, label, () => {
    if (!button.classList.contains('sure')) {
      button.classList.add('sure');
      button.replaceChildren(question);
      timer = setTimeout(reset, 4000);
      return;
    }
    reset();
    button.parentElement.classList.add('used');
    fn();
  });
  const reset = () => {
    clearTimeout(timer);
    button.classList.remove('sure');
    button.replaceChildren(icon(name));
  };
  return button;
}

// Keeps the buttons open, and the keyboard on them, when their message is redrawn.
// Returns the button to focus once it is on the page.
function keepMenu(from, to) {
  if (from.classList.contains('open')) to.classList.add('open');
  const focused = [...(from.querySelector('.actions')?.children || [])].indexOf(document.activeElement);
  return to.querySelector('.actions')?.children[focused];
}

function closeMenus() {
  ui.list.querySelectorAll('.message.open').forEach((el) => el.classList.remove('open'));
}

function jumpTo(seq) {
  const el = document.getElementById(`m${seq}`);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.add('found');
  setTimeout(() => el.classList.remove('found'), 1600);
}

function atBottom(slack = 80) {
  return ui.scroll.scrollHeight - ui.scroll.scrollTop - ui.scroll.clientHeight < slack;
}
function toBottom() {
  ui.scroll.scrollTop = ui.scroll.scrollHeight;
  ui.jump.hidden = true;
}

async function loadOlder() {
  ui.older.disabled = true;
  const height = ui.scroll.scrollHeight - ui.scroll.scrollTop;
  await attempt(() => room.older());
  ui.scroll.scrollTop = ui.scroll.scrollHeight - height;
  ui.older.disabled = false;
}

// ---- writing ----

const touch = window.matchMedia('(pointer: coarse)').matches;
const input = h('textarea', { rows: '1', maxlength: '4000', placeholder: t.write, 'aria-label': t.write, enterkeyhint: touch ? 'enter' : 'send' });
const sendButton = iconButton('send', t.send, submit, 'send');
const picker = h('input', { type: 'file', multiple: true, hidden: true });
const attachButton = iconButton('clip', t.attach, () => picker.click());
const draftNote = h('div', { class: 'draft', hidden: true });

input.addEventListener('input', () => {
  resize();
  if (!editing && input.value.trim() && Date.now() - lastTyping > TYPING_EVERY_MS) {
    lastTyping = Date.now();
    room.typing();
  }
});
input.addEventListener('keydown', (e) => {
  // While an input method is open, Enter picks a word.
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229 || touch) return;
  e.preventDefault();
  submit();
});
input.addEventListener('paste', (e) => {
  if (session.can_upload && e.clipboardData?.files.length) {
    e.preventDefault();
    sendFiles([...e.clipboardData.files]);
  }
});
picker.addEventListener('change', () => {
  sendFiles([...picker.files]);
  picker.value = '';
});

function resize() {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
  sendButton.disabled = !input.value.trim();
}

function paintBottom() {
  if (!session.can_write) {
    ui.bottom.replaceChildren(signInCard(t.signInWrite));
    return;
  }
  if (session.user.guest && !visitor.name) {
    ui.bottom.replaceChildren(nameForm());
    return;
  }
  ui.bottom.replaceChildren(
    ...(session.user.guest ? [h('p', { class: 'as' }, t.as.replace('{name}', visitor.name), h('button', { type: 'button', onclick: () => ui.bottom.replaceChildren(nameForm()) }, t.change))] : []),
    draftNote,
    h('form', { class: 'composer', onsubmit: (e) => { e.preventDefault(); submit(); } }, session.can_upload && attachButton, session.can_upload && picker, input, sendButton),
  );
  resize();
}

function nameForm() {
  const field = h('input', { type: 'text', maxlength: '40', placeholder: t.yourName, 'aria-label': t.yourName, autocomplete: 'nickname', value: visitor.name });
  return h('form', {
    class: 'name',
    onsubmit: (e) => {
      e.preventDefault();
      const name = field.value.replace(/\s+/g, ' ').trim();
      if (!name) return field.focus();
      const changed = name !== visitor.name;
      visitor.setName(name);
      paintBottom();
      input.focus();
      // The online list shows the name given when joining it.
      if (changed) followPresence();
    },
  }, h('p', {}, t.nameLead), h('div', {}, field, h('button', { type: 'submit', class: 'primary' }, visitor.name ? t.save : t.start)));
}

function signInCard(text) {
  return h('div', { class: 'signin' }, h('p', {}, text),
    siteCanSignIn && h('button', { type: 'button', class: 'primary', onclick: () => tellSite('signin') }, t.signIn));
}

function startReply(m, name) {
  stopDraft();
  replyTo = { seq: m.seq, name, text: m.text || m.files[0]?.name || '' };
  showDraft(t.replying.replace('{name}', name), replyTo.text);
}
function startEdit(m) {
  stopDraft();
  editing = m;
  input.value = m.text;
  showDraft(t.editing, m.text);
}
function showDraft(title, text) {
  closeMenus();
  draftNote.replaceChildren(h('span', {}, h('b', {}, title), h('small', {}, text)), iconButton('close', t.cancel, stopDraft));
  draftNote.hidden = false;
  input.focus();
  resize();
}
function stopDraft() {
  if (editing) input.value = '';
  replyTo = null;
  editing = null;
  draftNote.hidden = true;
  resize();
}

function submit() {
  const text = input.value.trim();
  if (!text) return;
  if (editing) {
    const { seq, text: before } = editing;
    stopDraft();
    if (text !== before) attempt(() => room.edit(seq, text));
    return;
  }
  const quote = replyTo;
  input.value = '';
  stopDraft();
  send(draft({ text, reply_to: quote?.seq, quote }));
}

function draft(more) {
  return {
    client_id: crypto.randomUUID(),
    sender: session.user.id,
    name: session.user.guest ? visitor.name : session.user.name,
    text: '',
    created_at: new Date().toISOString(),
    ...more,
  };
}

function send(message) {
  lastTyping = 0;
  const sent = attempt(() => room.send(message));
  toBottom();
  return sent;
}

function sendFiles(files) {
  return attempt(async () => {
    const ready = [];
    for (const file of files.slice(0, 10)) ready.push(await room.upload(file));
    if (ready.length) await room.send(draft({ files: ready }));
    toBottom();
  });
}

async function attempt(fn) {
  try {
    await fn();
  } catch (err) {
    note(t.errors[err.reason] || t.errors.unavailable);
  }
}

let noteTimer;
function note(text) {
  ui.note.textContent = text;
  ui.note.hidden = false;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { ui.note.hidden = true; }, 6000);
}

// ---- rooms, people and live events ----

function paintRooms() {
  ui.roomsButton.hidden = session.rooms.length < 2;
  root.classList.toggle('many', session.rooms.length > 1);
  ui.roomsButton.classList.toggle('dot', unread.size > 0);
  ui.rooms.replaceChildren(h('h2', {}, t.rooms), ...session.rooms.map((r) => h('button', {
    type: 'button',
    class: unread.has(r.key) ? 'dot' : '',
    'aria-current': r.key === room.key ? 'true' : undefined,
    onclick: () => openRoom(r),
  }, r.title)));
}

function paintPeople() {
  ui.online.hidden = !members;
  if (!members) {
    ui.people.replaceChildren();
    if (root.dataset.panel === 'people') root.dataset.panel = '';
    return;
  }
  const people = [...members].map(([id, info]) => ({ id, ...info, name: info?.name || t.guest }))
    .sort((a, b) => Boolean(b.moderator) - Boolean(a.moderator) || a.name.localeCompare(b.name, lang));
  ui.online.replaceChildren(h('i', {}), t.online.replace('{n}', people.length));
  ui.people.replaceChildren(h('h2', {}, t.people), h('ul', {}, people.map((p) => h('li', {}, avatar(p.id, p.name, p.picture), h('span', {}, p.name),
    p.id === session.user.id ? h('small', {}, t.you) : p.moderator && h('span', { class: 'badge mod' }, t.moderator)))));
}

function paintTyping() {
  for (const [id, until] of typing) if (until < Date.now()) typing.delete(id);
  const who = [...typing.keys()].map((id) => names.get(id) || t.someone);
  ui.typing.textContent = who.length === 0 ? '' : who.length === 1 ? t.typing1.replace('{a}', who[0])
    : who.length === 2 ? t.typing2.replace('{a}', who[0]).replace('{b}', who[1]) : t.typingMany;
}

function follow(key) {
  const channel = pusher.subscribe(`private-chat.${key}`);
  channel.bind('pusher:subscription_succeeded', () => {
    if (room.key === key) room.sync().catch(() => {});
  });
  channel.bind_global((name, data) => {
    if (name.startsWith('pusher:') || !data) return;
    if (room.key !== key) {
      if ((name === 'message' || name === 'chat.message') && (data.from ?? data.message?.sender) !== session.user.id) {
        unread.add(key);
        paintRooms();
        tellSite('message');
      }
      return;
    }
    if (name === 'typing') {
      if (data.from !== session.user.id) typing.set(data.from, Date.now() + TYPING_SHOWN_MS);
      paintTyping();
      return;
    }
    const stick = atBottom();
    const message = room.event(name, data);
    if (!message || message.sender === session.user.id) return;
    typing.delete(message.sender);
    paintTyping();
    if (!stick) ui.jump.hidden = false;
    tellSite('message');
  });
}

// Who is here. A room can have more people than an online list holds; then
// the chat works the same and only the list is hidden.
function followPresence() {
  if (presence) pusher.unsubscribe(presence.name);
  members = null;
  paintPeople();
  const channel = pusher.subscribe(`presence-chat.${room.key}`);
  presence = channel;
  const update = () => {
    if (presence !== channel) return;
    members = new Map();
    channel.members.each((m) => {
      members.set(m.id, m.info || {});
      if (m.info?.name) names.set(m.id, m.info.name);
    });
    paintPeople();
  };
  for (const event of ['subscription_succeeded', 'member_added', 'member_removed']) channel.bind(`pusher:${event}`, update);
}

async function openRoom(r) {
  root.dataset.panel = '';
  if (room?.key === r.key) return;
  if (room && session.rooms.indexOf(r) >= FOLLOWED_ROOMS) follow(r.key);
  room = new Room(r.key, () => room.key === r.key && paint());
  painted.clear();
  ui.list.replaceChildren();
  typing.clear();
  paintTyping();
  unread.delete(r.key);
  stopDraft();
  ui.title.textContent = session.rooms.length > 1 ? r.title : settings.title;
  paintRooms();
  followPresence();
  await attempt(async () => {
    await room.open();
    toBottom();
  });
}

function live() {
  return pusher?.connection.state === 'connected';
}

async function start() {
  await findToken();
  try {
    session = await startSession(params.get('room') || '');
  } catch (err) {
    ui.bottom.replaceChildren();
    ui.list.replaceChildren(err.reason === 'signin' ? signInCard(t.signInRead) : h('p', { class: 'empty' }, t.errors[err.reason] || t.errors.unavailable));
    return;
  }
  if (!session.rooms.length) {
    ui.list.replaceChildren(h('p', { class: 'empty' }, t.errors.room));
    return;
  }
  pusher?.disconnect();
  pusher = connect(settings);
  pusher.connection.bind('state_change', ({ current }) => {
    root.classList.toggle('offline', current !== 'connected' && current !== 'connecting');
  });
  const wanted = session.rooms.find((r) => r.id === params.get('room')) || session.rooms[0];
  room = undefined;
  presence = undefined;
  const opened = openRoom(wanted);
  session.rooms.slice(0, FOLLOWED_ROOMS).forEach((r) => follow(r.key));
  if (session.rooms.indexOf(wanted) >= FOLLOWED_ROOMS) follow(wanted.key);
  paintBottom();
  await opened;
}

let lastPoll = Date.now();
setInterval(() => {
  if (typing.size) paintTyping();
  if (document.hidden || !room?.loaded || Date.now() - lastPoll < (live() ? POLL_LIVE_MS : POLL_OFFLINE_MS)) return;
  lastPoll = Date.now();
  room.sync().catch(() => {});
}, 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && room) room.sync().catch(() => {});
});

ui.scroll.dataset.offline = t.offline;
onSite('hello', ({ signIn }) => {
  siteCanSignIn = Boolean(signIn);
  if (session && !session.can_write) paintBottom();
});
onSite('token', () => start());
tellSite('ready');
start();
