// Проверки: что мешает счёту (error) и на что стоит взглянуть (warn).
import { cmp, sub, isZero, fmt, toNumber, str } from './num.js';
import { calcMonth } from './calc.js';
import { monthIn, monthTitle, validDate, lastDay, addMonths, monthsBetween } from './dates.js';

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Обычный расход услуги по другим месяцам. Отопление сравниваем в первую очередь с соседними по сезону.
export function usual(obj, months, ym, lineId) {
  const vals = []; let near = false;
  for (const [k, m] of Object.entries(months)) {
    if (k === ym) continue;
    const far = Math.abs(monthsBetween(k, ym));
    if (far > 14) continue;
    const row = calcMonth(obj, m).byId[lineId];
    if (row && row.diff !== null && toNumber(row.diff) > 0) { vals.push(toNumber(row.diff)); near ||= far <= 3; }
  }
  // Один-единственный месяц из другого времени года обычным расходом не считаем
  return vals.length > 1 || near ? median(vals) : null;
}

// Если расход странный, ищем одну неверную цифру, с которой всё становится похоже на правду.
export function digitSlip(start, end, norm, canStart, canEnd = true) {
  if (!norm || String(start).includes('.') || String(end).includes('.')) return null;
  let best = null;
  const attempt = (field, text) => {
    for (let i = 0; i < text.length; i++) for (let d = 0; d <= 9; d++) {
      if (String(d) === text[i] || (i === 0 && d === 0)) continue;
      const v = text.slice(0, i) + d + text.slice(i + 1);
      const use = field === 'end' ? toNumber(sub(v, start)) : toNumber(sub(end, v));
      if (use <= 0) continue;
      const ratio = use / norm;
      if (ratio < 0.6 || ratio > 1.6) continue;
      const score = Math.abs(Math.log(ratio));
      if (!best || score < best.score) best = { field, value: v, use: String(use), score };
    }
  };
  if (canEnd) attempt('end', String(end));
  if (canStart) attempt('start', String(start));
  return best;
}

