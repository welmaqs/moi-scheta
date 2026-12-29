// Запуск, переходы между экранами, обновление.
import { h, icon, btn, toast } from './ui.js';
import * as store from './store.js';
import { SECTIONS, screenOf } from './sections.js';
import { home } from './screens/home.js';
import { monthScreen } from './screens/month.js';
import { docsScreen, archive } from './screens/docs.js';
import { welcome, applySize } from './screens/more.js';
import * as link from './link.js';
import { startTheme, stage } from './theme.js';

const view = document.getElementById('view'), top = document.getElementById('top'), banner = document.getElementById('banner');
let current = null, shown = '', lettersShown = 0;
// «Назад» ведёт туда, откуда пришли: на главную или в «Счета»
const came = new Map(); let base = '#/', docked = false;

const at = link.place;
const go = (hash) => { if (at() === hash) render(); else location.hash = hash; };
const install = { ready: null, get run() { return async () => { const e = install.ready; install.ready = null; e?.prompt(); await e?.userChoice; }; } };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.ready = e; if (!at() || at() === '#/') { if (store.get().objects.length && !document.querySelector('dialog[open]')) render(true); } });
addEventListener('appinstalled', () => { install.ready = null; });

function pick() {
  const p = at().replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const ctx = { go, install, refresh: () => render(true) };
  if (!store.get().objects.length) return welcome({ ...ctx, args: [] });
  if (p[0] === 'o' && p[3] === 'docs') return docsScreen({ ...ctx, args: [p[1], p[2]] });
  if (p[0] === 'o' && p[2]) return monthScreen({ ...ctx, args: [p[1], p[2]] });
  if (p[0] === 'o') return archive({ ...ctx, args: [p[1]] });
  const sec = screenOf(p[0]); if (!sec) return null;
  const r = sec.screen({ ...ctx, args: p.slice(1) });
  if (r && sec.parent) r.back ||= '#/' + sec.parent;
  return r;
}

// Нижняя панель: главная и разделы, всегда на одном месте
function menu(at) {
  document.getElementById('dock')?.remove(); if (at === null) return;
  const s = store.get(), seen = s.settings.seenSections, item = (href, ic, title, short, on, fresh) => h('a', { href, title, 'aria-label': title, 'aria-current': on ? 'page' : null }, icon(ic), h('span', {}, short), fresh && h('i', { class: 'new' }, 'новое'));
  document.body.append(h('nav', { id: 'dock', 'aria-label': 'Разделы' }, item('#/', 'home', 'Главная', 'Главная', !at),
    SECTIONS.map((x) => { const t = typeof x.title === 'function' ? x.title(s) : x.title; return item('#/' + x.id, x.icon, t, x.short || t, x.id === at, seen && !seen.includes(x.id)); })));
}

function render(stay = false) {
  const y = scrollY;
  current?.leave?.(); document.getElementById('bar')?.remove(); document.querySelectorAll('dialog').forEach((d) => d.remove());
  const atHome = !at().replace(/^#\/?/, '');
  let r;
  try { r = pick() || home({ go, install, refresh: () => render(true) }); } catch (e) { console.error(e); link.trouble(e); link.push(); r = { title: 'Ошибка', el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, 'Этот экран не открылся'), h('p', {}, 'Данные целы. Вернитесь на главную, а если повторится, напишите об этом.')), h('div', { class: 'row' }, h('a', { class: 'btn main', href: '#/' }, 'На главную'), h('a', { class: 'btn', href: '#/link' }, 'Написать'))) }; }
  current = r;
  const depth = (x) => x.split('/').filter(Boolean).length, way = stay === true ? '' : atHome ? 'up' : depth(at()) < depth(shown) ? 'bck' : 'fwd';
  const page = at().replace(/^#\/?/, '').split('/'), first = !store.get().objects.length, dock = !first && !page[1] && !screenOf(page[0])?.parent, hash = at() || '#/';
  if (stay !== true && hash !== shown) { if (docked) came.set(hash, shown); else if (way === 'fwd') came.delete(hash); }
  if (dock) { came.clear(); if (hash === '#/' || hash === '#/archive') base = hash; } docked = dock;
  const back = came.get(hash) || r.back || base;
  menu(dock ? page[0] : null); document.body.classList.toggle('docked', dock);
  top.classList.toggle('hide', dock || first);
  if (!dock && !first) top.replaceChildren(h('div', { class: 'in' },
    [h('a', { href: back }, icon('back'), 'Назад'), h('span', { class: 'grow' }), back !== '#/' && h('a', { href: '#/', class: 'home', 'aria-label': 'Главная' }, icon('home'), h('span', {}, 'Главная')), at() !== '#/link' && h('a', { href: '#/link', class: 'write', 'aria-label': 'Написать' + (store.get().settings.from ? ' ' + link.from().dat : '') }, icon('chat'), store.get().settings.from ? h('span', {}, 'Написать', h('i', {}, ' ' + link.from().dat)) : h('span', {}, 'Написать'))]));
  link.visited(at() || '#/', r.title);
  document.title = r.title ? `${r.title}, Мои счета` : 'Мои счета';
  view.className = [r.bar ? 'with-bar' : '', atHome && !first ? 'home' : '', way].join(' ').trim(); view.replaceChildren(r.el); if (r.bar) document.body.append(r.bar);
  if (stay === true) scrollTo(0, y); else { scrollTo(0, 0); if (shown) view.focus({ preventScroll: true }); }
  shown = at() || '#/'; stage(!atHome && store.get().objects.length > 0);
  if (atHome && store.get().objects.length) { const ids = SECTIONS.map((x) => x.id), seen = store.get().settings.seenSections || []; if (ids.some((i) => !seen.includes(i))) setTimeout(() => store.change((s) => { s.settings.seenSections = ids; }), 0); }
}

