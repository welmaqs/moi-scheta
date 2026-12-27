// Остальные разделы: тарифы, журнал, реквизиты, копия данных, помощь, первый запуск.
import { h, icon, serviceIcon, btn, link, ask, toast, saveFile, shareFile, canShare, pickFile, MIME } from '../ui.js';
import * as store from '../store.js';
import * as A from '../actions.js';
import { calcMonth } from '../calc.js';
import { innOk, accountOk } from '../checks.js';
import { fmt, parseUser } from '../num.js';
import { monthIn, longDate, localDay, clock, today, ruDate } from '../dates.js';
import { plural } from '../words.js';
import { VERSION, NEWS } from '../whatsnew.js';
import { blankObject } from '../template.js';
import { gift } from './home.js';
import { push, on as online, from } from '../link.js';
import { applyLook, isStill, file } from '../theme.js';
import { PICTURES } from '../pictures.js';
import { choose } from './gallery.js';

export function tariffs() {
  const s = store.get();
  return { title: 'Тарифы', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Тарифы'), h('p', { class: 'soft' }, 'Новый тариф вписывают в самом месяце, дальше он переносится сам.')),
    s.objects.map((o) => {
      const keys = A.monthKeys(s, o.id), last = keys.at(-1);
      const hist = o.lines.filter((l) => !l.off).map((l) => { const out = []; for (const ym of keys) { const t = calcMonth(o, s.months[o.id][ym]).byId[l.id]?.tariff; if (t && t !== out.at(-1)?.t) out.push({ t, ym }); } return { l, out: out.reverse() }; });
      return h('section', { class: 'stack' }, h('h2', {}, o.name), h('div', { class: 'boards' }, hist.map(({ l, out }) => h('div', { class: `panel rates svc-${l.service}` }, h('h3', { class: 'name' }, serviceIcon(l.service), l.title),
        out.length ? h('ul', { class: 'hist' }, out.map((x) => h('li', {}, h('span', {}, fmt(x.t, 2) + ' ₽'), h('span', {}, `с ${monthIn(x.ym).replace(/^(\S+)/, (w) => genitive(w))}`)))) : h('p', { class: 'soft' }, 'Тариф ещё не указан')))),
      last && s.months[o.id][last].status !== 'closed' && h('div', {}, link(`Изменить в месяце ${monthIn(last)}`, `#/o/${o.id}/${last}`)));
    })) };
}
const genitive = (w) => (/[ьй]$/.test(w) ? w.slice(0, -1) + 'я' : w + 'а');

let jObj = '';
export function journal() {
  const s = store.get(), names = Object.fromEntries(s.objects.map((o) => [o.id, o.name]));
  const box = h('div', { class: 'stack journal' }); let limit = 150;
  const draw = () => {
    const list = s.journal.filter((j) => !jObj || j.obj === jObj).slice().reverse(), days = {};
    list.slice(0, limit).forEach((j) => (days[localDay(j.at)] ||= []).push(j));
    box.replaceChildren(...Object.entries(days).map(([d, js]) => h('section', {}, h('h2', {}, d === today() ? 'Сегодня' : longDate(d)), h('ul', {}, js.map((j) => h('li', {}, h('span', { class: 'soft' }, clock(j.at)), h('div', {}, j.text, j.obj && names[j.obj] && h('small', {}, j.ym && A.monthsOf(s, j.obj)[j.ym] ? h('a', { href: `#/o/${j.obj}/${j.ym}` }, `${names[j.obj]}, ${monthIn(j.ym)}`) : `${names[j.obj]}${j.ym ? ', ' + monthIn(j.ym) : ''}`))))))),
      list.length > limit ? btn('Показать раньше', () => { limit += 300; draw(); }) : '', list.length ? '' : h('p', { class: 'soft' }, 'Пока ничего не записано.'));
  };
  const filt = h('div', { class: 'chips', role: 'group', 'aria-label': 'Помещение' }), tabs = () => filt.replaceChildren(...[['', 'Все'], ...s.objects.map((o) => [o.id, o.name])].map(([v, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(jObj === v), onclick: () => { jObj = v; tabs(); draw(); } }, n)));
  tabs(); draw();
  return { title: 'Что менялось', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Что менялось')),
    s.objects.length > 1 && filt, box) };
}

