// Стена с картиной. Картина выбирается по времени года и суток, а цвета всего приложения взяты из неё же (js/pictures.js).
import { moment, sunTimes, placeOf } from './sky.js';
import { PICTURES } from './pictures.js';
import * as store from './store.js';

const root = document.documentElement, box = document.getElementById('scene'), calm = matchMedia('(prefers-reduced-motion: reduce)');
export const file = (p, kind = '') => `./img/${p.id}${kind}.webp`;
const tall = () => innerWidth / innerHeight < 0.8;
export const now = () => moment(new Date(), store.get().settings.place);
export const isStill = () => { const v = store.get().settings.motion; return v ? v === 'off' : calm.matches; };

// Подходящие картины: сначала точно по сезону и часу, иначе по часу. Каждый день следующая из подходящих.
export function suits(m) { const by = PICTURES.filter((p) => p.part.includes(m.part)), own = by.filter((p) => p.season.includes(m.season)); return own.length ? own : by; }
const dayNo = (d) => Math.floor((+d - d.getTimezoneOffset() * 6e4) / 864e5);
export function current() {
  const chosen = PICTURES.find((p) => p.id === store.get().settings.look); if (chosen) return chosen;
  const m = now(), list = suits(m); return list[dayNo(m.date) % list.length];
}

// Стекло подкрашено самой картиной: её тёмный оттенок, приглушённый почти до ночного
const mix = (hex, k) => [1, 3, 5].map((i, n) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k + [13, 17, 25][n] * (1 - k)));
function paint(p) {
  const st = root.style, set = (k, v) => st.setProperty(k, v);
  root.dataset.part = now().part; 
  const deep = mix(p.colors['main-deep'], 0.34); set('--deep', deep.join(' ')); set('--lift', mix(p.colors['main-deep'], 0.62).join(' '));
  document.querySelector('meta[name=theme-color]').content = `rgb(${deep.join(',')})`;
}

let shown = '', wait = 0;
// Новая картина сначала загружается целиком и только потом мягко проступает поверх прежней
function hang(p, tries = 0) {
  const src = file(p, tall() ? '-v' : ''); if (src === shown) return; shown = src; const turn = ++wait;
  const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = src;
  im.decode().then(() => {
    if (turn !== wait) return;
    im.style.objectPosition = tall() ? '50% 0' : `${p.x}% ${p.y}%`;
    const old = [...box.children]; box.append(im); paint(p); void im.offsetWidth; im.className = 'on';
    setTimeout(() => old.forEach((o) => o.remove()), isStill() || !old.length ? 0 : 1900);
  }).catch(() => { if (turn !== wait) return; shown = ''; const l = suits(now()); if (tries < l.length) hang(l[(l.indexOf(p) + 1) % l.length], tries + 1); }); // без интернета картина могла не успеть сохраниться
}
export function applyLook() { root.dataset.still = isStill() ? '1' : '0'; hang(current()); }
export function startTheme() {
  root.dataset.still = isStill() ? '1' : '0'; const p = current(); paint(p); hang(p);
  calm.addEventListener('change', applyLook); setInterval(applyLook, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) applyLook(); });
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(applyLook, 250); });
  const top = document.getElementById('top'), lift = () => top.classList.toggle('solid', scrollY > 24); addEventListener('scroll', lift, { passive: true }); lift();
  // Картины этого времени года сохраняются на устройстве заранее, чтобы были и без интернета
  navigator.serviceWorker?.ready.then((r) => { const s = now().season, l = PICTURES.filter((x) => x.season.includes(s)).flatMap((x) => [file(x, tall() ? '-v' : ''), file(x, '-s')]); setTimeout(() => r.active?.postMessage({ pics: l }), 3000); }).catch(() => {});
}
// На главной картина ясная, на рабочих экранах чуть размыта, чтобы не спорила с цифрами
export const stage = (work) => box.classList.toggle('work', work);

const hm = (d) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const DAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
// Строчки под приветствием: дата, солнце, день, луна. Всё считается на месте.
export function facts(longDate, today, minutes) {
  const d = new Date(), pl = placeOf(store.get().settings.place, d), t = sunTimes(d, pl), out = [`${DAYS[d.getDay()]}, ${longDate(today(d)).replace(/ \d+$/, '')}`];
  if (t.rise && t.set) {
    out.push(d < t.rise ? `Солнце взойдёт в ${hm(t.rise)}` : d < t.set ? `Солнце взошло в ${hm(t.rise)}, сядет в ${hm(t.set)}` : `Солнце село в ${hm(t.set)}`);
    const w = sunTimes(new Date(+d - 7 * 864e5), pl), k = Math.round(t.len - w.len);
    if (w.len) out.push(Math.abs(k) < 1 ? 'День почти не меняется' : `За неделю день ${k > 0 ? 'прибавился' : 'убавился'} на ${minutes(Math.abs(k))}`);
  }
  const m = now(), a = m.age / 29.530588, mo = d.getMonth();
  if (m.alt < 0) out.push(a < 0.03 || a > 0.97 ? 'Сегодня новолуние' : Math.abs(a - 0.5) < 0.03 ? 'Сегодня полнолуние' : a < 0.5 ? 'Луна растёт' : 'Луна убывает');
  if (mo === 6 || mo === 7) out.push('На Волге цветут лотосы');
  return out;
}