function say(text, action, bad) { banner.className = bad ? 'error' : ''; banner.replaceChildren(...(text ? [h('span', {}, text), action].filter(Boolean) : [])); }

// Обновление: новая версия скачивается целиком, проверяется и включается при следующем открытии или по кнопке.
async function updates() {
  if (!('serviceWorker' in navigator)) return;
  let had = !!navigator.serviceWorker.controller, reloading = false; // самая первая установка экран не перезагружает, а любая следующая должна
  navigator.serviceWorker.addEventListener('controllerchange', async () => { if (!had) { had = true; return; } if (reloading) return; reloading = true; current?.leave?.(); await store.settled(); location.reload(); });
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const apply = () => reg.waiting?.postMessage('go');
    if (reg.waiting && had) { apply(); return; }
    // Новая версия могла начать ставиться раньше, чем мы дошли до этой строки, поэтому смотрим и на уже идущую установку
    let offered = null;
    const offer = (w) => { if (offered === w || !navigator.serviceWorker.controller) return; offered = w; say('Есть обновление приложения. Данные останутся на месте.', btn('Обновить', apply, { kind: 'mini' })); };
    const watch = (w) => { if (!w) return; if (w.state === 'installed') offer(w); else w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); };
    reg.addEventListener('updatefound', () => watch(reg.installing)); if (had) watch(reg.installing);
    // Отошёл от приложения, пока ждало обновление: оно включается само, нажимать не нужно
    document.addEventListener('visibilitychange', () => { if (document.hidden && offered) apply(); });
    let last = Date.now();
    const fresh = (gap) => { if (!document.hidden && Date.now() - last > gap) { last = Date.now(); reg.update().catch(() => {}); } };
    document.addEventListener('visibilitychange', () => fresh(18e5)); setInterval(() => fresh(36e5), 6e5); // окно могут не закрывать неделями
  } catch (e) { console.warn('Работа без интернета недоступна', e); }
}

await store.load();
applySize();
startTheme();
store.subscribe((s, why) => {
  if (why === 'other') { applySize(); render(true); }
  if (why === 'error') say('Не получилось сохранить данные на устройстве. Проверьте, есть ли свободное место, и сделайте копию.', h('a', { class: 'btn mini', href: '#/copy' }, 'Сделать копию'), true);
});
// Пришли по ссылке из письма: данные достаются сами, нажимать больше ничего не надо
async function enter() {
  const code = link.invited(); if (!code) return;
  history.replaceState(null, '', location.pathname + '#/');
  if (code === link.code() && store.get().objects.length) return; // нажали ту же ссылку ещё раз: счета уже здесь
  for (;;) {
    top.replaceChildren(); view.replaceChildren(h('div', { class: 'welcome panel' }, h('img', { src: './icons/icon-192.png', alt: '' }), h('h1', {}, 'Мои счета'), h('p', { role: 'status' }, 'Открываю ваши счета…')));
    try { await link.join(code); applySize(); return; } catch (e) {
      const own = store.get().objects.length; console.info('Вход по ссылке', String(e?.message || e)); if (own) return;
      const again = await new Promise((ok) => view.replaceChildren(h('div', { class: 'welcome panel' }, h('h1', {}, 'Не получилось открыть'), h('p', {}, 'Похоже, нет интернета. Проверьте его и нажмите ещё раз.'), btn('Попробовать ещё раз', () => ok(true), { kind: 'main' }), btn('Открыть файлом', () => ok(false), { kind: 'quiet' }))));
      if (!again) return;
    }
  }
}
await enter();
addEventListener('hashchange', async () => { if (link.invited()) await enter(); render(); });
render();
link.onLink(() => { if (!at().replace(/^#\/?/, '') && link.info().letters.length !== lettersShown) { lettersShown = link.info().letters.length; render(true); } });
link.onFresh((r) => { applySize(); render(true); lettersShown = link.info().letters.length; if (!r) return; const n = [...r.added, ...r.newer, ...r.gone]; if (r.lost.length) toast(`${r.lost[0]}: месяц закрыт на другом устройстве, правка отсюда не вошла`); else if (n.length) toast(`С другого устройства: ${n[0]}${n.length > 1 ? ` и ещё ${n.length - 1}` : ''}`); });
link.start();
updates();
