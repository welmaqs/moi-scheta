import { h, icon, link, btn, ask, toast, letters as spell, still } from '../ui.js';
import * as store from '../store.js';
import * as A from '../actions.js';
import { checkMonth } from '../checks.js';
import { calcMonth } from '../calc.js';
import { money, sub, str, isZero } from '../num.js';
import { plural } from '../words.js';
import { monthTitle, monthWord, addMonths, monthsBetween, today, monthIn, longDate } from '../dates.js';
import { facts, current } from '../theme.js';
import { openPicture, sign } from './gallery.js';
import { share } from '../share.js';
import { NEWS, VERSION } from '../whatsnew.js';
import { letters } from './contact.js';
import * as online from '../link.js';

// Подпись к обновлению каждый раз немного другая
export const gift = (s, n) => { const g = s.settings.gifts || []; return g.length ? g[n % g.length] : ''; };

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const greet = () => { const t = new Date().getHours(); return t < 5 ? 'Доброй ночи' : t < 12 ? 'Доброе утро' : t < 17 ? 'Добрый день' : t < 23 ? 'Добрый вечер' : 'Доброй ночи'; };

const most = (c) => { const top = c.rows.reduce((a, r) => (Number(r.sum || 0) > Number(a.sum || 0) ? r : a), c.rows[0]); return c.ready && c.rows.length > 1 && Number(top.sum) > 0 ? h('p', { class: 'most' }, `Больше всего: ${top.line.title.toLowerCase()}, ${money(top.sum)} ₽`) : ''; };
// Сравнение с прошлым месяцем: по нему сразу видно, если цифра вписана не та
const inMonth = (ym) => monthWord(ym).replace(/[ьй]$/, '') + 'е';
function versus(o, all, ym, c) {
  const pm = addMonths(ym, -1); if (!c.ready || !all[pm]) return null;
  const p = calcMonth(o, all[pm]); if (!p.ready) return null;
  const d = sub(c.total, p.total); if (isZero(d)) return h('p', { class: 'most' }, `Столько же, сколько в ${inMonth(pm)}`);
  return h('p', { class: 'most' }, `На ${money(str(d).replace('-', ''))} ₽ ${str(d)[0] === '-' ? 'меньше' : 'больше'}, чем в ${inMonth(pm)}`);
}
// Строчки под приветствием сменяют друг друга
let greeted = '';
function ticker() {
  const list = facts(longDate, today, (n) => `${n} ${plural(n, ['минуту', 'минуты', 'минут'])}`), box = h('div', { class: 'ticker' }, h('p', {}, list[0])); let i = 0;
  const step = () => { if (still() || document.hidden) return; const was = box.firstChild, next = h('p', { class: 'next' }, list[++i % list.length]); box.append(next); void next.offsetWidth; next.className = ''; was.className = 'gone'; setTimeout(() => was.remove(), 750); };
  const timer = setInterval(step, 6500);
  return { box, stop: () => clearInterval(timer) };
}

