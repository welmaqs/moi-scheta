// Расчёт месяца. Порядок действий тот же, что в прежних таблицах:
// расход = конечное − начальное; количество = расход × коэффициент + потери (до сотых); сумма = количество × тариф (до копеек).
import { add, sub, mul, round, str } from './num.js';

const has = (v) => v !== undefined && v !== null && v !== '';

// Месяц закрыт: берём услуги и реквизиты такими, какими они были при закрытии.
export const objectFor = (obj, month) => (month && month.frozen ? { ...obj, ...month.frozen } : obj);

export function tariffOf(obj, month, line) {
  const own = month.lines[line.id] || {};
  if (line.tariffLike && !own.ownTariff) {
    const src = obj.lines.find((l) => l.id === line.tariffLike);
    if (src && !src.off) return tariffOf(obj, month, src);
  }
  return has(own.tariff) ? own.tariff : null;
}

export function calcMonth(objNow, month) {
  const obj = objectFor(objNow, month);
  const byId = {};
  const rows = [];
  for (const line of obj.lines) {
    if (line.off) continue;
    const v = month.lines[line.id] || {};
    const row = { id: line.id, line, start: null, end: null, diff: null, coef: v.coef ?? line.coef, loss: v.loss ?? line.loss, replaced: null,
      tariff: tariffOf(obj, month, line), qty: null, sum: null };
    if (line.kind === 'meter') {
      row.start = has(v.start) ? v.start : null;
      row.end = has(v.end) ? v.end : null;
      const r = v.replaced;
      if (r) {
        row.replaced = r;
        if (row.start !== null && row.end !== null && has(r.oldEnd) && has(r.newStart)) {
          row.diff = str(add(sub(r.oldEnd, row.start), sub(row.end, r.newStart)));
        }
      } else if (row.start !== null && row.end !== null) row.diff = str(sub(row.end, row.start));
    } else {
      const src = line.from.map((id) => byId[id]).filter(Boolean);
      if (src.length && src.every((s) => s.diff !== null)) row.diff = str(src.reduce((a, s) => add(a, s.diff), '0'));
      if (line.showReadings && src.length === 1) { row.start = src[0].start; row.end = src[0].end; row.replaced = src[0].replaced; }
    }
    if (row.diff !== null) {
      row.qty = str(round(add(mul(row.diff, row.coef || '1'), row.loss || '0'), 2));
      if (row.tariff !== null) row.sum = str(round(mul(row.qty, row.tariff), 2));
    }
    byId[line.id] = row;
    rows.push(row);
  }
  const ready = rows.length > 0 && rows.every((r) => r.sum !== null);
  const partial = str(rows.reduce((a, r) => (r.sum === null ? a : add(a, r.sum)), '0'));
  return { obj, rows, byId, ready, total: ready ? partial : null, partial };
}
