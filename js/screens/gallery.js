// Картина целиком: кто написал и когда. Можно полистать и оставить любую на главной.
import { h, btn, toast } from '../ui.js';
import * as store from '../store.js';
import { PICTURES } from '../pictures.js';
import { file, current, applyLook } from '../theme.js';

export const sign = (p) => h('span', {}, h('b', {}, `«${p.title}»`), `, ${p.author}`, p.year && h('i', {}, `, ${p.year}`));
export function choose(id) { store.change((d) => { d.settings.look = id; }); applyLook(); }
export function openPicture(after) {
  let i = PICTURES.indexOf(current());
  const img = h('img', { alt: '' }), text = h('p'), d = h('dialog', { class: 'gallery', 'aria-label': 'Картина целиком' });
  const draw = () => { const p = PICTURES[i]; img.src = file(p); img.alt = `${p.title}, ${p.author}`; text.replaceChildren(h('b', {}, p.title), h('small', {}, `${p.author}${p.year ? ', ' + p.year : ''}`)); };
  const step = (k) => { i = (i + k + PICTURES.length) % PICTURES.length; draw(); };
  const end = () => { d.close(); d.remove(); };
  d.append(img, h('div', { 'data-fast': '1' }, text, h('div', { class: 'row' }, btn('Закрыть', end, { kind: 'main' }), btn('Следующая', () => step(1), { ic: 'next' }), btn('Оставить эту', () => { choose(PICTURES[i].id); end(); toast('Эта картина останется на главной. Вернуть смену можно в разделе «Вид»'); after?.(); }))));
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }); d.addEventListener('cancel', (e) => { e.preventDefault(); end(); });
  draw(); document.body.append(d); d.showModal();
}
