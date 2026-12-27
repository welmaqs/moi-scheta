// Хранение на устройстве. Основное место IndexedDB, второе localStorage, плюс копия на каждый день работы.
import { emptyState, migrate, validate } from './actions.js';
import { crc32, bytes } from './zip.js';
import { today } from './dates.js';

const DB = 'moi-scheta', MIRROR = 'moi-scheta-mirror', KEEP = 90;
let db = null, state = emptyState(), saving = Promise.resolve();
const subs = new Set();
let channel = null;
export const status = { error: null };

const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('snaps'); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => no(r.error);
  });
}
const done = (tx) => new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });

export const get = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const emit = (why) => subs.forEach((f) => f(state, why));

async function read() {
  let a = null, b = null;
  try { a = await req(db.transaction('kv').objectStore('kv').get('state')); } catch { /* возьмём зеркало */ }
  try { b = JSON.parse(localStorage.getItem(MIRROR) || 'null'); } catch { /* зеркала нет */ }
  const good = [a, b].filter((x) => x && !validate(x)).sort((x, y) => y.rev - x.rev);
  if (good.length && db && a?.rev !== good[0].rev) queueMicrotask(() => { saving = saving.catch(() => {}).then(() => persist(good[0])).catch(() => {}); }); // хранилища разошлись: выравниваем по новому
  return good[0] || null;
}

export async function load() {
  try { db = await open(); } catch (e) { status.error = e; }
  const s = await read();
  if (s) {
    const before = s.schema;
    if (db && before !== emptyState().schema) await snapshot(s, 'перед обновлением');
    state = migrate(s);
  }
  if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(DB);
  channel?.addEventListener('message', async () => { const n = await read(); if (n && n.rev > state.rev) { state = n; emit('other'); } });
  navigator.storage?.persist?.().catch(() => {});
  return state;
}

async function snapshot(s, why) {
  if (!db || !s.objects.length) return;
  const tx = db.transaction('snaps', 'readwrite'), st = tx.objectStore('snaps');
  st.put({ at: new Date().toISOString(), why, state: s }, new Date().toISOString());
  // За каждый прошлый день остаются первая и две последние копии, за сегодня все, всего не больше KEEP
  const keys = await req(st.getAllKeys()), byDay = {}, now = new Date().toISOString().slice(0, 10); keys.forEach((k) => (byDay[k.slice(0, 10)] ||= []).push(k));
  const extra = Object.entries(byDay).flatMap(([d, l]) => (d === now ? l.slice(3, -12) : l.slice(1, -2))), rest = keys.filter((k) => !extra.includes(k));
  [...extra, ...rest.slice(0, Math.max(0, rest.length - KEEP))].forEach((k) => st.delete(k));
  await done(tx);
}
export async function snapshots() {
  if (!db) return [];
  const st = db.transaction('snaps').objectStore('snaps');
  return (await req(st.getAll())).reverse();
}

async function persist(s) {
  const text = JSON.stringify(s);
  let ok = false;
  try { localStorage.setItem(MIRROR, text); ok = true; } catch { /* место кончилось, есть основное */ }
  if (db) { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(JSON.parse(text), 'state'); await done(tx); ok = true; }
  if (!ok) throw new Error('Память устройства недоступна');
}

// Изменить данные: fn правит черновик; если что-то пошло не так, старые данные остаются нетронутыми.
export function change(fn, why = '') {
  const draft = structuredClone(state);
  const result = fn(draft);
  const prev = state;
  draft.rev = prev.rev + 1; draft.updatedAt = new Date().toISOString();
  const day = today();
  const needSnap = draft.settings.snapDay !== day || why;
  draft.settings.snapDay = day;
  state = draft;
  try { localStorage.setItem(MIRROR, JSON.stringify(draft)); } catch { /* ниже есть основное хранилище */ } // сразу, чтобы не потерять при закрытии
  saving = saving.catch(() => {}).then(async () => {
    try {
      if (needSnap) await snapshot(prev, why || 'начало дня');
      await persist(draft); status.error = null; channel?.postMessage(draft.rev);
    } catch (e) { status.error = e; emit('error'); }
  });
  emit('change');
  return result;
}
export const settled = () => saving;
export const replaceAll = (next, why) => change((s) => { const keep = s.rev, own = ['link', 'from'].map((k) => [k, s.settings[k]]); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, structuredClone(next)); s.rev = keep; migrate(s); for (const [k, v] of own) if (v && !s.settings[k]) s.settings[k] = v; }, why);

export function pack(s, version) {
  const text = JSON.stringify(s);
  return JSON.stringify({ format: 'moi-scheta-copy', version, savedAt: new Date().toISOString(), check: crc32(bytes(text)), state: s });
}
export function unpack(text) {
  let f;
  try { f = JSON.parse(text); } catch { return { error: 'Файл не читается. Выберите файл, который заканчивается на .json' }; }
  if (f?.format !== 'moi-scheta-copy') return { error: 'Это не копия данных «Моих счетов».' };
  if (f.check !== undefined && crc32(bytes(JSON.stringify(f.state))) !== f.check) return { error: 'Файл повреждён: контрольная сумма не сошлась. Возьмите другую копию.' };
  const bad = validate(f.state);
  return bad ? { error: bad } : { state: migrate(f.state), savedAt: f.savedAt };
}
