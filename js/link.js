// Связь с тем, кто помогает: копия счетов уходит сама, обратно приходят письма с исправлениями.
// Адрес и ключ лежат в файле данных (settings.link), в самом приложении их нет.
import * as store from './store.js';
import * as A from './actions.js';
import { seal, unsealText, sealCopy, unsealCopy } from './crypt.js';
import { calcMonth } from './calc.js';
import { money } from './num.js';
import { monthTitle } from './dates.js';
import { VERSION } from './whatsnew.js';

const KEY = 'moi-scheta-link';
const mem = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
mem.dev ||= [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
mem.events ||= []; mem.acks ||= {}; mem.letters ||= []; mem.diag ||= []; mem.sentRev ??= -1; mem.have ||= {}; mem.talk ||= []; mem.told ||= [];
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* не критично */ } };
const subs = new Set();
export const onLink = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = () => subs.forEach((f) => f());

export const from = () => ({ nom: 'помощник', dat: 'помощнику', ins: 'помощником', acc: 'помощника', ...store.get().settings.from });
export const conf = () => store.get().settings.link || null;
export const on = () => !!conf()?.url && !!conf().key && conf().on !== false;
export const info = () => ({ sentAt: mem.sentAt || null, waiting: store.get().rev !== mem.sentRev || mem.events.length > 0, letters: mem.letters, error: mem.error || null, talk: mem.talk.map((x) => ({ ...x, sent: !mem.events.some((e) => e.at === x.at) })) });

export function trouble(e) { mem.diag = [...mem.diag, { at: new Date().toISOString(), where: place(), text: String(e?.stack || e?.message || e).slice(0, 600) }].slice(-10); keep();
  // О каждом новом сбое один раз сообщаем сами, даже если человек его не заметил
  const what = String(e?.message || e).slice(0, 200), id = VERSION + '|' + what;
  if (/ResizeObserver|Script error/.test(what) || mem.told.includes(id) || !on()) return;
  mem.told = [...mem.told, id].slice(-40); event('error', `Сбой в приложении: ${what}\n${String(e?.stack || '').slice(0, 500)}\n${where()}`); }
// Где человек был и с какого устройства пишет: чтобы не расспрашивать его об этом
let screen = '#/'; export const visited = (hash, title) => { if (hash !== '#/link') screen = `${title || 'Главная'} (${hash})`; };
export const where = () => `Экран: ${screen}. Версия ${VERSION}. ${/Mobi|Android/.test(navigator.userAgent) ? 'Телефон' : 'Компьютер'}, окно ${innerWidth}×${innerHeight}. ${navigator.userAgent}`;
addEventListener('error', (e) => trouble(e.error || e.message));
addEventListener('unhandledrejection', (e) => trouble(e.reason));

const lock = () => conf()?.key;
const own = (state) => { const s = structuredClone(state); delete s.settings.link; return s; };

export const summary = (s) => s.objects.filter((o) => !o.hidden).flatMap((o) => { const ym = A.lastYm(s, o.id); if (!ym) return []; const m = s.months[o.id][ym], c = calcMonth(o, m); return [`${o.name}, ${monthTitle(ym).toLowerCase()}: ${c.ready ? money(c.total) + ' ₽' : 'не заполнен'}, счёт № ${m.billNo || 'нет'}, ${m.status === 'closed' ? 'закрыт' : 'в работе'}`]; });