export function cards({ args: [id], go, refresh }) {
  const s = store.get();
  if (!id) return { title: 'Реквизиты', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Реквизиты и услуги')), h('div', { class: 'list' }, s.objects.map((o) => h('a', { href: '#/cards/' + o.id }, h('span', {}, h('b', {}, o.name), h('small', {}, o.docs.buyer[0] || 'Покупатель не указан')), icon('next')))),
    h('div', {}, btn('Добавить помещение', async () => {
      const name = h('input', { class: 'inp' }), from = h('select', { class: 'inp' }, s.objects.map((o) => h('option', { value: o.id }, `Как «${o.name}»`)), h('option', { value: '' }, 'Пустое, заполню сам'));
      const v = await ask('Новое помещение', [h('label', { class: 'field' }, h('span', {}, 'Название'), name), h('label', { class: 'field' }, h('span', {}, 'Набор услуг'), from)], [{ label: 'Добавить', kind: 'main', get: () => { if (!name.value.trim()) { name.focus(); return undefined; } return { n: name.value.trim(), f: from.value }; } }, { label: 'Отмена', value: null }]);
      if (v) { const o = store.change((d) => (v.f ? A.objectCopy(d, v.f, v.n) : A.addObject(d, blankObject(v.n)))); go('#/cards/' + o.id); }
    }, { ic: 'plus' }))) };
  const o = A.getObj(s, id); if (!o) return null;
  const save = (what, fn) => { store.change((d) => { const x = A.getObj(d, id); fn(x); x.updatedAt = new Date().toISOString(); A.log(d, id, null, `Реквизиты: ${what}`); }); toast('Сохранено'); };
  const field = (label, val, set, { area, check, hint } = {}) => {
    const el = h(area ? 'textarea' : 'input', { autocomplete: 'off' }); el.value = val || ''; const msg = h('span', { class: 'msg warn hide' });
    const test = () => { const t = check?.(el.value.trim()); msg.textContent = t || ''; msg.classList.toggle('hide', !t); };
    el.addEventListener('change', () => { const v = el.value.trim(); test(); if (v !== (val || '')) { val = v; save(label.toLowerCase(), (x) => set(x, v)); } }); test();
    if (area) { const fit = () => { el.style.height = 'auto'; if (el.scrollHeight) el.style.height = el.scrollHeight + 4 + 'px'; }; el.addEventListener('input', fit); new ResizeObserver((_, o) => { if (el.isConnected && el.scrollHeight) { fit(); o.disconnect(); } }).observe(el); }
    return h('label', { class: 'field' }, h('span', {}, label), el, hint && h('small', { class: 'soft' }, hint), msg);
  };
  const innIn = (t) => { const m = t.match(/ИНН\s*(\d+)/); return m && !innOk(m[1]) ? `ИНН ${m[1]}: контрольная цифра не сходится, проверьте.` : ''; };
  const b = o.docs.bank, L = (x) => x.split('\n').map((t) => t.trim()).filter(Boolean);
  const lineBox = (l) => h('details', { class: 'panel' }, h('summary', {}, l.title + (l.off ? ' (выключена)' : '')), h('div', { class: 'fields' },
    field('Название в приложении', l.title, (x, v) => { x.lines.find((q) => q.id === l.id).title = v || l.title; }), field('Единица', l.unit, (x, v) => { x.lines.find((q) => q.id === l.id).unit = v; }),
    field('Коэффициент для новых месяцев', fmt(l.coef), (x, v) => { const p = parseUser(v); if (p.value) x.lines.find((q) => q.id === l.id).coef = p.value; }, { check: (v) => (parseUser(v).value ? '' : 'Нужно число, например 0,22.') })),
    field('Название в акте-расчёте', l.names.calc, (x, v) => { x.lines.find((q) => q.id === l.id).names.calc = v; }, { hint: '{месяц} и {год} подставятся сами' }), field('Название в акте', l.names.act, (x, v) => { x.lines.find((q) => q.id === l.id).names.act = v; }, { area: 1 }),
    field('Название в счёте, если другое', l.names.bill, (x, v) => { x.lines.find((q) => q.id === l.id).names.bill = v; }, { area: 1 }),
    h('div', {}, btn(l.off ? 'Включить услугу' : 'Убрать из счетов', () => { save(`${l.title}: ${l.off ? 'включена' : 'убрана'}`, (x) => { const q = x.lines.find((y) => y.id === l.id); if (q.off) delete q.off; else q.off = true; }); refresh(); }, { kind: 'mini' })));
  return { title: 'Реквизиты', back: '#/cards', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, o.name), h('p', { class: 'soft' }, 'Изменения попадут в открытые и новые месяцы. Закрытые останутся какими были.')),
    h('section', { class: 'panel' }, field('Название помещения', o.name, (x, v) => { if (v) x.name = v; }), field('Пометка в углу документов', o.docs.corner, (x, v) => { x.docs.corner = v; })),
    h('section', { class: 'panel' }, h('h2', {}, 'Кому выставляем'), field('Заказчик в акте', o.docs.tenantAct.join('\n'), (x, v) => { x.docs.tenantAct = L(v); }, { area: 1, check: innIn }), field('Покупатель в счёте', o.docs.buyer.join('\n'), (x, v) => { x.docs.buyer = L(v); }, { area: 1, check: innIn })),
    h('section', { class: 'panel' }, h('h2', {}, 'От кого'), field('Исполнитель в акте', o.docs.landlordAct.join('\n'), (x, v) => { x.docs.landlordAct = L(v); }, { area: 1, check: innIn }), field('Поставщик в счёте', o.docs.supplier.join('\n'), (x, v) => { x.docs.supplier = L(v); }, { area: 1, check: innIn }), field('Подпись в счёте', o.docs.signBill, (x, v) => { x.docs.signBill = v; }), field('Подпись под актом', o.docs.signAct, (x, v) => { x.docs.signAct = v; })),
    h('section', { class: 'panel' }, h('h2', {}, 'Куда платить'), h('div', { class: 'fields' }, field('Банк', b.name, (x, v) => { x.docs.bank.name = v; }, { area: 1 }), field('Получатель', b.recipient, (x, v) => { x.docs.bank.recipient = v; }, { area: 1 }),
      field('БИК', b.bik, (x, v) => { x.docs.bank.bik = v; }, { check: (v) => (/^\d{9}$/.test(v) ? '' : 'В БИК девять цифр.') }), field('Расчётный счёт', b.acc, (x, v) => { x.docs.bank.acc = v; }, { check: (v) => (accountOk(v, A.getObj(store.get(), id).docs.bank.bik) ? '' : 'Счёт не сходится с БИК, проверьте цифры.') }),
      field('Корреспондентский счёт', b.corr, (x, v) => { x.docs.bank.corr = v; }, { check: (v) => (accountOk(v, A.getObj(store.get(), id).docs.bank.bik, true) ? '' : 'Счёт не сходится с БИК, проверьте цифры.') }), field('ИНН получателя', b.inn, (x, v) => { x.docs.bank.inn = v; }, { check: (v) => (innOk(v) ? '' : 'Контрольная цифра ИНН не сходится.') }), field('КПП', b.kpp, (x, v) => { x.docs.bank.kpp = v; }))),
    h('section', { class: 'stack' }, h('h2', {}, 'Услуги'), o.lines.map(lineBox), h('div', {}, btn('Добавить услугу со счётчиком', async () => {
      const n = h('input', { class: 'inp' }), u = h('input', { class: 'inp', value: 'куб. м' });
      const v = await ask('Новая услуга', [h('label', { class: 'field' }, h('span', {}, 'Название'), n), h('label', { class: 'field' }, h('span', {}, 'Единица измерения'), u)], [{ label: 'Добавить', kind: 'main', get: () => (n.value.trim() ? { n: n.value.trim(), u: u.value.trim() || 'шт.' } : (n.focus(), undefined)) }, { label: 'Отмена', value: null }]);
      if (v) { save(`добавлена услуга ${v.n}`, (x) => x.lines.push({ id: 'l' + Date.now().toString(36), title: v.n, service: 'other', kind: 'meter', unit: v.u, coef: '1', loss: '0', names: { calc: `${v.n} за {месяц}`, act: `${v.n} за {месяц} {год} г.` } })); refresh(); }
    }, { ic: 'plus' })))) };
}

