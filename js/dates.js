// Месяцы и даты. Месяц хранится как "2026-12", день как "2026-12-31". Часовые пояса не участвуют.
export const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const p2 = (n) => String(n).padStart(2, '0');

export const ymParts = (ym) => ym.split('-').map(Number);
export const ymOf = (y, m) => `${y}-${p2(m)}`;
export function addMonths(ym, k) {
  const [y, m] = ymParts(ym);
  const t = y * 12 + (m - 1) + k;
  return ymOf(Math.floor(t / 12), (t % 12) + 1);
}
export const monthsBetween = (a, b) => { const [y1, m1] = ymParts(a), [y2, m2] = ymParts(b); return (y2 - y1) * 12 + m2 - m1; };
export const monthWord = (ym) => MONTHS[ymParts(ym)[1] - 1];
export const monthTitle = (ym) => { const w = monthWord(ym); return `${w[0].toUpperCase()}${w.slice(1)} ${ymParts(ym)[0]}`; };
export const monthIn = (ym) => `${monthWord(ym)} ${ymParts(ym)[0]}`;
export function lastDay(ym) {
  const [y, m] = ymParts(ym);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return `${ym}-${p2([31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])}`;
}
export const firstOfNext = (ym) => addMonths(ym, 1) + '-01';
export const ruDate = (d) => (d ? d.split('-').reverse().join('.') : '');
export const longDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${day} ${GEN[m - 1]} ${y}`; };
export const today = (now = new Date()) => `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
export const localDay = (iso) => today(new Date(iso));
export const clock = (iso) => { const d = new Date(iso); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export function validDate(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1) return false;
  return d <= lastDay(`${m[1]}-${m[2]}`);
}
