// Разделы нижней панели. Чтобы добавить новый, допишите строку в SECTIONS: он появится у всех сам, с пометкой «новое».
// screen получает { args, go, refresh } и возвращает { title, el }. inner: страницы на шаг глубже, оттуда «Назад» ведёт в свой раздел.
import { archive } from './screens/docs.js';
import { tariffs, journal, cards, copy, help, look } from './screens/more.js';
import { contact } from './screens/contact.js';
import { from } from './link.js';

export const SECTIONS = [
  { id: 'archive', short: 'Счета', title: 'Счета', icon: 'docs', screen: archive, inner: { tariffs, journal } },
  { id: 'link', short: 'Написать', title: (s) => (s.settings.from ? `Написать ${from().dat}` : 'Написать'), icon: 'chat', screen: contact },
  { id: 'help', short: 'Помощь', title: 'Помощь', icon: 'help', screen: help, inner: { view: look, cards, copy } },
];
export const screenOf = (id) => { for (const x of SECTIONS) { if (x.id === id) return { screen: x.screen }; if (x.inner && Object.hasOwn(x.inner, id)) return { screen: x.inner[id], parent: x.id }; } return null; };