const copyName = () => `Мои счета, копия ${ruDate(today())}.json`;
export function saveCopy(share) {
  const data = store.pack(store.get(), VERSION);
  const mark = () => store.change((s) => { s.settings.lastCopy = new Date().toISOString(); });
  if (share) return shareFile(copyName(), data, MIME.json).then((ok) => ok && mark());
  saveFile(copyName(), data, MIME.json); mark(); toast('Копия скачана');
  return Promise.resolve();
}
async function restore(refresh, go) {
  const f = await pickFile('.json,application/json'); if (!f) return;
  const r = store.unpack(await f.text());
  if (r.error) { await ask('Не получилось открыть', [r.error], [{ label: 'Понятно', kind: 'main', value: true }]); return; }
  const cur = store.get(), n = r.state.objects.reduce((a, o) => a + Object.keys(r.state.months[o.id] || {}).length, 0);
  const about = `В файле ${r.state.objects.length} ${plural(r.state.objects.length, ['помещение', 'помещения', 'помещений'])} и ${n} ${plural(n, ['месяц', 'месяца', 'месяцев'])}${r.savedAt ? `, сохранён ${longDate(localDay(r.savedAt))}` : ''}.`;
  if (!cur.objects.length) { store.replaceAll(r.state, 'перед загрузкой'); await store.settled(); push(); toast('Данные загружены'); go('#/'); return; }
  const { state, report } = A.merge(cur, r.state), news = A.changesOf(report);
  const v = await ask('Что сделать с копией?', [about, h('p', {}, h('b', {}, 'Соединить'), ': взять из файла только то, чего здесь нет или что там новее.'), h('div', { class: 'stack' }, news.length ? news.slice(0, 12).map((t) => h('p', { class: 'msg warn' }, t)) : h('p', { class: 'msg good' }, 'Нового для этого устройства в файле нет.')), h('p', {}, h('b', {}, 'Заменить'), ': сделать всё в точности как в файле. Нынешние данные останутся в автоматической копии.')],
    [{ label: 'Соединить', kind: 'main', value: 'merge' }, { label: 'Заменить всё', kind: 'danger', value: 'replace' }, { label: 'Отмена', value: null }]);
  if (!v) return;
  store.replaceAll(v === 'merge' ? state : A.asNewest(store.get(), r.state), 'перед загрузкой копии'); await store.settled(); toast('Готово'); refresh();
}

