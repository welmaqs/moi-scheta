// Точная десятичная арифметика на целых числах. Обычные дроби JavaScript здесь не используются нигде.
// Число хранится строкой "31.26", в расчёте это {n: 3126n, s: 2}.

export function dec(v) {
  if (typeof v === 'object' && v !== null) return v;
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(v));
  if (!m) throw new Error('Не число: ' + v);
  const frac = m[3] || '';
  const n = BigInt(m[2] + frac);
  return { n: m[1] ? -n : n, s: frac.length };
}

const pow = (k) => 10n ** BigInt(k);
const align = (a, b) => {
  a = dec(a); b = dec(b);
  const s = Math.max(a.s, b.s);
  return [a.n * pow(s - a.s), b.n * pow(s - b.s), s];
};

export const add = (a, b) => { const [x, y, s] = align(a, b); return { n: x + y, s }; };
export const sub = (a, b) => { const [x, y, s] = align(a, b); return { n: x - y, s }; };
export const mul = (a, b) => { a = dec(a); b = dec(b); return { n: a.n * b.n, s: a.s + b.s }; };
export const cmp = (a, b) => { const [x, y] = align(a, b); return x < y ? -1 : x > y ? 1 : 0; };
export const isZero = (a) => dec(a).n === 0n;

// Округление как в Excel: половина уходит от нуля (121,415 → 121,42).
export function round(a, places) {
  a = dec(a);
  if (a.s <= places) return { n: a.n * pow(places - a.s), s: places };
  const d = pow(a.s - places);
  const neg = a.n < 0n;
  const abs = neg ? -a.n : a.n;
  const q = (abs + d / 2n) / d;
  return { n: neg ? -q : q, s: places };
}

// Обратно в строку для хранения, без лишних нулей: "31.26", "24".
export function str(a) {
  a = dec(a);
  const neg = a.n < 0n;
  let t = (neg ? -a.n : a.n).toString().padStart(a.s + 1, '0');
  let int = a.s ? t.slice(0, -a.s) : t;
  const frac = a.s ? t.slice(-a.s).replace(/0+$/, '') : '';
  return (neg && (int !== '0' || frac) ? '-' : '') + int + (frac ? '.' + frac : '');
}

export const toNumber = (a) => Number(str(a)); // только для графиков и ячеек Excel

export const NB = '\u00a0';

// Русская запись: пробелы между тысячами, запятая. min: сколько знаков после запятой показать обязательно.
export function fmt(a, min = 0) {
  if (a === null || a === undefined || a === '') return '';
  let t = str(a);
  const neg = t.startsWith('-');
  if (neg) t = t.slice(1);
  let [int, frac = ''] = t.split('.');
  frac = frac.padEnd(min, '0');
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  return (neg ? '−' : '') + int + (frac ? ',' + frac : '');
}
export const money = (a) => fmt(a, 2);

// То, что набрал человек. Понимает и точку, и запятую, и пробелы.
export function parseUser(text) {
  const raw = String(text ?? '').replace(/[\s\u00a0\u202f]/g, '');
  if (!raw) return { empty: true };
  if (!/^[\d.,]+$/.test(raw)) return { error: 'Здесь нужно только число, без букв и знаков.' };
  const seps = raw.match(/[.,]/g) || [];
  if (seps.length > 1) return { error: 'В числе больше одной запятой. Напишите, например, 31,26.' };
  if (!/\d/.test(raw)) return { error: 'Не понял число. Напишите, например, 31,26.' };
  let t = raw.replace(',', '.');
  if (t.startsWith('.')) t = '0' + t;
  if (t.endsWith('.')) t = t.slice(0, -1);
  const [i, f] = t.split('.');
  if (i.length > 12 || (f && f.length > 6)) return { error: 'Слишком длинное число, проверьте.' };
  return { value: str(i.replace(/^0+(?=\d)/, '') + (f ? '.' + f : '')) };
}
