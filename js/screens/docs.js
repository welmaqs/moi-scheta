import { h, icon, btn, link, ask, toast, canShare, saveFile, MIME } from '../ui.js';
import * as store from '../store.js';
import * as A from '../actions.js';
import { checkMonth } from '../checks.js';
import { calcMonth } from '../calc.js';
import { buildDocs, DOCS, fileName } from '../docmodel.js';
import { layoutDocs, pageSvg } from '../layout.js';
import { download, send, printDocs, makeFile } from '../files.js';
import { monthIn, monthTitle, monthWord } from '../dates.js';
import { money } from '../num.js';

export function docsScreen({ args: [id, ym] }) {
  const s = store.get(), o = A.getObj(s, id), m = A.monthsOf(s, id)[ym];
  if (!o || !m) return null;
  const c = checkMonth(o, A.monthsOf(s, id), ym), back = `#/o/${id}/${ym}`;
  if (c.errors.length) return { title: 'Документы', back, el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Счёт ещё не готов')), c.errors.map((e) => h('p', { class: 'msg error' }, e.text)), h('div', {}, link('Вернуться и заполнить', back, { kind: 'main' }))) };
  const model = buildDocs(o, m, ym);
  let which = 'all';
  const just = sessionStorage.getItem('just') === `${id}|${ym}`; sessionStorage.removeItem('just');
  const papers = h('div', { class: 'papers' }), tabs = h('div', { class: 'chips', role: 'group', 'aria-label': 'Какой документ' });
  const draw = () => {
    tabs.replaceChildren(...[{ id: 'all', title: 'Все три' }, ...DOCS].map((d) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(which === d.id), onclick: () => { which = d.id; draw(); } }, d.title)));
    papers.replaceChildren(...layoutDocs(model, which).map((p) => { const t = DOCS.find((d) => d.id === p.name).title; return h('button', { type: 'button', class: 'paper', 'aria-label': `${t}, увеличить или уменьшить`, onclick: (e) => e.currentTarget.classList.toggle('zoom'), html: pageSvg(p, t) }); }));
  };
  draw();
  const busy = (f) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await f(); } catch (x) { console.error(x); toast('Не получилось. Попробуйте ещё раз.'); } finally { b.disabled = false; } };
  const el = h('div', {}, h('div', { class: 'head' }, h('p', { class: 'soft' }, model.name), h('h1', {}, `Документы за ${monthIn(ym)}`), h('p', {}, 'Итого ', h('span', { class: 'sum' }, model.total + ' ₽'))),
    h('div', { class: 'doc-view' }, h('div', { class: 'side' }, just && h('div', { class: 'panel' }, h('div', { class: 'bloom' }, h('img', { src: './icons/icon-192.png', alt: '' }), h('p', {}, h('b', {}, `${monthTitle(ym)} закрыт. `), 'Осталось отправить документы.'))), tabs,
      canShare() && btn('Отправить', busy(() => send(model, which)), { kind: 'main', ic: 'share' }),
      btn('Напечатать', busy(() => printDocs(model, which)), { kind: canShare() ? '' : 'main', ic: 'print' }), btn('Скачать PDF', busy(() => download(model, which, 'pdf')), { ic: 'down' }),
      h('div', { class: 'two' }, ['Excel', 'Word'].map((n) => { const b = btn(n, busy(() => download(model, which, n === 'Excel' ? 'xlsx' : 'docx')), { ic: 'down' }); b.setAttribute('aria-label', 'Скачать ' + n); return b; })),
      c.warns.map((w) => h('p', { class: 'msg warn' }, w.text)), link('Открыть показания', back, { kind: 'quiet' })), papers));
  return { title: 'Документы', back, el };
}

