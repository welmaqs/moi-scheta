// Содержание трёх документов: акт-расчёт, акт, счёт. Из этой модели делаются просмотр, PDF, Excel и Word.
import { calcMonth } from './calc.js';
import { fmt, money } from './num.js';
import { rubles } from './words.js';
import { monthWord, ymParts, ruDate, monthIn } from './dates.js';

export const DOCS = [
  { id: 'bill', title: 'Счёт' },
  { id: 'act', title: 'Акт' },
  { id: 'calc', title: 'Акт-расчёт' },
];

const fill = (t, ym) => (t || '').replaceAll('{месяц}', monthWord(ym)).replaceAll('{год}', ymParts(ym)[0]);

export function buildDocs(objNow, month, ym) {
  const c = calcMonth(objNow, month);
  const o = c.obj, d = o.docs;
  const actDate = ruDate(month.actDate), billDate = ruDate(month.billDate);
  const calcNo = d.calcNoSeparate ? month.calcNo : month.actNo;
  const n = c.rows.length;
  const items = c.rows.map((r, i) => ({
    no: i + 1, row: r,
    calcName: fill(r.line.names.calc, ym),
    actName: fill(r.line.names.act, ym),
    billName: fill(r.line.names.bill || r.line.names.act, ym),
    unit: r.line.unit,
    start: fmt(r.start), end: fmt(r.end), diff: fmt(r.diff), coef: fmt(r.coef), loss: fmt(r.loss),
    qty: fmt(r.qty), tariff: r.tariff === null ? '' : fmt(r.tariff, 2), sum: money(r.sum),
  }));
  const notes = c.rows.filter((r) => r.replaced && r.line.kind === 'meter').map((r) =>
    `${r.line.title}: счётчик заменён. Старый: ${fmt(r.start)} → ${fmt(r.replaced.oldEnd)}, новый: ${fmt(r.replaced.newStart)} → ${fmt(r.end)}.`);
  const words = c.ready ? rubles(c.total, d.wordsCapital) : '';
  return {
    name: o.name, ym, monthText: monthIn(ym), calc: c, items, ready: c.ready, total: money(c.total), corner: d.corner || '', d,
    calcDoc: { title: `${d.calcTitle} № ${calcNo || ''} от ${actDate} г.`, sub: `${d.calcSub} № ${month.billNo || ''} от ${billDate} г.`, notes },
    act: { title: `Акт № ${month.actNo || ''} от ${actDate} г.` },
    bill: { title: `${d.billTitle} № ${month.billNo || ''} от ${billDate} г.`, words: `Всего наименований ${n}, на сумму ${words}`, no: month.billNo },
    actNo: month.actNo,
  };
}

const safe = (s) => String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
export function fileName(m, which, ext) {
  const what = { bill: `счёт № ${m.bill.no}`, act: `акт № ${m.actNo}`, calc: `акт-расчёт № ${m.actNo}`, all: 'счёт, акт и акт-расчёт' }[which];
  return safe(`${m.name}, ${m.monthText}, ${what}`) + '.' + ext;
}
