// Все изменения данных. Функции меняют переданное состояние и пишут строку в журнал.
import { fmt, cmp } from './num.js';
import { calcMonth, objectFor } from './calc.js';
import { lastDay, firstOfNext, monthIn, monthTitle, ymParts } from './dates.js';

export const SCHEMA = 1;
export const emptyState = () => ({ format: 'moi-scheta', schema: SCHEMA, rev: 0, updatedAt: '', settings: {}, objects: [], months: {}, journal: [] });

// Часы устройства могут врать, тогда время поправляется по ответу ящика.
export const time = { skew: 0 };
const now = () => new Date(Date.now() + time.skew).toISOString();
export const getObj = (s, id) => s.objects.find((o) => o.id === id);
export const monthsOf = (s, id) => s.months[id] || {};
export const monthKeys = (s, id) => Object.keys(monthsOf(s, id)).sort();
export const lastYm = (s, id) => monthKeys(s, id).pop() || null;

export function log(s, objId, ym, text) {
  s.journal.push({ at: now(), obj: objId || null, ym: ym || null, text });
  if (s.journal.length > 4000) s.journal.splice(0, s.journal.length - 4000);
}
// Рядом с каждым вписанным числом запоминается время: по нему соединяются телефон и компьютер.
const touch = (m, ...keys) => { m.updatedAt = now(); for (const k of keys) (m.t ||= {})[k] = m.updatedAt; };

// «2/11» за ноябрь превращается в «2/12» за декабрь. Обычный порядковый номер угадать нельзя, его предлагаем кнопкой.
export function nextNo(no, prevYm, ym) {
  const m = /^(.*?)(\d{1,2})$/.exec(no || '');
  if (!m || !/[/.\-]$/.test(m[1]) || +m[2] !== ymParts(prevYm)[1]) return null;
  return m[1] + ymParts(ym)[1];
}
export const plusOne = (no) => (/^\d+$/.test(no || '') ? String(BigInt(no) + 1n) : null);

export function createMonth(s, objId, ym) {
  const o = getObj(s, objId), all = (s.months[objId] ||= {});
  if (all[ym]) return all[ym];
  const prevYm = Object.keys(all).filter((k) => k < ym).sort().pop() || null;
  const nextYm = Object.keys(all).filter((k) => k > ym).sort()[0] || null;
  const src = all[prevYm || nextYm] || null;
  const srcObj = src ? objectFor(o, src) : o;
  const m = { status: 'open', createdAt: now(), actNo: '', calcNo: '', billNo: '', actDate: lastDay(ym), billDate: o.docs.billDateRule === 'manual' ? '' : firstOfNext(ym), lines: {} };
  const c = src ? calcMonth(srcObj, src) : null;
  for (const l of o.lines) {
    const v = src?.lines[l.id] || {};
    const row = { coef: v.coef ?? l.coef, loss: v.loss ?? l.loss };
    if (v.tariff) row.tariff = v.tariff;
    if (v.ownTariff) row.ownTariff = true;
    if (l.kind === 'meter') row.start = (prevYm && c.byId[l.id]?.end) || '';
    m.lines[l.id] = row;
  }
  if (prevYm) { m.actNo = nextNo(src.actNo, prevYm, ym) || ''; m.calcNo = nextNo(src.calcNo, prevYm, ym) || ''; }
  touch(m); all[ym] = m;
  log(s, objId, ym, 'Начат новый месяц');
  return m;
}

function editable(s, objId, ym) {
  const m = monthsOf(s, objId)[ym];
  if (!m) throw new Error('Нет такого месяца');
  if (m.status === 'closed') throw new Error('Месяц закрыт');
  return m;
}

// Конечное показание само становится начальным следующего месяца, если тот ещё не закрыт и начальное там не правили отдельно.
function carry(s, objId, ym, lineId, was, val) {
  const nextYm = monthKeys(s, objId).find((k) => k > ym);
  if (!nextYm) return;
  const n = monthsOf(s, objId)[nextYm], v = n.lines[lineId];
  if (!v || n.status === 'closed') return;
  if ((v.start || '') === (was || '')) { v.start = val; touch(n, `${lineId}|start`); log(s, objId, nextYm, `${getObj(s, objId).lines.find((l) => l.id === lineId).title}: начальное теперь ${fmt(val) || 'пусто'}, взято из прошлого месяца`); }
}

