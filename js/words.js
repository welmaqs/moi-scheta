// Сумма прописью: 13277.53 → «тринадцать тысяч двести семьдесят семь рублей пятьдесят три копейки».
import { dec, round } from './num.js';

const ONES = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать',
  'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
const TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
const HUNS = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
const GROUPS = [
  null,
  { f: true, w: ['тысяча', 'тысячи', 'тысяч'] },
  { f: false, w: ['миллион', 'миллиона', 'миллионов'] },
  { f: false, w: ['миллиард', 'миллиарда', 'миллиардов'] },
];

export function plural(n, [one, few, many]) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b > 1 && b < 5) return few;
  return many;
}

function triple(n, feminine) {
  const out = [HUNS[Math.floor(n / 100)]];
  let r = n % 100;
  if (r >= 20) { out.push(TENS[Math.floor(r / 10)]); r %= 10; }
  if (feminine && r === 1) out.push('одна');
  else if (feminine && r === 2) out.push('две');
  else out.push(ONES[r]);
  return out.filter(Boolean);
}

function whole(n, feminine) {
  if (n === 0n) return ['ноль'];
  const parts = [];
  for (let g = 0; n > 0n; g++, n /= 1000n) {
    const t = Number(n % 1000n);
    if (!t) continue;
    if (!g) parts.unshift(...triple(t, feminine));
    else parts.unshift(...triple(t, GROUPS[g].f), plural(t, GROUPS[g].w));
  }
  return parts;
}

export function rubles(sum, capital = false) {
  const kop = round(dec(sum), 2).n;
  const r = kop / 100n, k = Number(kop % 100n);
  const text = [...whole(r, false), plural(Number(r % 100n), ['рубль', 'рубля', 'рублей']),
    ...whole(BigInt(k), true), plural(k, ['копейка', 'копейки', 'копеек'])].join(' ');
  return capital ? text[0].toUpperCase() + text.slice(1) : text;
}