// Начать месяц. Если после последнего был перерыв, спрашиваем, какой именно.
export async function startMonth(objId, go) {
  const s = store.get(), last = A.lastYm(s, objId), cur = today().slice(0, 7);
  let ym;
  if (last && A.monthsOf(s, objId)[last].status !== 'closed' && !calcMonth(A.getObj(s, objId), A.monthsOf(s, objId)[last]).ready) {
    const v = await ask(`За ${monthIn(last)} ещё не всё вписано`, ['Новый месяц берёт оттуда начальные показания. Лучше сначала дописать.'], [{ label: `Дописать ${monthWord(last)}`, kind: 'main', value: 'old' }, { label: 'Всё равно начать новый', value: 'new' }, { label: 'Отмена', value: null }]);
    if (v === 'old') go(`#/o/${objId}/${last}`); if (v !== 'new') return;
  }
  if (last && monthsBetween(last, cur) <= 1) ym = addMonths(last, 1);
  else {
    const have = A.monthsOf(s, objId), opts = [];
    for (let k = addMonths(cur, 1), i = 0; i < 14; i++, k = addMonths(k, -1)) if (!have[k]) opts.push(k);
    const sel = h('select', { class: 'inp', 'aria-label': 'Месяц' }, opts.map((k) => h('option', { value: k, selected: k === cur }, monthTitle(k))));
    ym = await ask('За какой месяц счёт?', [last ? `Последний записанный месяц: ${monthIn(last)}. Начальные показания возьмутся оттуда, их можно будет исправить.` : 'Выберите месяц, за который вписываете показания.', sel],
      [{ label: 'Начать этот месяц', kind: 'main', get: () => sel.value }, { label: 'Отмена', value: null }]);
    if (!ym) return;
  }
  // Прошлый месяц готов и вопросов к нему нет: закрывается сам
  const was = last && ym > last && A.monthsOf(s, objId)[last], k = was && was.status !== 'closed' && !was.note && checkMonth(A.getObj(s, objId), A.monthsOf(s, objId), last), shut = k && !k.issues.length;
  store.change((d) => { if (shut) A.closeMonth(d, objId, last); A.createMonth(d, objId, ym); });
  if (shut) { online.event('closed', `${A.getObj(s, objId).name}, ${monthTitle(last).toLowerCase()}: ${money(k.total)} ₽, счёт № ${was.billNo}`); toast(`${monthTitle(last)} закрыт, цифры сохранены`); }
  go(`#/o/${objId}/${ym}`);
}

function board(s, o, go) {
  const last = A.lastYm(s, o.id), all = A.monthsOf(s, o.id);
  const b = h('section', { class: 'board', 'aria-label': o.name }, h('div', { class: 'top' }, h('h2', {}, o.name), last && h('span', { class: 'tag ' + (all[last].status === 'closed' ? 'closed' : 'open') }, all[last].status === 'closed' ? [icon('lock'), 'закрыт'] : 'в работе')));
  if (!last) { b.append(h('p', {}, 'Здесь пока нет ни одного месяца.'), h('div', { class: 'row' }, btn('Начать первый месяц', () => startMonth(o.id, go), { kind: 'main' }))); return b; }
  const m = all[last], c = checkMonth(o, all, last), url = `#/o/${o.id}/${last}`;
  const readings = c.errors.filter((e) => e.field.endsWith('.end')).length;
  if (m.status === 'closed') {
    const near = monthsBetween(last, today().slice(0, 7)) <= 1;
    b.append(h('p', { class: 'now' }, `Счёт за ${monthIn(last)}`), h('p', { class: 'big' }, money(c.total) + ' ₽'), share(c.rows).el, versus(o, all, last, c) || most(c),
      h('div', { class: 'row' }, btn(near ? `Начать ${monthWord(addMonths(last, 1))}` : 'Начать новый месяц', () => startMonth(o.id, go), { kind: 'main', ic: 'plus' }), link('Документы', url + '/docs', { ic: 'doc' })));
  } else if (c.errors.length) {
    b.append(h('p', { class: 'now' }, readings ? `${monthTitle(last)}: осталось вписать ${readings} ${plural(readings, ['показание', 'показания', 'показаний'])}` : `${monthTitle(last)}: осталось заполнить номера и даты`),
      c.partial !== '0' && h('p', { class: 'big' }, money(c.partial) + ' ₽') || '', share(c.rows).el, h('div', { class: 'row' }, link(`Продолжить ${monthWord(last)}`, url, { kind: 'main', ic: 'pen' })));
  } else {
    b.append(h('p', { class: 'now' }, `${monthTitle(last)} посчитан`), h('p', { class: 'big' }, money(c.total) + ' ₽'), share(c.rows).el, versus(o, all, last, c) || most(c),
      h('div', { class: 'row' }, link(`Открыть ${monthWord(last)}`, url, { kind: 'main' }), link('Документы', url + '/docs', { ic: 'doc' })));
  }
  // Следующий месяц можно начать, как только этот посчитан или наступил новый
  const cur = today().slice(0, 7), next = m.status !== 'closed' && (cur > last || !c.errors.length) ? btn(monthsBetween(last, cur) <= 1 ? `Начать ${monthWord(addMonths(last, 1))}` : 'Начать новый месяц', () => startMonth(o.id, go), { kind: 'quiet' }) : null;
  const open = Object.keys(all).filter((k) => k !== last && all[k].status !== 'closed').sort();
  if (next || open.length) b.append(h('div', { class: 'foot' }, open.length ? h('span', { class: 'soft' }, 'Не закрыт ', open.map((k, i) => [i ? ', ' : '', h('a', { href: `#/o/${o.id}/${k}` }, monthIn(k))])) : h('span'), next));
  return b;
}

