import { h, icon, btn, ask, toast, saveFile, shareFile, canShare, MIME } from '../ui.js';
import * as store from '../store.js';
import * as A from '../actions.js';
import * as link from '../link.js';
import { longDate, localDay, clock, today, ruDate } from '../dates.js';
import { VERSION } from '../whatsnew.js';

const when = (at) => `${localDay(at) === today() ? 'сегодня' : longDate(localDay(at))} в ${clock(at)}`;

// Всё одним файлом: запасной путь, работает и без автоматической отправки.
export async function sendAll() {
  const name = `Мои счета, всё на ${ruDate(today())}.json`;
  const s = structuredClone(store.get()); delete s.settings.link;
  const data = store.pack(s, VERSION);
  const mail = store.get().settings.from?.mail;
  if (canShare() && matchMedia('(pointer: coarse)').matches) { if (await shareFile(name, data, MIME.json)) toast('Готово'); return; }
  saveFile(name, data, MIME.json);
  await ask('Файл скачан', [`Файл называется «${name}» и лежит в папке «Загрузки».`, `Прикрепите его к письму${mail ? ` на адрес ${mail}` : ''}.`], [{ label: 'Понятно', kind: 'main', value: true }]);
}

// Письма с исправлениями на главной
export function letters(refresh) {
  const f = link.from();
  return link.info().letters.map((l) => {
    const list = h('div', { class: 'stack' }), row = h('div', { class: 'row' });
    const el = h('section', { class: 'panel letter', 'aria-label': `Письмо, ${f.nom}` }, h('h2', {}, `${f.nom} пишет`), h('p', { class: 'pre' }, l.text), list, row);
    const read = btn('Прочитал', () => { link.answer(l.id, 'прочитал'); refresh(); }, { kind: 'main' });
    if (l.did) { list.append(h('p', { class: 'msg good' }, l.did.length ? `Внесено: ${l.did.join('; ')}` : 'Здесь это уже внесено.')); if (l.kept?.length) list.append(h('p', { class: 'msg warn' }, `Оставлено, как вписали вы: ${l.kept.join('; ')}`)); row.append(btn('Понятно', () => { link.answer(l.id, 'прочитал'); refresh(); }, { kind: 'main' })); return el; }
    if (!l.body) { row.append(read); return el; }
    if (!l.hand) { list.append(h('p', { class: 'soft' }, 'Вношу…')); return el; }
    link.letterChanges(l).then((c) => {
      if (c.error || !c.list.length) { list.append(h('p', { class: 'soft' }, c.error ? 'Исправление пришло с ошибкой, оно не применится.' : 'Здесь это уже исправлено.')); row.append(read); return; }
      list.append(...c.list.map((t) => h('p', { class: 'msg warn' }, t)));
      row.append(btn('Принять исправления', async () => {
        const now = await link.letterChanges(l); // за это время данные могли измениться
        A.log(now.state, null, null, `Приняты исправления: ${l.text.slice(0, 80)}`);
        store.replaceAll(now.state, 'перед исправлениями'); await store.settled(); link.answer(l.id, 'принял'); toast('Исправления приняты'); refresh();
      }, { kind: 'main', ic: 'check' }), btn('Не нужно', () => { link.answer(l.id, 'отказался'); refresh(); }));
    }).catch((e) => { link.trouble(e); row.append(read); });
    return el;
  });
}

let draft = { text: '' }; // набранное не пропадает, если выйти и вернуться