export function checkMonth(obj0, months, ym) {
  const month = months[ym];
  const c = calcMonth(obj0, month);
  const obj = c.obj;
  const out = [];
  const err = (field, text, extra) => out.push({ level: 'error', field, text, ...extra });
  const warn = (field, text, extra) => out.push({ level: 'warn', field, text, ...extra });
  const prevKey = Object.keys(months).filter((k) => k < ym).sort().pop();
  const prev = prevKey ? months[prevKey] : null;
  // Если между месяцами пропуск, показания и не должны совпадать
  const nextTo = prev && monthsBetween(prevKey, ym) === 1;
  // Если следующий месяц начинается с этого же числа, конечное показание подтверждено.
  const nextKey = Object.keys(months).filter((k) => k > ym).sort()[0];
  const next = nextKey ? months[nextKey] : null;
  const prevCalc = prev ? calcMonth(obj0, prev) : null;

  for (const r of c.rows) {
    const l = r.line, name = l.title;
    const v = month.lines[l.id] || {};
    if (l.kind === 'meter') {
      const f = (x) => `${l.id}.${x}`;
      if (r.start === null) err(f('start'), `${name}: нет начального показания.`);
      if (r.end === null) err(f('end'), `${name}: впишите новое показание.`);
      if (r.replaced) {
        const { oldEnd, newStart } = r.replaced;
        if (!oldEnd || !newStart) err(f('replaced'), `${name}: счётчик заменён, впишите последнее показание старого и начальное нового.`);
        else if (r.start !== null && cmp(oldEnd, r.start) < 0) err(f('replaced'), `${name}: последнее показание старого счётчика меньше начального.`);
        else if (r.end !== null && cmp(r.end, newStart) < 0) err(f('end'), `${name}: показание нового счётчика меньше его начального.`);
      } else if (r.start !== null && r.end !== null) {
        if (cmp(r.end, r.start) < 0) {
          const joined = String(r.end).replace('.', '');
          const fix = String(r.end).includes('.') && cmp(joined, r.start) >= 0 ? { field: 'end', value: joined } : null;
          err(f('end'), `${name}: новое показание ${fmt(r.end)} меньше прошлого ${fmt(r.start)}. ${fix ? '' : 'Проверьте цифры. Если счётчик заменили, нажмите «Счётчик заменили».'}`.trim(), { line: l.id, fix });
        } else {
          const norm = usual(obj0, months, ym, l.id);
          const use = toNumber(r.diff);
          if (use === 0) warn(f('end'), `${name}: показание не изменилось, расход 0. Так и есть?`, { line: l.id });
          else if (norm && (use > norm * 2.5 || use < norm / 5) && Math.abs(use - norm) >= 5) {
            const slip = use > norm * 2.5 ? digitSlip(r.start, r.end, norm, !nextTo, !next || (next.lines[l.id]?.start || '') !== r.end) : null;
            warn(f('end'), `${name}: расход ${fmt(r.diff)} ${l.unit}, а обычно около ${fmt(String(Math.round(norm)))}. Проверьте показания.`, { line: l.id, fix: slip });
          }
        }
      }
      if (nextTo && r.start !== null) {
        const pe = prevCalc.byId[l.id]?.end;
        if (pe && cmp(pe, r.start) !== 0) warn(f('start'), `${name}: начальное ${fmt(r.start)}, а за ${monthIn(prevKey)} записано конечное ${fmt(pe)}.`, { line: l.id, fix: { field: 'start', value: pe } });
      }
    }
    if (r.tariff === null) { if (!l.tariffLike || v.ownTariff) err(`${l.id}.tariff`, `${name}: не указан тариф.`, { line: l.id }); }
    else if (isZero(r.tariff)) err(`${l.id}.tariff`, `${name}: тариф равен нулю.`, { line: l.id });
    else if (prevCalc && (!l.tariffLike || v.ownTariff)) {
      const pt = prevCalc.byId[l.id]?.tariff;
      if (pt && !isZero(pt)) {
        const k = toNumber(r.tariff) / toNumber(pt);
        if (k > 1.4 || k < 0.75) warn(`${l.id}.tariff`, `${name}: тариф ${fmt(r.tariff, 2)}, а раньше был ${fmt(pt, 2)}. Проверьте запятую.`, { line: l.id });
      }
    }
  }
  if (!month.calcNo && obj.docs.calcNoSeparate) err('calcNo', 'Не указан номер акта-расчёта.');
  if (!month.actNo) err('actNo', 'Не указан номер акта.');
  if (!month.billNo) err('billNo', 'Не указан номер счёта.');
  if (!validDate(month.actDate)) err('actDate', 'Не указана дата акта.');
  if (!validDate(month.billDate)) err('billDate', 'Не указана дата счёта.');
  else if (validDate(month.actDate) && month.billDate < month.actDate) warn('billDate', 'Дата счёта раньше даты акта.');
  for (const [k, m] of Object.entries(months)) {
    if (k !== ym && month.billNo && m.billNo === month.billNo && k.slice(0, 4) === ym.slice(0, 4)) warn('billNo', `Счёт № ${month.billNo} уже был за ${monthIn(k)}.`);
  }
  return { ...c, issues: out, errors: out.filter((i) => i.level === 'error'), warns: out.filter((i) => i.level === 'warn') };
}

// Контрольные цифры ИНН и расчётного счёта: ловят опечатку в реквизитах.
export function innOk(s) {
  if (!/^(\d{10}|\d{12})$/.test(s)) return false;
  const d = [...s].map(Number);
  const c = (w) => (w.reduce((a, k, i) => a + k * d[i], 0) % 11) % 10;
  if (d.length === 10) return c([2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[9];
  return c([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] && c([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11];
}
export function accountOk(acc, bik, corr = false) {
  if (!/^\d{20}$/.test(acc) || !/^\d{9}$/.test(bik)) return false;
  const s = (corr ? '0' + bik.slice(4, 6) : bik.slice(6)) + acc;
  return [...s].reduce((a, ch, i) => a + ((+ch * [7, 1, 3][i % 3]) % 10), 0) % 10 === 0;
}
export { str, lastDay, addMonths, monthTitle };
