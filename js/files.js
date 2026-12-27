// Выдача документов: скачать, отправить, напечатать.
import { layoutDocs, pageSvg } from './layout.js';
import { fileName } from './docmodel.js';
import { saveFile, shareFile, MIME, toast } from './ui.js';

const fonts = {};
const loadFont = (k) => (fonts[k] ||= fetch(`./fonts/doc-${k}.ttf`).then((r) => { if (!r.ok) throw new Error('Шрифт не загрузился'); return r.arrayBuffer(); }).then((b) => new Uint8Array(b)).catch((e) => { delete fonts[k]; throw e; }));

export async function makeFile(m, which, ext) {
  const name = fileName(m, which, ext);
  let data;
  if (ext === 'pdf') data = await (await import('./pdf.js')).makePdf(layoutDocs(m, which), name.slice(0, -4), loadFont);
  else if (ext === 'xlsx') data = await (await import('./xlsx.js')).docsXlsx(m, which);
  else data = await (await import('./docx.js')).docsDocx(m, which);
  return { name, data, type: MIME[ext] };
}
export async function download(m, which, ext) {
  try { const f = await makeFile(m, which, ext); saveFile(f.name, f.data, f.type); toast(`Скачано: ${f.name}`); } catch (e) { console.error(e); toast('Не получилось сделать файл. Попробуйте ещё раз.'); }
}
export async function send(m, which, ext = 'pdf') { const f = await makeFile(m, which, ext); return shareFile(f.name, f.data, f.type); }

export async function printDocs(m, which) {
  const box = document.getElementById('print');
  box.innerHTML = layoutDocs(m, which).map((p) => `<div class="pg ${p.name}">${pageSvg(p)}</div>`).join('');
  try { await Promise.all([document.fonts.load('400 11px DocRoman', 'Ж'), document.fonts.load('700 11px DocRoman', 'Ж')]); } catch { /* напечатается запасным шрифтом */ }
  const old = document.title; document.title = fileName(m, which, 'pdf').slice(0, -4);
  addEventListener('afterprint', () => { document.title = old; }, { once: true });
  window.print();
}
