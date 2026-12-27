// Из чего сложился счёт: ширина куска равна доле услуги
import { h } from './ui.js';
export function share(rows) {
  const bits = rows.map((r) => h('i', { class: 'svc-' + r.line.service, title: r.line.title })), el = h('div', { class: 'share', 'aria-hidden': 'true' }, bits);
  const set = (list) => {
    const v = list.map((r) => Math.max(0, Number(r.sum || 0))), all = v.reduce((a, x) => a + x, 0);
    el.classList.toggle('blank', !all); bits.forEach((b, i) => { b.style.flexGrow = String(all ? Math.max((v[i] / all) * 100, v[i] ? 1.2 : 0) : 1); b.classList.toggle('hide', !!all && !v[i]); });
  };
  set(rows); return { el, set };
}
