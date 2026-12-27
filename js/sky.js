// Где сейчас солнце и луна. Отсюда берутся краски картинки, оформление и строчки под приветствием.
const R = Math.PI / 180, DAY = 864e5;
const days = (d) => d / DAY + 2440587.5 - 2451545;
export function sunAt(date, lat, lon) {
  const d = days(+date), g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const H = ((280.46062 + 360.98564737 * d + lon) * R - ra), f = lat * R;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H));
  return { alt: alt / R, am: Math.sin(H) < 0 };
}
export const moonAge = (date) => { const x = ((+date - Date.UTC(2000, 0, 6, 18, 14)) / DAY) % 29.530588; return (x + 29.530588) % 29.530588; };
// Место: из данных, если часы устройства ему соответствуют, иначе по часовому поясу.
export function placeOf(p, date = new Date()) {
  const off = -date.getTimezoneOffset() / 60;
  if (p && Math.abs(p.tz - off) < 0.6) return p;
  return { lat: 46, lon: off * 15 - 7 };
}
export function sunTimes(date, pl) {
  const s = new Date(date); s.setHours(0, 0, 0, 0);
  let rise = null, set = null, prev = sunAt(s, pl.lat, pl.lon).alt;
  for (let m = 4; m <= 1440; m += 4) { const t = new Date(+s + m * 6e4), a = sunAt(t, pl.lat, pl.lon).alt; if (prev < -0.83 && a >= -0.83) rise = t; if (prev >= -0.83 && a < -0.83) set = t; prev = a; }
  return { rise, set, len: rise && set ? (set - rise) / 6e4 : 0 };
}
export function season(date) { const m = date.getMonth(); return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'; }
export const partOf = ({ alt, am }) => (alt < -8 ? 'night' : am && alt < 9 ? 'morning' : !am && alt < 7 ? 'evening' : 'day');

export function moment(date, place) {
  const pl = placeOf(place, date), sun = sunAt(date, pl.lat, pl.lon), t = date.getHours() + date.getMinutes() / 60;
  // Зимой темнеет рано: вечер держится до девяти, а утро начинается в шесть.
  const k = sun.am ? Math.min(1, Math.max(0, t - 5)) : t < 12 ? 0 : Math.min(1, Math.max(0, 22 - t)); if (sun.alt < -7) sun.alt = sun.alt + (-7 - sun.alt) * k;
  return { ...sun, part: partOf(sun), age: moonAge(date), season: season(date), date };
}
