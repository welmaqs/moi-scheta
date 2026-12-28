// Главный рабочий экран: вписать показания и увидеть счёт.
import { h, icon, serviceIcon, btn, link, ask, toast, roll, whenFree } from '../ui.js';
import * as store from '../store.js';
import * as A from '../actions.js';
import { checkMonth, usual } from '../checks.js';
import { parseUser, fmt, money, cmp } from '../num.js';
import { monthTitle, monthIn, monthWord, addMonths, longDate, localDay } from '../dates.js';
import { share } from '../share.js';
import { event } from '../link.js';

export function monthScreen({ args: [id, ym], go, refresh }) {
  const obj0 = A.getObj(store.get(), id), first = A.monthsOf(store.get(), id)[ym];
  if (!obj0 || !first) return null;
  const closed = first.status === 'closed';
  const draft = {}; // то, что набирают прямо сейчас: { 'hot.end': '595' }
  const syncs = [], fields = {};
  const stored = () => A.monthsOf(store.get(), id);
  const view = () => {
    const all = stored(); if (!Object.keys(draft).length) return checkMonth(A.getObj(store.get(), id), all, ym);
    const m = structuredClone(all[ym]);
    for (const [k, v] of Object.entries(draft)) { const [l, f] = k.split('.'); const t = (m.lines[l] ||= {}); t[f] = f === 'end' && v && t.start && !t.replaced && cmp(v, t.start) < 0 ? '' : v; }
    return checkMonth(A.getObj(store.get(), id), { ...all, [ym]: m }, ym);
  };
  let c = view();
  const obj = c.obj;
  const paint = () => { if (!stored()[ym]) return; c = view(); syncs.forEach((f) => f(c)); };
  const sync = () => { if (stored()[ym]) c = view(); whenFree(paint); };
  const jump = (field) => {
    const key = fields[field] ? field : Object.keys(fields).find((k) => k.startsWith(field.split('.')[0] + '.')) || field;
    const el = fields[key]; if (!el) return;
    el.closest('details')?.setAttribute('open', ''); el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const nextEmpty = () => { const e = c.errors[0]; if (e) jump(e.field); else document.getElementById('finish')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

  // Поле с числом: понимает точку и запятую, считает на лету, записывает при выходе из поля.
  function numeric(lineId, field, { cls = 'inp short', label, done } = {}) {
    const key = `${lineId}.${field}`;
    const cur = () => stored()[ym].lines[lineId]?.[field] || '';
    const err = h('p', { class: 'msg error hide', role: 'alert' });
    const el = h('input', { class: cls, type: 'text', inputMode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', 'aria-label': label, value: fmt(cur()), disabled: closed, 'data-key': key });
    const mark = () => { err.classList.toggle('hide', !err.textContent); el.setAttribute('aria-invalid', String(!!err.textContent)); }, bad = (t) => { err.textContent = t || ''; whenFree(mark); };
    const commit = () => {
      if (closed || !stored()[ym]) return;
      const p = parseUser(el.value);
      if (p.error) { bad(p.error); delete draft[key]; sync(); return; }
      bad(''); delete draft[key];
      const val = p.empty ? '' : p.value;
      if (val !== cur()) store.change((s) => A.setLine(s, id, ym, lineId, field, val));
      el.value = fmt(val); sync(); done?.(val);
    };
    el.addEventListener('input', () => { const p = parseUser(el.value); if (!p.error) { bad(''); draft[key] = p.empty ? '' : p.value; sync(); } });
    el.addEventListener('change', commit); el.addEventListener('blur', commit);
    // Прежнее число выделяется целиком, но только пока человек не начал набирать: иначе на медленном устройстве терялись первые цифры
    let clean = false; const pick = () => { if (clean && document.activeElement === el) el.select(); };
    el.addEventListener('focus', () => { clean = true; el.select(); }); el.addEventListener('click', () => { pick(); clean = false; }); for (const n of ['keydown', 'input', 'blur']) el.addEventListener(n, () => { clean = false; });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { commit(); e.preventDefault(); if (!err.textContent) nextEmpty(); } });
    el._commit = commit; el._refill = () => { if (document.activeElement !== el) { el.value = fmt(cur()); bad(''); } };
    fields[key] = el;
    return { el, err };
  }

  const issueBox = (test) => {
    const box = h('div', { class: 'stack' });
    syncs.push((r) => box.replaceChildren(...r.issues.filter(test).filter((i) => !(i.level === 'error' && /впишите новое|нет начального|не указан тариф/.test(i.text))).map((i) => h('div', { class: 'msg ' + i.level }, h('p', {}, i.text), i.fix && !closed && fixBtn(i)))));
    return box;
  };
  const fixBtn = (i) => btn(`Поставить ${fmt(i.fix.value)}`, () => {
    store.change((s) => A.setLine(s, id, ym, i.line, i.fix.field, i.fix.value)); Object.values(fields).forEach((f) => f._refill?.()); sync(); toast('Исправлено');
  }, { kind: 'mini' });

  // Тариф стоит прямо в строке. Нажали на него, ниже открылось поле.
  function tariff(line) {
    const word = h('span'), pick = h(closed ? 'span' : 'button', { type: closed ? null : 'button', class: 'rate', 'aria-label': closed ? null : `Изменить тариф: ${line.title}`, onclick: closed ? null : () => open() }), box = h('div', { class: 'tariff' });
    let editing = false, last = c;
    if (!closed) fields[`${line.id}.tariff`] = pick;
    const own = () => stored()[ym].lines[line.id]?.ownTariff, like = line.tariffLike && obj.lines.find((l) => l.id === line.tariffLike);
    const done = () => { editing = false; box.replaceChildren(); fields[`${line.id}.tariff`] = pick; };
    const open = () => {
      if (editing) { fields[`${line.id}.tariff`]?.focus(); return; }
      editing = true;
      if (like && !own()) store.change((s) => A.setOwnTariff(s, id, ym, line.id, true, last.byId[line.id].tariff || ''));
      const f = numeric(line.id, 'tariff', { label: `Тариф: ${line.title}` });
      const shut = () => { f.el._commit(); if (f.err.textContent) return; done(); sync(); };
      box.replaceChildren(h('span', {}, `Тариф, ₽ за ${line.unit}`), f.el, btn('Готово', shut, { kind: 'mini main' }), like ? btn(`Как у «${like.title}»`, () => { done(); delete draft[`${line.id}.tariff`]; store.change((s) => A.setOwnTariff(s, id, ym, line.id, false)); sync(); }, { kind: 'mini' }) : '', f.err);
      f.el.addEventListener('keydown', (e) => { if (e.key === 'Enter') shut(); });
      f.el.focus();
    };
    syncs.push((r) => { last = r; const v = r.byId[line.id].tariff; const x = r.byId[line.id]; word.textContent = v ? (x.sum === null || String(x.diff).startsWith('-') ? 'тариф ' : 'по ') : ''; pick.classList.toggle('need', !v); pick.replaceChildren(v ? fmt(v, 2) + ' ₽' : closed ? 'Тариф не указан' : 'Вписать тариф', ...(closed ? [] : [icon('pen')])); });
    return { line: h('span', { class: 'at' }, word, pick), box };
  }
  // Сколько вышло, словами: расход, коэффициент, потери
  const spent = (row, line, from = '') => { const q = [row.coef !== '1' ? ` × ${fmt(row.coef)}` : '', row.loss && row.loss !== '0' ? ` + ${fmt(row.loss)}` : ''].join(''); return `Расход ${from}${fmt(row.diff)}${q ? `${q} = ${fmt(row.qty)}` : ''} ${line.unit}`; };
  const rowOf = (line, kind, info, t, mid, sum, ...rest) => h('section', { class: `line ${kind} svc-${line.service}`, 'aria-label': line.title }, serviceIcon(line.service),
    h('div', { class: 'what' }, h('h2', {}, line.title), h('p', { class: 'calc-line' }, info, ' ', t.line)), mid, sum, ...rest);

  function meterRow(line) {
    const was = h('b'), f = numeric(line.id, 'end', { cls: '', label: `${line.title}: новое показание` }), info = h('span'), sum = h('p', { class: 'sum' }), t = tariff(line);
    const m = () => stored()[ym].lines[line.id] || {};
    const start = numeric(line.id, 'start', { label: `${line.title}: начальное показание` }), coef = numeric(line.id, 'coef', { label: `${line.title}: коэффициент` }), loss = numeric(line.id, 'loss', { label: `${line.title}: потери` });
    const fld = (x, y) => h('label', { class: 'field' }, h('span', {}, x), y.el, y.err);
    const repl = btn('', async () => {
      if (m().replaced) { store.change((s) => A.setReplaced(s, id, ym, line.id, null)); sync(); return; }
      const a = h('input', { class: 'inp', inputMode: 'decimal' }), b = h('input', { class: 'inp', inputMode: 'decimal', value: '0' }), er = h('p', { class: 'msg error hide' });
      const v = await ask('Счётчик заменили', ['Расход посчитается по обоим счётчикам: сначала старый, потом новый.', h('label', { class: 'field' }, h('span', {}, 'Последнее показание старого счётчика'), a), h('label', { class: 'field' }, h('span', {}, 'С какой цифры начал новый'), b), er], [
        { label: 'Записать замену', kind: 'main', get: () => { const x = parseUser(a.value), y = parseUser(b.value); if (!x.value || !y.value) { er.textContent = 'Впишите оба числа.'; er.classList.remove('hide'); return undefined; } return { oldEnd: x.value, newStart: y.value }; } }, { label: 'Отмена', value: null }]);
      if (v) { store.change((s) => A.setReplaced(s, id, ym, line.id, v)); sync(); jump(`${line.id}.end`); }
    });
    const repText = h('p', { class: 'msg warn hide' });
    const norm = usual(A.getObj(store.get(), id), stored(), ym, line.id);
    f.el.placeholder = closed ? '' : 'впишите';
    const el = rowOf(line, 'meter', info, t, h('div', { class: 'reads' }, h('p', { class: 'was' }, h('small', {}, 'было'), was), icon('go', 'ar'), h('label', { class: 'new' }, h('small', {}, 'стало'), f.el)), sum,
      !closed && h('details', {}, h('summary', { 'aria-label': `${line.title}: начальное показание, коэффициент, замена счётчика` }, h('span', {}, 'Ещё'), icon('more')), h('div', { class: 'more' }, h('div', { class: 'fields' }, fld('Начальное показание', start), fld('Коэффициент', coef), fld('Потери', loss)), h('div', {}, repl))),
      f.err, repText, issueBox((i) => i.line === line.id || i.field.startsWith(line.id + '.')), t.box);
    syncs.push((r) => {
      const row = r.byId[line.id], ok = row.sum !== null && !String(row.diff).startsWith('-');
      was.textContent = row.start ? fmt(row.start) : 'нет';
      f.el.classList.toggle('bad', r.errors.some((e) => e.field === `${line.id}.end` && row.end !== null));
      f.el.classList.toggle('turn', !closed && r.errors[0]?.field === `${line.id}.end` && row.end === null);
      const rp = m().replaced; repl.lastChild.textContent = rp ? 'Отменить замену счётчика' : 'Счётчик заменили';
      repText.classList.toggle('hide', !rp); if (rp) repText.textContent = `Счётчик заменён: старый закончил на ${fmt(rp.oldEnd)}, новый начал с ${fmt(rp.newStart)}.`;
      info.textContent = ok ? spent(row, line) : row.end === null ? (norm ? `Обычно около ${fmt(String(Math.round(norm)))} ${line.unit},` : '') : 'Пока не считается,';
      sum.textContent = ok ? money(row.sum) + ' ₽' : '';
    });
    return el;
  }

  function derivedRow(line) {
    const info = h('span'), sum = h('p', { class: 'sum' }), t = tariff(line);
    syncs.push((r) => {
      const row = r.byId[line.id], ok = row.sum !== null && !String(row.diff).startsWith('-'); sum.textContent = ok ? money(row.sum) + ' ₽' : '';
      info.textContent = !ok ? 'Ждёт показаний,' : spent(row, line, line.from.length > 1 ? line.from.map((x) => fmt(r.byId[x]?.diff)).join(' + ') + ' = ' : '');
    });
    return rowOf(line, 'derived', info, t, h('p', { class: 'self' }, 'считается само'), sum, issueBox((i) => i.line === line.id), t.box);
  }

  function headField(label, key, type, hint) {
    const el = h('input', { type, value: first[key] || '', disabled: closed, autocomplete: 'off' });
    const save = () => { if (closed || !stored()[ym]) return; const v = el.value.trim(); if (v !== (stored()[ym][key] || '')) store.change((s) => A.setHead(s, id, ym, key, v)); sync(); };
    el.addEventListener('change', save); el.addEventListener('blur', save); el._commit = save; fields[key] = el;
    const box = h('label', { class: 'field' }, h('span', {}, label), el);
    const chip = hint && !closed ? btn(hint.label, (e) => { e.preventDefault(); el.value = hint.value; save(); }, { kind: 'mini' }) : null;
    syncs.push(() => { el.setAttribute('aria-invalid', String(!el.value && !closed)); chip?.classList.toggle('hide', el.value === hint.value); });
    if (chip) return h('div', { class: 'field' }, box, h('div', {}, chip));
    return box;
  }

  const lines = obj.lines.filter((l) => !l.off);
  const prevYm = A.monthKeys(store.get(), id).filter((k) => k < ym).pop(), prev = prevYm && stored()[prevYm];
  const nextHint = prev && A.plusOne(prev.billNo);
  const gap = prevYm && addMonths(prevYm, 1) !== ym;

  const noteBox = h('div');
  const drawNote = () => {
    const t = stored()[ym].note;
    noteBox.replaceChildren(...(t ? [h('div', { class: 'note' }, h('p', {}, h('b', {}, 'Заметка. '), t), !closed && btn('Проверил, убрать заметку', () => { store.change((s) => A.setHead(s, id, ym, 'note', '')); drawNote(); }, { kind: 'mini' }))] : []));
  };
  drawNote();

  const doClose = async () => {
    commitAll(); if (c.errors.length) { jump(c.errors[0].field); return; }
    const ok = await ask(`Закрыть ${monthIn(ym)}?`, [h('p', { class: 'total' }, h('span', { class: 'big' }, money(c.total) + ' ₽')), c.warns.length ? h('div', { class: 'stack' }, h('p', {}, 'Перед этим посмотрите:'), c.warns.map((w) => h('p', { class: 'msg warn' }, w.text))) : null, 'Цифры и документы этого месяца сохранятся как есть. Если понадобится, месяц можно открыть снова.'],
      [{ label: 'Закрыть месяц', kind: 'main', value: true }, { label: 'Ещё проверю', value: null }]);
    if (!ok) return;
    store.change((s) => A.closeMonth(s, id, ym)); await store.settled(); event('closed', `${obj.name}, ${monthTitle(ym).toLowerCase()}: ${money(c.total)} ₽, счёт № ${stored()[ym].billNo}`); sessionStorage.setItem('just', `${id}|${ym}`); toast(`${monthTitle(ym)} закрыт`); go(`#/o/${id}/${ym}/docs`);
  };

  const todo = h('div', { class: 'stack' }), finishBtns = h('div', { class: 'stack' }), finishTitle = h('h2');
  syncs.push((r) => {
    finishTitle.textContent = closed ? 'Месяц закрыт' : r.errors.length ? 'Осталось заполнить' : 'Всё готово';
    todo.replaceChildren(...r.errors.map((e) => h('button', { type: 'button', class: 'todo', onclick: () => jump(e.field) }, h('span', {}, e.text), icon('go'))));
  });
  const reopen = async () => {
    const ok = await ask(`Исправить ${monthIn(ym)}?`, ['Месяц уже закрыт. Если счёт отдан расчётчикам, после исправления его придётся отдать заново.'], [{ label: 'Открыть для исправления', kind: 'main', value: true }, { label: 'Оставить как есть', value: null }]);
    if (!ok) return;
    const keep = A.cardsMoved(store.get(), id, ym) ? await ask('Какие услуги и реквизиты оставить?', [`После того как ${monthIn(ym)} был закрыт, они поменялись.`], [{ label: 'Оставить прежние', kind: 'main', value: 'old' }, { label: 'Взять нынешние', value: 'new' }, { label: 'Отмена', value: null }]) : 'new';
    if (keep) { store.change((s) => A.reopenMonth(s, id, ym, keep === 'old')); refresh(); }
  };
  if (closed) finishBtns.append(link('Документы', `#/o/${id}/${ym}/docs`, { kind: 'main wide', ic: 'doc' }), btn('Исправить месяц', reopen, { kind: 'wide', ic: 'pen' }));
  else {
    finishBtns.append(link('Документы', `#/o/${id}/${ym}/docs`, { kind: 'main wide', ic: 'doc' }), btn('Закрыть месяц', doClose, { kind: 'wide', ic: 'lock' }),
      btn('Удалить этот месяц', async () => { const ok = await ask(`Удалить ${monthIn(ym)}?`, ['Показания этого месяца исчезнут. Вернуть их можно будет из автоматической копии.'], [{ label: 'Удалить', kind: 'danger', value: true }, { label: 'Не удалять', kind: 'main', value: null }]); if (ok) { for (const k of Object.keys(draft)) delete draft[k]; gone = true; store.change((s) => A.removeMonth(s, id, ym), 'перед удалением месяца'); go('#/'); } }, { kind: 'quiet' }));
    syncs.push((r) => { finishBtns.firstChild.classList.toggle('hide', !r.ready); finishBtns.children[1].disabled = r.errors.length > 0; });
  }

  // Итог всегда на виду: полоса внизу экрана
  const barSum = h('span', { class: 'big' }), barHint = h('span', { class: 'soft' }), barBtn = h('div', { class: 'act' }), bits = share(c.rows);
  const bar = h('div', { id: 'bar' }, h('div', { class: 'total' }, barHint, barSum), bits.el, barBtn);
  syncs.push((r) => {
    roll(barSum, r.rows.some((x) => String(x.diff ?? '').startsWith('-')) ? '…' : money(r.total ?? r.partial) + ' ₽'); barHint.textContent = r.ready && !r.errors.length ? 'К оплате' : 'Пока выходит'; bits.set(r.rows);
    barBtn.replaceChildren(r.errors.length ? btn(`Осталось: ${r.errors.length}`, nextEmpty, { kind: 'main' }) : link('Документы', `#/o/${id}/${ym}/docs`, { kind: 'main', ic: 'doc' }));
  });

  const lead = h('p', { class: 'lead' }, 'Впишите новые показания в белые поля, остальное посчитается само.');
  syncs.push((r) => lead.classList.toggle('hide', !r.errors.some((e) => e.field.endsWith('.end'))));
  const el = h('div', { class: 'month' },
    h('div', { class: 'head' }, h('h1', {}, monthTitle(ym)), h('p', {}, obj.name, h('span', { class: 'tag ' + (closed ? 'closed' : 'open') }, closed ? [icon('lock'), `закрыт ${longDate(localDay(first.closedAt))}`] : 'в работе'))),
    noteBox, gap && !closed && h('p', { class: 'msg warn' }, h('span', {}, `Начальные показания взяты за ${monthIn(prevYm)}, месяцев между ними нет. Сверьте их: нажмите «Ещё» в строке счётчика.`)),
    h('div', { class: 'panel sheet' }, lead, lines.map((l) => (l.kind === 'meter' ? meterRow(l) : derivedRow(l)))),
    h('div', { class: 'pair' },
      h('section', { class: 'panel' }, h('h2', {}, 'Номера и даты'), h('div', { class: 'fields' },
        obj.docs.calcNoSeparate && headField('Номер акта-расчёта', 'calcNo', 'text', prev?.calcNo && !A.nextNo(prev.calcNo, prevYm, ym) && A.plusOne(prev.calcNo) ? { label: `Поставить ${A.plusOne(prev.calcNo)}`, value: A.plusOne(prev.calcNo) } : null),
        headField('Номер акта', 'actNo', 'text', prev && A.plusOne(prev.actNo) ? { label: `Поставить ${A.plusOne(prev.actNo)}, было ${prev.actNo}`, value: A.plusOne(prev.actNo) } : null),
        headField('Номер счёта', 'billNo', 'text', nextHint ? { label: `Поставить ${nextHint}, было ${prev.billNo}`, value: nextHint } : null), headField('Дата акта', 'actDate', 'date'), headField('Дата счёта', 'billDate', 'date')), issueBox((i) => ['actNo', 'calcNo', 'billNo', 'actDate', 'billDate'].includes(i.field) && i.level === 'warn')),
      h('aside', { class: 'panel', id: 'finish' }, finishTitle, todo, finishBtns)));
  sync();

  let gone = false;
  const commitAll = () => { if (!gone && !closed && A.monthsOf(store.get(), id)[ym]) document.activeElement?._commit?.(); };
  const hide = () => commitAll();
  document.addEventListener('visibilitychange', hide); addEventListener('pagehide', hide);
  return { title: monthTitle(ym), el, bar, leave: () => { commitAll(); document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', hide); } };
}