export function copy({ refresh, go }) {
  const s = store.get(), last = s.settings.lastCopy, snaps = h('div', { class: 'list' }, h('p', { class: 'boot' }, 'Смотрю…'));
  store.snapshots().then((list) => snaps.replaceChildren(...(list.length ? list.slice(0, 30).map((x) => h('div', { class: 'year' }, h('span', {}, `${longDate(localDay(x.at))}, ${clock(x.at)}`, h('small', { class: 'soft' }, ` ${x.why}`)), btn('Вернуть', async () => {
    const ok = await ask('Вернуть данные на этот момент?', [`Всё станет как было ${longDate(localDay(x.at))} в ${clock(x.at)}. Нынешнее состояние тоже сохранится в этом списке.`], [{ label: 'Вернуть', kind: 'main', value: true }, { label: 'Отмена', value: null }]);
    if (ok) { store.replaceAll(A.asNewest(store.get(), x.state), 'перед возвратом'); await store.settled(); toast('Данные возвращены'); refresh(); }
  }, { kind: 'mini' }))) : [h('p', { class: 'soft' }, 'Появятся после первых изменений.')])));
  return { title: 'Копия данных', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Копия данных')), h('p', { class: 'soft' }, online() ? 'Счета лежат на этом устройстве, а зашифрованная копия уходит сама. Файл с копией нужен на крайний случай.' : 'Все показания и счета лежат только на этом устройстве. Копия нужна на случай, если телефон или компьютер сломается.'),
    h('p', { class: 'msg ' + (last ? 'good' : 'warn') }, last ? `Последняя копия: ${longDate(localDay(last))}` : 'Копию ещё ни разу не сохраняли.'),
    h('div', { class: 'row' }, canShare() && btn('Отправить копию себе', () => saveCopy(true), { kind: 'main', ic: 'share' }), btn('Скачать копию', () => saveCopy(false).then(refresh), { kind: canShare() ? '' : 'main', ic: 'down' })),
    h('section', { class: 'panel' }, h('h2', {}, 'Открыть копию'), h('p', {}, 'Так данные переносят на новое устройство или возвращают после поломки.'), h('div', {}, btn('Выбрать файл копии', () => restore(refresh, go)))),
    h('section', { class: 'stack' }, h('h2', {}, 'Автоматические копии'), h('p', { class: 'soft' }, 'Приложение само запоминает состояние на начало каждого дня, когда вы что-то меняли.'), snaps)) };
}