const FIELD = { start: 'начальное', end: 'новое показание', tariff: 'тариф', coef: 'коэффициент', loss: 'потери' };
export function setLine(s, objId, ym, lineId, field, value) {
  const m = editable(s, objId, ym), v = (m.lines[lineId] ||= {}), was = v[field] || '';
  if (was === (value || '')) return false;
  v[field] = value || '';
  if (field === 'end') carry(s, objId, ym, lineId, was, v.end);
  touch(m, `${lineId}|${field}`);
  const l = getObj(s, objId).lines.find((x) => x.id === lineId);
  log(s, objId, ym, `${l.title}: ${FIELD[field]} ${was ? `${fmt(was)} → ` : ''}${fmt(value) || 'пусто'}`);
  return true;
}
export function setOwnTariff(s, objId, ym, lineId, on, value) {
  const m = editable(s, objId, ym), v = (m.lines[lineId] ||= {});
  if (on) { v.ownTariff = true; v.tariff = value; } else { delete v.ownTariff; delete v.tariff; }
  touch(m, `${lineId}|tariff`);
  log(s, objId, ym, `${getObj(s, objId).lines.find((x) => x.id === lineId).title}: ${on ? 'свой тариф ' + fmt(value) : 'тариф снова общий'}`);
}
export function setReplaced(s, objId, ym, lineId, rep) {
  const m = editable(s, objId, ym), v = m.lines[lineId];
  if (rep) v.replaced = { oldEnd: rep.oldEnd || '', newStart: rep.newStart || '' }; else delete v.replaced;
  touch(m, `${lineId}|replaced`);
  log(s, objId, ym, `${getObj(s, objId).lines.find((x) => x.id === lineId).title}: ${rep ? `счётчик заменён, старый ${fmt(rep.oldEnd)}, новый с ${fmt(rep.newStart)}` : 'замена счётчика отменена'}`);
}
const HEAD = { actNo: 'номер акта', calcNo: 'номер акта-расчёта', billNo: 'номер счёта', actDate: 'дата акта', billDate: 'дата счёта', note: 'заметка' };
export function setHead(s, objId, ym, field, value) {
  const m = editable(s, objId, ym), was = m[field] || '';
  if (was === value) return false;
  m[field] = value; touch(m, field);
  log(s, objId, ym, `${HEAD[field][0].toUpperCase()}${HEAD[field].slice(1)}: ${was ? was + ' → ' : ''}${value || 'пусто'}`);
  return true;
}

export function closeMonth(s, objId, ym) {
  const m = editable(s, objId, ym), o = getObj(s, objId), c = calcMonth(o, m);
  if (!c.ready) throw new Error('Счёт не готов');
  m.status = 'closed'; m.closedAt = now(); m.statusAt = m.closedAt; m.closedTotal = c.total;
  m.frozen = m.frozen || structuredClone({ name: o.name, lines: o.lines, docs: o.docs }); // открывали снова с прежними реквизитами: они и остаются
  touch(m); log(s, objId, ym, `Месяц закрыт, итог ${fmt(c.total, 2)} ₽`);
}
// Услуги или реквизиты с тех пор поменялись? Тогда при исправлении спрашиваем, какие оставить.
export const cardsMoved = (s, objId, ym) => { const f = monthsOf(s, objId)[ym].frozen, o = getObj(s, objId); return !!f && canon([f.lines, f.docs]) !== canon([o.lines, o.docs]); };
export function reopenMonth(s, objId, ym, keep) {
  const m = monthsOf(s, objId)[ym];
  m.status = 'open'; m.statusAt = now(); if (!keep) delete m.frozen; delete m.closedAt; delete m.closedTotal; touch(m);
  log(s, objId, ym, 'Месяц открыт для исправления');
}
export function removeMonth(s, objId, ym) {
  const m = editable(s, objId, ym);
  delete s.months[objId][ym];
  s.removed = { ...(s.removed || {}), [`${objId}|${ym}`]: now() };
  log(s, objId, ym, 'Месяц удалён');
  return m;
}