let busy = null, again = false, timer = 0;
export function push() {
  if (!on() || !store.get().objects.length) return Promise.resolve(false);
  if (busy) { again = true; return busy; }
  busy = send().finally(() => { busy = null; if (again) { again = false; push(); } });
  return busy;
}
async function send() {
  const s = store.get(), c = conf(), k = lock(), rev = s.rev, events = [...mem.events], acks = { ...mem.acks };
  try {
    const meta = { v: VERSION, rev, at: s.updatedAt, ua: navigator.userAgent.slice(0, 200), screen: `${innerWidth}x${innerHeight}`, sum: summary(s), diag: mem.diag, store: store.status.error ? String(store.status.error) : '' };
    const q = { t: c.token, op: 'put', dev: mem.dev, have: mem.have, acks, events: await Promise.all(events.map(async (e) => ({ kind: e.kind, at: e.at, e: await seal(k, 'event', e.text), mail: e.text }))) };
    if (rev !== mem.sentRev || events.length || mem.diag.length) q.meta = await seal(k, 'meta', JSON.stringify(meta));
    if (rev !== mem.sentRev) q.body = await sealCopy(k, 'copy', store.pack(own(s), VERSION));
    const text = JSON.stringify(q);
    // text/plain: такой запрос браузер отправляет без предварительного вопроса серверу
    const r = await fetch(c.url, { method: 'POST', body: text, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', credentials: 'omit', signal: AbortSignal.timeout(30000), keepalive: text.length < 50000 });
    const a = await r.json();
    if (!a.ok) throw new Error('Ящик ответил: ' + a.error);
    const d = Date.parse(a.now) - Date.now(); if (Number.isFinite(d)) A.time.skew = Math.abs(d) > 90000 ? d : 0;
    if (q.body) mem.sentRev = rev;
    mem.sentAt = new Date().toISOString(); mem.error = null; mem.diag = [];
    mem.events = mem.events.filter((e) => !events.some((x) => x.at === e.at && x.text === e.text));
    for (const x of Object.keys(acks)) delete mem.acks[x];
    for (const l of a.letters || []) if (!mem.letters.some((x) => x.id === l.id) && !acks[l.id]) { try { const n = await sort({ ...l, text: await unsealText(k, 'letter', l.text) }); mem.letters.push(n); } catch (e) { trouble(e); } }
    for (const o of a.others || []) incoming.set(o.dev, o);
    keep(); tell(); takeIn(); return true;
  } catch (e) { mem.error = String(e.message || e); keep(); tell(); return false; }
}

// Письмо бывает трёх видов: просто письмо, исправление с вопросом и исправление, о котором человек сам попросил (state.auto). Последнее встаёт само.
async function sort(l) {
  if (!l.body) return l;
  const r = await openLetter(l); if (r.error || !r.state.auto) { l.hand = true; return l; }
  l.auto = true; const old = r.state.auto.instead || [];
  for (const x of old) if (mem.letters.some((m) => m.id === x)) { mem.letters = mem.letters.filter((m) => m.id !== x); mem.acks[x] = 'заменено новым'; }
  return l;
}
async function openLetter(l) { try { return store.unpack(await unsealCopy(lock(), 'letter', l.body)); } catch (e) { return { error: e.message }; } }
// true: что-то поменялось и экран надо обновить
async function putIn() {
  let any = false;
  for (const l of [...mem.letters]) {
    if (!l.body || l.hand || l.did) continue;
    if (!l.auto) { await sort(l); any = true; keep(); if (l.hand) continue; }
    const r = await openLetter(l); if (busyHands()) return any;
    if (r.error) { l.hand = true; any = true; keep(); continue; }
    const cur = store.get(), { fix, kept } = A.byRequest(cur, r.state, r.state.auto.base);
    const { state, report } = A.merge(cur, fix);
    if (report.months) { A.log(state, null, null, `Внесено по вашей просьбе: ${A.changesOf(report).map((x) => x.replace(/^[^:]+: /, '')).join('; ')}`); store.replaceAll(state, 'перед исправлениями'); await store.settled(); }
    l.did = A.changesOf(report).map((x) => x.replace(/^[^:]+: /, ''));
    l.kept = kept; mem.acks[l.id] = kept.length ? 'внесено, кроме вписанного им' : 'внесено само'; any = true; keep();
    if (kept.length) event('kept', `Дед вписал своё, оставлено как у него: ${kept.join('; ')}`); setTimeout(push, 300);
  }
  return any;
}

// Вписанное на другом устройстве деда. Пока человек печатает или отвечает на вопрос, ждём.
const incoming = new Map(); let touched = 0, taking = false, fresh = () => {};
export const onFresh = (f) => { fresh = f; };
for (const n of ['keydown', 'input', 'pointerdown']) addEventListener(n, () => { touched = Date.now(); }, true);
const busyHands = () => !document.hidden && (!!document.querySelector('dialog[open]') || (document.activeElement?.matches?.('#view input, #view textarea, #view select') && Date.now() - touched < 90000) || Date.now() - touched < 1200);
export async function takeIn() {
  if ((!incoming.size && !mem.letters.some((l) => l.body && !l.hand && !l.did)) || taking || busyHands()) return;
  taking = true;
  try {
    for (const [dev, o] of [...incoming]) {
      let r; try { r = store.unpack(await unsealCopy(lock(), 'copy', o.body)); } catch (e) { r = { error: e.message }; }
      if (r.error) { trouble(new Error('Копия с другого устройства: ' + r.error)); if (!/новой версии/.test(r.error)) mem.have[dev] = o.id; incoming.delete(dev); keep(); continue; }
      if (busyHands()) return;
      const { state, report } = A.merge(store.get(), r.state);
      if (report.changed) { store.replaceAll(state, report.months ? 'перед данными с другого устройства' : ''); fresh(report); }
      mem.have[dev] = o.id; if (incoming.get(dev) === o) incoming.delete(dev); keep();
    }
    if (await putIn()) fresh();
  } finally { taking = false; }
}
export function event(kind, text, say) {
  if (!on()) return;
  const at = new Date().toISOString(); mem.events = [...mem.events, { kind, text, at }].slice(-20);
  if (say) mem.talk = [...mem.talk, { at, text: say, mine: true }].slice(-30);
  keep(); push();
}

// Вход одним нажатием: в ссылке из письма после «#start=» лежат адрес ящика и ключ. На сервер сайта эта часть адреса не уходит.
export const invited = () => /^#start=[\w-]+$/.test(location.hash) && location.hash.slice(7);
// Где человек сейчас, без ключа: ключ не должен попасть ни в экран, ни в письма о сбоях
export function place() { return location.hash.startsWith('#start=') ? '' : location.hash; }
export const code = () => { const c = conf(); return c?.url && c.key ? btoa(JSON.stringify([c.url, c.token, c.key])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ''; };
export async function join(code) {
  let url, token, key; try { [url, token, key] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { throw new Error('ссылка'); }
  const r = await fetch(url, { method: 'POST', body: JSON.stringify({ t: token, op: 'put', dev: mem.dev, have: {}, acks: {}, events: [] }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', credentials: 'omit', signal: AbortSignal.timeout(30000) });
  const a = await r.json(); if (!a.ok) throw new Error('ящик ' + a.error);
  let s = store.get().objects.length ? structuredClone(store.get()) : null;
  for (const o of a.others || []) { const x = store.unpack(await unsealCopy(key, 'copy', o.body)); if (x.error) throw new Error(x.error); s = s ? A.merge(s, x.state).state : x.state; mem.have[o.dev] = o.id; }
  if (!s) throw new Error('пусто');
  s.settings.link = { url, token, key, on: true }; store.replaceAll(s, 'перед входом по ссылке'); await store.settled(); keep(); tell();
}

export async function letterChanges(l) {
  if (!l.body) return null;
  const r = await openLetter(l); if (r.error) return { error: r.error };
  const m = A.merge(store.get(), r.state);
  return { state: m.state, list: A.changesOf(m.report) };
}
export function answer(id, what) { const l = mem.letters.find((x) => x.id === id); if (l) mem.talk = [...mem.talk, { at: l.at || new Date().toISOString(), text: l.text }].sort((a, b) => (a.at < b.at ? -1 : 1)).slice(-30); mem.letters = mem.letters.filter((l) => l.id !== id); mem.acks[id] = what; keep(); tell(); push(); }

export function start() {
  store.subscribe((s, why) => { if (why === 'error') return; clearTimeout(timer); timer = setTimeout(push, 15000); });
  let last = 0; const look = () => { last = Date.now(); push(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (info().waiting) push(); } else if (Date.now() - last > 45000) look(); });
  setInterval(() => { if (!document.hidden && Date.now() - last > 24e4) look(); }, 6e4); setInterval(takeIn, 4000);
  addEventListener('online', look); setTimeout(look, 1500);
}