export function contact({ refresh }) {
  const s = store.get(), f = link.from(), Nom = f.nom[0].toUpperCase() + f.nom.slice(1), has = !!link.conf()?.url, mail = s.settings.from?.mail;
  const state = h('p'), talk = h('section', { class: 'panel talk' });
  const draw = () => {
    const i = link.info(), stale = i.sentAt && Date.now() - new Date(i.sentAt) > 3 * 864e5;
    state.className = 'msg ' + (link.on() && i.sentAt && !(i.waiting && i.error) && !stale ? 'good' : 'warn');
    state.textContent = !link.on() ? `Связь выключена. ${Nom} ваших счетов не видит, письма уходят через почту.` : i.error && i.waiting ? `Последнее ещё не ушло${i.sentAt ? `, до этого отправлено ${when(i.sentAt)}` : ''}. Уйдёт само, когда появится интернет.` : i.sentAt ? `Связь есть. ${Nom} видит ваши счета, последний раз ${when(i.sentAt)}.` : 'Отправляю первый раз…';
    talk.classList.toggle('hide', !i.talk.length);
    talk.replaceChildren(h('h2', {}, 'Переписка'), h('ul', {}, i.talk.slice(-8).reverse().map((x) => h('li', { class: x.mine ? 'mine' : '' }, h('p', { class: 'pre' }, x.text), h('small', {}, `${x.mine ? 'Вы' : Nom}, ${when(x.at)}${x.mine ? (x.sent ? ', отправлено' : ', ждёт интернета') : ''}`)))));
  };
  draw(); const off = link.onLink(draw);
  const text = h('textarea', { rows: 4, maxLength: 1100, id: 'letter', placeholder: 'Например: не печатается счёт за декабрь' }); text.value = draft.text;
  text.addEventListener('input', () => { draft.text = text.value; });
  const send = btn('Отправить', async () => {
    const say = text.value.trim();
    if (!say) { text.focus(); toast('Напишите пару слов'); return; }
    if (!link.on()) { // запасной путь: обычная почта с уже готовым письмом
      if (mail) location.href = `mailto:${mail}?subject=${encodeURIComponent('Мои счета')}&body=${encodeURIComponent(say + '\n\n' + link.where())}`; else await ask('Связь не подключена', ['Соберите всё одним файлом (ниже на этой странице) и отправьте его.'], [{ label: 'Понятно', kind: 'main', value: true }]);
      return;
    }
    send.disabled = true; link.event('help', `${say}\n\n${link.where()}`, say); const ok = await link.push(); send.disabled = false; draft = { text: '' }; text.value = ''; draw();
    if (ok) toast(`Отправлено. ${Nom} ответит прямо здесь, на главной`);
    else await ask('Сейчас нет интернета', ['Письмо сохранено и уйдёт само, как только появится связь. Если срочно, позвоните.'], [{ label: 'Понятно', kind: 'main', value: true }]);
  }, { kind: 'main', ic: 'send' });
  const more = h('details', { class: 'panel extra' }, h('summary', {}, h('span', {}, 'Связь и запасной файл'), icon('more')), h('div', { class: 'stack' },
    has && h('p', {}, link.on() ? `Что вписано на телефоне, само появляется на компьютере, и наоборот. Копию видит ${f.nom}, чтобы помочь. По дороге всё зашифровано, посторонний прочитать не сможет.` : 'Сейчас копия никуда не уходит, а телефон и компьютер не видят друг друга.'),
    has && h('div', {}, btn(link.on() ? 'Выключить связь' : 'Включить связь', () => { const v = !link.on(); store.change((d) => { d.settings.link.on = v; }); if (v) link.push(); refresh(); })),
    h('p', {}, 'Если связь не работает, всё можно собрать в один файл и отправить почтой: показания, счета, тарифы и реквизиты.'), h('div', {}, btn(canShare() ? 'Собрать и отправить' : 'Собрать файл', sendAll, { ic: 'share' }))));
  return { title: 'Письмо', leave: off, el: h('div', { class: 'stack' }, h('div', { class: 'head' }, h('h1', {}, s.settings.from ? `Написать ${f.dat}` : 'Написать'), h('p', {}, 'Что-то не так или есть вопрос: пишите прямо сюда.')),
    letters(refresh),
    h('section', { class: 'panel' }, h('label', { class: 'field' }, h('span', {}, 'Ваше письмо'), text), h('p', { class: 'soft' }, link.on() ? 'Ваши счета приложатся сами, цифры пересказывать не нужно.' : 'Откроется почта с готовым письмом, останется нажать «Отправить».'), h('div', {}, send)),
    has && state, talk, more) };
}
