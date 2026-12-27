// Мелкие детали интерфейса: сборка элементов, значки, окна с вопросами, всплывающие сообщения.
// Пока палец или мышь нажаты, экран не перерисовывается: иначе кнопка успевала смениться под рукой и нажатие пропадало
let held = false, letGo = 0; const queue = new Set();
const release = (ms) => { clearTimeout(letGo); letGo = setTimeout(() => { held = false; const q = [...queue]; queue.clear(); q.forEach((f) => f()); }, ms); };
addEventListener('pointerdown', () => { held = true; clearTimeout(letGo); }, true);
for (const [n, ms] of [['pointerup', 350], ['pointercancel', 0], ['click', 0], ['blur', 0], ['keydown', 0]]) addEventListener(n, (e) => { if (held && (n !== 'blur' || e.target === window)) release(ms); }, true);
// Привычка щёлкать дважды: второй щелчок по той же кнопке не считается
addEventListener('click', (e) => { if (e.detail > 1 && e.target.closest?.('button, a, summary') && !e.target.closest('[data-fast]')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
export const whenFree = (f) => { if (held) queue.add(f); else f(); };

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && k !== 'form' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}

const I = {
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', go: '<path d="M5 12h14M13 6l6 6-6 6"/>', more: '<path d="M6 9l6 6 6-6"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  drop: '<path d="M12 3c4 4.800 6 7.700 6 11a6 6 0 0 1-12 0c0-3.300 2-6.200 6-11z"/>',
  hot: '<path d="M12 9c3 3.600 4.600 5.600 4.600 8a4.600 4.600 0 0 1-9.200 0c0-2.400 1.600-4.400 4.600-8z"/><path d="M9 2.500c-1 1.300 1 2.300 0 3.800M14.500 2.500c-1 1.300 1 2.300 0 3.800"/>',
  drain: '<path d="M4 7h7a4 4 0 0 1 4 4v2M12 13h6v3h-6zM15 19v2"/>',
  harm: '<path d="M20 4C9 4 5 9 5 14a5 5 0 0 0 5 5c6 0 10-5 10-15zM4 21c2-5 5-8 9-10"/>',
  power: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>',
  heat: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1.500 0 1-5 2-9.500z"/>',
  other: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', docs: '<path d="M8 3h7l4 4v11H8z"/><path d="M5 7v14h10M15 3v4h4"/>',
  tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.500" cy="8.500" r="1.500"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>', card: '<path d="M3 5h18v14H3z"/><path d="M7 10h6M7 14h10"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700"/><path d="M12 17v.1"/>',
  down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', print: '<path d="M7 8V3h10v5M5 8h14v8h-3v5H8v-5H5z"/>', share: '<path d="M4 12v8h16v-8M12 15V3M7.500 7.500L12 3l4.500 4.500"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  send: '<path d="M21 3L3 10.500l7 3 3 7.500z"/><path d="M21 3L10 13.500"/>', gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>', eye: '<path d="M2.500 12C5 7.500 8.300 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.800 6.500-9.500 6.500S5 16.500 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M4 12.500l5 5L20 6.500"/>', lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', plus: '<path d="M12 5v14M5 12h14"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.1"/>',
};
export const icon = (n, cls = '') => h('span', { class: 'ic ' + cls, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n] || I.other}</svg>` });
export const serviceIcon = (s) => icon({ cold: 'drop', hot: 'hot', drain: 'drain', harm: 'harm', power: 'power', heat: 'heat' }[s] || 'other');

export const btn = (label, onclick, { kind = '', ic, ...a } = {}) => h('button', { type: 'button', class: 'btn ' + kind, onclick, ...a }, ic && icon(ic), h('span', {}, label));
export const link = (label, href, { kind = '', ic, ...a } = {}) => h('a', { class: 'btn ' + kind, href, ...a }, ic && icon(ic), h('span', {}, label));

let tt;
export function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4200);
}

// Окно с вопросом. actions: [{label, value, kind}]. Возвращает value или null, если закрыли.
export function ask(title, body, actions) {
  return new Promise((ok) => {
    const d = h('dialog', { class: 'ask', 'aria-label': title });
    const end = (v) => { d.close(); d.remove(); ok(v); };
    d.append(h('h2', {}, title), ...[body].flat().filter(Boolean).map((b) => (b.nodeType ? b : h('p', {}, b))),
      h('div', { class: 'ask-actions' }, actions.map((a) => btn(a.label, () => { const v = a.get ? a.get() : a.value; if (v !== undefined) end(v); }, { kind: a.kind || '' }))));
    d.addEventListener('cancel', (e) => { e.preventDefault(); end(null); });
    document.body.append(d); d.showModal();
  });
}

export function saveFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const MIME = {
  pdf: 'application/pdf', zip: 'application/zip', json: 'application/json',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
export const canShare = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: MIME.pdf })] }); } catch { return false; } };
export async function shareFile(name, data, type) {
  try { await navigator.share({ files: [new File([data], name, { type })], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; saveFile(name, data, type); return true; }
}
export const pickFile = (accept) => new Promise((ok) => { const i = h('input', { type: 'file', accept, class: 'hide' }); i.addEventListener('change', () => { ok(i.files[0] || null); i.remove(); }); i.addEventListener('cancel', () => { ok(null); i.remove(); }); document.body.append(i); i.click(); });

// Текст меняется сразу и целиком, движение только для глаза: прочитать промежуточную, неверную сумму нельзя.
export const still = () => document.documentElement.dataset.still === '1';
export function roll(el, text) {
  const was = el.dataset.v; if (was === text) return el; el.dataset.v = text;
  if (was === undefined || still()) { el.textContent = text; return el; }
  const d = text.length - was.length; let n = 0;
  el.replaceChildren(...[...text].map((c, i) => { if (was[i - d] === c || c === ' ' || c === '\u00a0') return document.createTextNode(c); const s = h('span', { class: 'dig' }, c); s.style.animationDelay = `${n++ * 22}ms`; return s; })); el.normalize();
  return el;
}
export function letters(text) {
  let n = 0; const words = text.split(' ');
  return words.flatMap((w, i) => [h('span', { class: 'word' }, [...w].map((c) => { const s = h('span', { class: 'let' }, c); s.style.animationDelay = `${120 + n++ * 28}ms`; return s; })), i < words.length - 1 ? ' ' : '']);
}