// Про значок спрашиваем на каждом устройстве один раз
const iconAsked = (set) => { try { if (set) localStorage.setItem('moi-scheta-icon', '1'); return !!localStorage.getItem('moi-scheta-icon'); } catch { return true; } };
export function home({ go, install, refresh }) {
  const s = store.get(), seen = s.settings.seenVersion;
  const fresh = seen && seen !== VERSION ? NEWS.slice(0, Math.max(0, NEWS.findIndex((n) => n.version === seen)) || 1) : [];
  if (!seen || fresh.length) queueMicrotask(() => { if (!seen) store.change((d) => { d.settings.seenVersion = VERSION; }); });
  const hi = `${greet()}${s.settings.hello ? ', ' + s.settings.hello : ''}`, fresh1 = greeted !== hi, tick = ticker(); greeted = hi;
  const el = h('div', {},
    h('div', { class: 'hello' }, h('h1', { 'aria-label': hi }, fresh1 ? spell(hi) : hi), tick.box, h('button', { type: 'button', class: 'caption', title: 'Посмотреть картину целиком', onclick: () => openPicture(refresh) }, icon('eye'), sign(current()))),
    h('div', { class: 'over' },
    fresh.length > 0 && h('section', { class: 'panel svc-harm news' }, h('h2', {}, gift(s, NEWS.length) || 'Приложение обновилось'), gift(s, NEWS.length) && h('p', {}, 'Приложение обновилось, вот что нового:'), h('ul', {}, fresh.flatMap((n) => n.notes).map((t) => h('li', {}, t))),
      h('div', {}, btn('Понятно', (e) => { store.change((d) => { d.settings.seenVersion = VERSION; }); e.target.closest('.news').remove(); }))),
    letters(refresh),
    online.on() && !s.settings.linkSeen && h('section', { class: 'panel letter' }, h('h2', {}, `${online.from().nom} на связи`), h('p', {}, `Копия счетов сама уходит ${online.from().dat}, чтобы помочь, если что-то не сойдётся. Выключить можно на странице «Написать ${online.from().dat}».`), h('div', {}, btn('Понятно', (e) => { store.change((d) => { d.settings.linkSeen = true; }); install?.ready ? refresh() : e.target.closest('.panel').remove(); }))),
    install?.ready && !iconAsked() && (s.settings.linkSeen || !online.on()) && h('section', { class: 'panel letter icon-ask' }, h('h2', {}, 'Значок на экран'), h('p', {}, 'Счета будут открываться одним нажатием.'),
      h('div', { class: 'row' }, btn('Поставить', async () => { iconAsked(true); await install.run(); refresh(); }, { kind: 'main' }), btn('Не надо', () => { iconAsked(true); refresh(); }, { kind: 'quiet' }))),
    h('div', { class: 'boards' }, s.objects.filter((o) => !o.hidden).sort((a, b) => a.order - b.order).map((o) => board(s, o, go)))));
  return { title: '', el, leave: tick.stop };
}