export function objectCopy(s, fromId, name) {
  const src = getObj(s, fromId), o = structuredClone(src);
  o.id = 'o' + Date.now().toString(36); o.name = name; o.order = s.objects.length; o.updatedAt = now();
  o.docs.tenantAct = ['Заказчик: ']; o.docs.buyer = ['']; o.docs.corner = '';
  s.objects.push(o); s.months[o.id] = {};
  log(s, o.id, null, `Добавлено помещение «${name}»`);
  return o;
}

// ---- Копия и перенос между устройствами ----
export function validate(s) {
  if (!s || s.format !== 'moi-scheta' || !Array.isArray(s.objects) || typeof s.months !== 'object' || !s.months) return 'Это не копия данных «Моих счетов».';
  if (s.schema > SCHEMA) return 'Копия сделана в более новой версии. Сначала обновите приложение.';
  for (const o of s.objects) {
    if (!o.id || !o.name || !Array.isArray(o.lines) || !o.docs) return 'В копии повреждено описание помещения.';
    for (const [ym, m] of Object.entries(s.months[o.id] || {})) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym) || !m || typeof m.lines !== 'object') return `В копии повреждён месяц ${ym}.`;
      try { calcMonth(o, m); } catch { return `В копии повреждены числа за ${ym}.`; }
    }
  }
  return null;
}

