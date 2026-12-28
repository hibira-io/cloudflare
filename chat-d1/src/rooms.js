// Shared by the Hibira chat templates: which rooms a visitor may open.
//
// ROOMS lists them: "general=Lobby,team-{org_id}=Team". {claim} is a claim of
// the visitor's login token; a claim that holds a list gives one room per
// entry, and a visitor without the claim doesn't get the room.
// PAGE_ROOMS are names a page may open by itself with data-room, such as
// "product-*". Their conversations have a prefix of their own (page-), so no
// PAGE_ROOMS pattern can ever reach a room from ROOMS.

import { createHash } from 'node:crypto';
import { claim, escape, list } from './auth.js';

const NAME = /^[A-Za-z0-9_-]{1,100}$/;
const MAX_ROOMS = 50;

export function roomsFor(rules, claims) {
  const rooms = new Map();
  for (const rule of list(rules)) {
    const at = rule.indexOf('=');
    const idRule = (at < 0 ? rule : rule.slice(0, at)).trim();
    const titleRule = (at < 0 ? '' : rule.slice(at + 1)).trim();
    for (const values of expand(idRule, claims)) {
      const id = fill(idRule, (path) => safeId(values[path]));
      if (!NAME.test(id) || rooms.has(id) || rooms.size >= MAX_ROOMS) continue;
      const title = titleRule ? fill(titleRule, (path) => String(values[path] ?? plain(claim(claims, path)) ?? '')) : id;
      rooms.set(id, { id, key: `room-${id}`, title: title.slice(0, 100) });
    }
  }
  return [...rooms.values()];
}

export function pageRoom(patterns, id) {
  if (!NAME.test(id)) return null;
  const hit = list(patterns).some((p) => new RegExp(`^${p.split('*').map(escape).join('[A-Za-z0-9_-]+')}$`).test(id));
  return hit ? { id, key: `page-${id}`, title: id } : null;
}

// key is the conversation's ID: room-<id> or page-<id>.
export function findRoom(config, claims, key) {
  const m = String(key).match(/^(room|page)-(.+)$/);
  if (!m) return null;
  if (m[1] === 'page') return pageRoom(config.pageRooms, m[2]);
  return roomsFor(config.rooms, claims).find((r) => r.id === m[2]) || null;
}

// IDs and claims may hold characters a channel name can't. They become _, and
// a short hash keeps two different values from ending up as the same one.
export function safeId(value) {
  const raw = String(value);
  if (/^[A-Za-z0-9_-]{1,64}$/.test(raw)) return raw;
  const safe = raw.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 55);
  return `${safe}-${createHash('sha256').update(raw).digest('hex').slice(0, 8)}`;
}

function expand(rule, claims) {
  let sets = [{}];
  for (const path of new Set([...rule.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]))) {
    const value = claim(claims, path);
    const options = (Array.isArray(value) ? value : [value]).map(plain).filter((v) => v !== undefined && v !== '');
    sets = sets.flatMap((s) => options.map((v) => ({ ...s, [path]: v }))).slice(0, MAX_ROOMS);
  }
  return sets;
}

function fill(rule, value) {
  return rule.replace(/\{([^{}]+)\}/g, (_, path) => value(path));
}

function plain(v) {
  return v === null || typeof v === 'object' ? undefined : v;
}