const mem = { obj: '', q: '' };
// Все счета одним списком: новые сверху, по годам. Редкое спрятано под «Ещё».
export function archive({ args: [only] = [] } = {}) {
  const s = store.get(), rows = [];
  if (only) mem.obj = only; if (!s.objects.some((o) => o.id === mem.obj)) mem.obj = '';
  for (const o of s.objects) for (const ym of A.monthKeys(s, o.id)) { const m = s.months[o.id][ym], c = calcMonth(o, m); rows.push({ o, ym, m, c, name: c.obj.name }); }
  rows.sort((a, b) => b.ym.localeCompare(a.ym) || a.o.order - b.o.order);
  if (rows.length <= 12) mem.q = '';
  const box = h('div', { class: 'stack' }), num = (r) => r.c.total || r.c.partial, up = (t) => t[0].toUpperCase() + t.slice(1);
  const pick = () => rows.filter((r) => (!mem.obj || r.o.id === mem.obj) && (!mem.q || `${r.name} ${monthTitle(r.ym)} ${r.m.billNo} ${r.m.actNo} ${money(num(r))}`.toLowerCase().replace(/\s/g, ' ').includes(mem.q.toLowerCase().trim())));
  const draw = () => {
    const list = pick(), years = [...new Set(list.map((r) => r.ym.slice(0, 4)))];
    box.replaceChildren(...years.map((y) => h('section', {}, h('h2', { class: 'year' }, y), h('div', { class: 'list' }, list.filter((r) => r.ym.startsWith(y)).map((r) => h('a', { href: `#/o/${r.o.id}/${r.ym}${r.c.ready ? '/docs' : ''}` },
      h('span', {}, h('b', {}, up(monthWord(r.ym))), h('small', {}, [!mem.obj && r.name, r.m.billNo && `счёт № ${r.m.billNo}`, r.m.status !== 'closed' && 'не закрыт'].filter(Boolean).join(', '))), h('span', { class: 'sum' }, r.c.ready ? money(r.c.total) + ' ₽' : 'не готов')))))),
      list.length ? '' : h('p', { class: 'soft' }, rows.length ? 'Ничего не нашлось.' : 'Здесь появятся ваши счета.'));
  };
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Помещение' }), tabs = () => chips.replaceChildren(...[['', 'Все'], ...s.objects.map((o) => [o.id, o.name])].map(([v, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(mem.obj === v), onclick: () => { mem.obj = v; tabs(); draw(); } }, t)));
  const zipBtn = h('button', { type: 'button', onclick: async () => {
    zipBtn.disabled = true;
    try {
      const { zip } = await import('../zip.js'), files = [];
      for (const r of pick()) if (r.c.ready) { const f = await makeFile(buildDocs(r.o, r.m, r.ym), 'all', 'pdf'); files.push({ name: f.name, data: f.data }); }
      saveFile('Счета.zip', await zip(files), MIME.zip); toast('Скачано: Счета.zip');
    } catch (e) { console.error(e); toast('Не получилось сделать архив.'); } finally { zipBtn.disabled = false; }
  } }, h('span', {}, 'Скачать все счета сразу', h('small', {}, 'одним архивом')), icon('down'));
  const yearTable = async () => {
    const opts = []; for (const o of s.objects) for (const y of [...new Set(rows.filter((r) => r.o === o).map((r) => r.ym.slice(0, 4)))]) opts.push({ o, y });
    const own = opts.findIndex((x) => x.o.id === mem.obj), sel = h('select', { class: 'inp', 'aria-label': 'Какая таблица' }, opts.map((x, i) => h('option', { value: i, selected: i === own }, `${x.o.name}, ${x.y} год`)));
    const v = opts.length > 1 ? await ask('Какая таблица нужна?', [sel], [{ label: 'Скачать', kind: 'main', get: () => opts[sel.value] }, { label: 'Отмена', value: null }]) : opts[0]; if (!v) return;
    const { yearXlsx } = await import('../xlsx.js'), name = `${v.o.name}, ${v.y} год.xlsx`;
    saveFile(name, await yearXlsx(`${v.y} год`, v.o.name, rows.filter((r) => r.o === v.o && r.ym.startsWith(v.y)).reverse().map((r) => ({ title: up(monthWord(r.ym)), calc: r.c }))), MIME.xlsx); toast('Скачано: ' + name);
  };
  const go = (href, t, small) => h('a', { href }, h('span', {}, t, h('small', {}, small)), icon('next'));
  tabs(); draw();
  return { title: 'Счета', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Счета')), s.objects.length > 1 && chips,
    rows.length > 12 && h('label', { class: 'field find' }, h('input', { type: 'search', 'aria-label': 'Поиск', placeholder: 'Найти месяц, номер или сумму', value: mem.q, oninput: (e) => { mem.q = e.target.value; draw(); } })), box,
    rows.length > 0 && h('details', { class: 'panel extra' }, h('summary', {}, h('span', {}, 'Тарифы, история, таблица за год'), icon('more')), h('div', { class: 'rows' }, go('#/tariffs', 'Тарифы', 'что сколько стоило по месяцам'), go('#/journal', 'Что менялось', 'что и когда было вписано'),
      h('button', { type: 'button', onclick: yearTable }, h('span', {}, 'Таблица за год', h('small', {}, 'в Excel')), icon('down')), zipBtn))) };
}
export { fileName };