// Соединяет данные двух устройств. Порядок не важен: у обоих получится одно и то же.
// В открытом месяце по каждому числу побеждает то, что вписано позже. Закрытый месяц побеждает открытый, пока его не открыли снова.
export const canon = (x) => (Array.isArray(x) ? `[${x.map(canon)}]` : x && typeof x === 'object' ? `{${Object.keys(x).sort().filter((k) => x[k] !== undefined && x[k] !== '').map((k) => k + ':' + canon(x[k]))}}` : JSON.stringify(x));
const plain = (m) => canon({ ...m, t: undefined, updatedAt: undefined, createdAt: undefined, statusAt: undefined });
const max = (a, b) => ((a || '') > (b || '') ? a : b) || '';
const shut = (m) => m.status === 'closed', statusAt = (m) => m.statusAt || m.closedAt || '';
const PAIR = { tariff: ['tariff', 'ownTariff'] };
function mergeMonth(x, y) {
  if (shut(x) !== shut(y)) { const later = statusAt(x) === statusAt(y) ? (shut(x) ? x : y) : statusAt(x) > statusAt(y) ? x : y; return structuredClone(later); }
  const first = (x.updatedAt || '') === (y.updatedAt || '') ? canon(x) >= canon(y) : (x.updatedAt || '') > (y.updatedAt || ''), n = first ? x : y, o = first ? y : x, out = structuredClone(n);
  out.updatedAt = max(x.updatedAt, y.updatedAt);
  if (shut(x)) return out;
  if (statusAt(o) > statusAt(out)) out.statusAt = o.statusAt;
  for (const [k, at] of Object.entries(o.t || {})) {
    if (at < (n.t?.[k] || '') || (at === n.t?.[k])) continue;
    (out.t ||= {})[k] = at; const [id, f] = k.split('|');
    if (!f) { out[id] = o[id]; continue; }
    const to = (out.lines[id] ||= {}), src = o.lines[id] || {};
    for (const q of PAIR[f] || [f]) if (src[q] === undefined) delete to[q]; else to[q] = structuredClone(src[q]);
  }
  return out;
}
export function merge(a, b) {
  const out = structuredClone(a), rep = { objects: 0, added: [], newer: [], cards: [], gone: [], lost: [], kept: 0, changed: false }, name = (id, ym) => `${getObj(out, id)?.name || 'Помещение'}, ${monthIn(ym)}`;
  out.removed = { ...(a.removed || {}) }; for (const [k, at] of Object.entries(b.removed || {})) out.removed[k] = max(out.removed[k], at);
  for (const o of b.objects) {
    const mine = getObj(out, o.id);
    if (!mine) { out.objects.push(structuredClone(o)); rep.objects++; } else if (canon(mine) !== canon(o) && ((o.updatedAt || '') > (mine.updatedAt || '') || ((o.updatedAt || '') === (mine.updatedAt || '') && canon(o) > canon(mine)))) { for (const k of Object.keys(mine)) delete mine[k]; Object.assign(mine, structuredClone(o)); rep.cards.push(o.name); }
    const mm = (out.months[o.id] ||= {});
    for (const [ym, m] of Object.entries(b.months[o.id] || {})) {
      const was = mm[ym];
      if (!was) { if ((out.removed[`${o.id}|${ym}`] || '') > (m.updatedAt || '')) continue; mm[ym] = structuredClone(m); rep.added.push(name(o.id, ym)); continue; }
      const now = mergeMonth(was, m); mm[ym] = now;
      if (plain(now) !== plain(was)) rep.newer.push(name(o.id, ym)); else rep.kept++;
      for (const l of [was, m]) if (shut(now) && !shut(l) && Object.entries(l.t || {}).some(([k, at]) => at > statusAt(now) && k.includes('|') && (l.lines[k.split('|')[0]]?.[k.split('|')[1]] || '') !== (now.lines[k.split('|')[0]]?.[k.split('|')[1]] || ''))) rep.lost.push(name(o.id, ym));
    }
  }
  for (const [k, at] of Object.entries(out.removed)) { const [id, ym] = k.split('|'), m = out.months[id]?.[ym]; if (m && (m.updatedAt || '') < at) { delete out.months[id][ym]; if (a.months[id]?.[ym]) rep.gone.push(name(id, ym)); rep.added = rep.added.filter((x) => x !== name(id, ym)); } }
  // Прошлый месяц пришёл с другим показанием: переносим его в начало следующего, если там стояло прежнее
  for (const o of out.objects) { const keys = Object.keys(out.months[o.id] || {}).sort(); for (let i = 1; i < keys.length; i++) { const p = out.months[o.id][keys[i - 1]], n = out.months[o.id][keys[i]]; if (shut(n)) continue; for (const l of o.lines) { const end = p.lines[l.id]?.end || '', v = n.lines[l.id], at = p.t?.[`${l.id}|end`] || ''; if (l.kind !== 'meter' || !v || !end || !at || v.start === end || (n.t?.[`${l.id}|start`] || '') >= at) continue; if ([a, b].some((s) => (s.months[o.id]?.[keys[i - 1]]?.lines[l.id]?.end || '') === (v.start || ''))) { v.start = end; (n.t ||= {})[`${l.id}|start`] = at; n.updatedAt = max(n.updatedAt, at); } } } }
  const seen = new Set(out.journal.map((j) => j.at + j.text));
  out.journal = [...out.journal, ...b.journal.filter((j) => !seen.has(j.at + j.text))].sort((x, y) => (x.at + x.text < y.at + y.text ? -1 : 1)).slice(-4000);
  out.settings = { ...b.settings, ...out.settings };
  const core = (s) => canon([[...s.objects].sort((x, y) => (x.id < y.id ? -1 : 1)), s.months, s.removed || {}, s.journal.map((j) => j.at + j.text).sort()]);
  rep.changed = core(out) !== core(a); rep.months = rep.added.length + rep.newer.length + rep.gone.length + rep.cards.length + rep.objects > 0;
  return { state: out, report: rep };
}
// Исправление по просьбе человека встаёт без вопросов. base — месяцы, с которых его делали. Что человек за это время вписал сам, остаётся как у него; список таких мест в kept.
const bare = (m) => canon({ ...m, t: undefined, updatedAt: undefined, createdAt: undefined, statusAt: undefined, closedAt: undefined });
export function byRequest(cur, sent, base) {
  const fix = structuredClone(sent), kept = [], at = now(); delete fix.auto; fix.objects = structuredClone(cur.objects); fix.removed = {};
  for (const [id, all] of Object.entries(fix.months)) {
    const o = getObj(cur, id); if (!o) { delete fix.months[id]; continue; }
    let own = null; // месяц, который остался как у человека: из него берутся начальные показания следующего
    for (const ym of Object.keys(all).sort()) {
      const f = all[ym], b = base[id]?.[ym], c = cur.months[id]?.[ym], name = `${o.name}, ${monthTitle(ym).toLowerCase()}`;
      const mine = (why) => { kept.push(why ? `${name}: ${why}` : name); if (c) { const m = structuredClone(c); m.updatedAt = at; m.statusAt = at; for (const k of Object.keys(m.t || {})) m.t[k] = at; all[ym] = m; } else delete all[ym]; own = c || null; }; // время новое: иначе на втором устройстве победило бы исправление
      if (b && bare(b) === bare(f)) { if (c) all[ym] = structuredClone(c); else delete all[ym]; own = null; continue; } // этот месяц исправление не трогает
      if (!c) { if (b || cur.removed?.[`${id}|${ym}`]) mine(); continue; }
      if (bare(c) === bare(f)) { all[ym] = structuredClone(c); own = null; continue; }
      if (shut(c) || shut(f) || (b && shut(b))) { if (!b || bare(c) !== bare(b)) { mine(); continue; } own = null; continue; }
      for (const [k, t] of Object.entries(c.t || {})) {
        const [l, q] = k.split('|'), get = (m) => (q ? m.lines[l]?.[q] : m[l]);
        if (t <= (b?.t?.[k] || '') || canon(get(c) || '') === canon(get(f) || '')) continue;
        if (q !== 'start' && f.t?.[k] && f.t[k] !== b?.t?.[k]) kept.push(`${name}: ${q ? `${o.lines.find((x) => x.id === l)?.title || l}, ${FIELD[q] || q}` : HEAD[l] || l}`);
        if (q) (f.lines[l] ||= {})[q] = structuredClone(get(c)); else f[l] = get(c);
        (f.t ||= {})[k] = at; f.updatedAt = at;
      }
      if (own) { for (const l of o.lines) if (l.kind === 'meter' && own.lines[l.id]?.end && f.lines[l.id]) { f.lines[l.id].start = own.lines[l.id].end; (f.t ||= {})[`${l.id}|start`] = at; } f.updatedAt = at; }
      own = null;
    }
  }
  return { fix, kept };
}
export const changesOf = (r) => [...r.added.map((x) => 'Добавится: ' + x), ...r.newer.map((x) => 'Обновится: ' + x), ...r.gone.map((x) => 'Удалится: ' + x), ...r.cards.map((x) => 'Обновятся реквизиты и услуги: ' + x)];