export const applySize = () => { const z = store.get().settings.size; document.documentElement.className = z === 'big' || z === 'huge' ? z : ''; };
const chips = (cur, list, set) => h('div', { class: 'chips' }, list.map(([v, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(cur === v), onclick: () => set(v) }, t)));
export function look({ refresh }) {
  const s = store.get(), set = (key) => (v) => { store.change((d) => { d.settings[key] = v; }); applySize(); applyLook(); refresh(); };
  const mine = PICTURES.some((p) => p.id === s.settings.look) ? s.settings.look : '', pick = (id) => { choose(id); refresh(); };
  return { title: 'Картина и обращение', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Картина и обращение')),
    h('section', { class: 'panel' }, h('label', { class: 'field' }, h('span', {}, 'Как к вам обращаться'), h('input', { autocomplete: 'off', value: s.settings.hello || '', onchange: (e) => { const v = e.target.value.trim(); store.change((d) => { d.settings.hello = v; }); toast('Сохранено'); } }))),
    h('section', { class: 'panel' }, h('h2', {}, 'Картина'), h('p', { class: 'soft' }, 'Каждый день другая, по времени года и часу. Можно оставить одну.'),
      h('div', {}, h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!mine), onclick: () => pick('') }, 'Меняются сами')),
      h('div', { class: 'walls' }, PICTURES.map((p) => h('button', { type: 'button', class: 'wall', 'aria-pressed': String(mine === p.id), onclick: () => pick(p.id) }, h('img', { src: file(p, '-s'), alt: '', loading: 'lazy', width: 360, height: 240 }), h('span', {}, h('b', {}, p.title), h('small', {}, p.author)))))),
    h('section', { class: 'panel' }, h('h2', {}, 'Движение'), chips(isStill() ? 'off' : 'on', [['on', 'Включено'], ['off', 'Выключено']], set('motion')))) };
}
const SIZES = [['', 'Обычные'], ['big', 'Крупные'], ['huge', 'Очень крупные']];
export function help({ refresh, install }) {
  const s = store.get(), g = gift(s, new Date().getDate()), size = (v) => { store.change((d) => { d.settings.size = v; }); applySize(); refresh(); };
  const steps = (t) => h('ol', { class: 'steps' }, t.map((x) => h('li', {}, h('p', {}, x)))), row = (href, t, small) => h('a', { href }, h('span', {}, t, h('small', {}, small)), icon('next'));
  const phone = /Mobi|Android/.test(navigator.userAgent), own = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return { title: 'Помощь', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Помощь')),
    h('section', { class: 'panel' }, h('h2', {}, 'Счёт за месяц'), steps(['На главной нажмите белую кнопку.', 'Впишите в белые поля, сколько стало на счётчиках.', 'Откройте «Документы», напечатайте или отправьте.']),
      h('p', { class: 'soft' }, 'Остальное считается само. Тариф меняется нажатием на него. Ошиблись, просто впишите заново.')),
    h('section', { class: 'panel' }, h('h2', {}, 'Размер букв'), chips(s.settings.size || '', SIZES, size)),
    !own && (install.ready || phone) && h('section', { class: 'panel' }, h('h2', {}, 'Значок на экране'), install.ready ? h('div', {}, btn('Поставить значок', () => install.run().then(refresh), { kind: 'main' })) : h('p', {}, /iPhone|iPad/.test(navigator.userAgent) ? 'Нажмите «Поделиться», затем «На экран Домой».' : 'Откройте меню браузера и выберите «Добавить на главный экран».')),
    h('div', { class: 'list' }, row('#/view', 'Картина и обращение', 'что на фоне и как вас называть'), row('#/cards', 'Реквизиты и услуги', 'кому счёт, куда платить, за что'), row('#/copy', 'Копия данных', 'вернуть всё как было в другой день')),
    h('p', { class: 'soft' }, g && `${g}. `, `Версия ${VERSION} от ${longDate(NEWS[0].date)}. Обновляется сама.`)) };
}

export function welcome({ refresh, go }) {
  const paste = async () => {
    const n = h('textarea', { class: 'inp', rows: 3, autocomplete: 'off', spellcheck: false }), bad = h('p', { class: 'msg warn hide', role: 'alert' }, 'Это не та ссылка. Скопируйте её из письма целиком.');
    const v = await ask('Ссылка из письма', [h('label', { class: 'field' }, h('span', {}, 'Вставьте ссылку сюда'), n), bad], [{ label: 'Открыть', kind: 'main', get: () => { const m = n.value.replace(/\s+/g, '').match(/#start=([\w-]+)/); if (m) return m[1]; bad.classList.remove('hide'); n.focus(); return undefined; } }, { label: 'Отмена', value: null }]);
    if (v) location.hash = '#start=' + v;
  };
  return { title: '', el: h('div', { class: 'welcome panel' }, h('img', { src: './icons/icon-192.png', alt: '' }), h('h1', {}, 'Мои счета'), h('p', {}, 'Нажмите ссылку из письма, и счета откроются.'),
    h('details', {}, h('summary', {}, 'Ссылка не открывается?'), h('div', { class: 'stack' }, btn('Вставить ссылку', paste), btn('Открыть файл копии', () => restore(refresh, go))))) };
}