// Человек вернул прежнее состояние: оно становится самым свежим, иначе другое устройство вернуло бы всё назад.
export function asNewest(cur, next) {
  const s = structuredClone(next), at = now(); s.removed = { ...(cur.removed || {}), ...(s.removed || {}) };
  for (const o of s.objects) {
    if (canon(getObj(cur, o.id)) !== canon(o)) o.updatedAt = at;
    for (const [ym, m] of Object.entries((s.months[o.id] ||= {}))) {
      const c = cur.months[o.id]?.[ym]; if (c && plain(c) === plain(m)) { s.months[o.id][ym] = structuredClone(c); continue; }
      m.updatedAt = at; m.statusAt = at; m.t = {}; for (const h of Object.keys(HEAD)) m.t[h] = at; for (const l of Object.keys(m.lines)) for (const f of [...Object.keys(FIELD), 'replaced']) m.t[`${l}|${f}`] = at;
    }
    for (const ym of Object.keys(cur.months[o.id] || {})) if (!s.months[o.id][ym]) s.removed[`${o.id}|${ym}`] = at;
  }
  const seen = new Set(s.journal.map((j) => j.at + j.text)); s.journal = [...s.journal, ...cur.journal.filter((j) => !seen.has(j.at + j.text))].sort((x, y) => (x.at + x.text < y.at + y.text ? -1 : 1)).slice(-4000);
  return s;
}

// Переход со старых версий данных. Каждый шаг поднимает schema на единицу; шаги никогда не удаляются.
const STEPS = {
  // 1: (s) => { ...; s.schema = 2; },
};
export function migrate(s) {
  let guard = 0;
  while (s.schema < SCHEMA && STEPS[s.schema] && guard++ < 100) STEPS[s.schema](s);
  s.journal ||= []; s.settings ||= {}; s.months ||= {};
  return s;
}
export { cmp };
export function addObject(s, o) { o.order = s.objects.length; s.objects.push(o); s.months[o.id] = {}; log(s, o.id, null, `Добавлено помещение «${o.name}»`); return o; }
