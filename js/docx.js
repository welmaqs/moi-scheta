// Те же три документа в Word, чтобы можно было поправить слово руками.
import { zip } from './zip.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const run = (t, o = {}) => `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${o.b ? '<w:b/>' : ''}<w:sz w:val="${(o.size || 11) * 2}"/><w:szCs w:val="${(o.size || 11) * 2}"/></w:rPr>${String(t).split('\n').map((s, i) => (i ? '<w:br/>' : '') + `<w:t xml:space="preserve">${esc(s)}</w:t>`).join('')}</w:r>`;
const TAB = '<w:r><w:tab/></w:r>';
const par = (runs, o = {}) => `<w:p><w:pPr>${o.sect || ''}${o.tab ? `<w:tabs><w:tab w:val="${o.tabRight ? 'right' : 'left'}" w:pos="${o.tab}"/></w:tabs>` : ''}<w:spacing w:before="${o.before || 0}" w:after="${o.after ?? 60}"/><w:jc w:val="${o.h || 'left'}"/></w:pPr>${runs}</w:p>`;
const P = (t, o = {}) => par(run(t, o), o);
const edge = (n, on) => `<w:${n} w:val="${on ? 'single' : 'nil'}"${on ? ' w:sz="6" w:space="0" w:color="000000"' : ''}/>`;

function cell(t, w, o = {}) {
  const b = o.bd || 'tlbr';
  return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.merge ? `<w:vMerge${o.merge === 'start' ? ' w:val="restart"' : ''}/>` : ''}<w:tcBorders>${edge('top', b.includes('t'))}${edge('left', b.includes('l'))}${edge('bottom', b.includes('b'))}${edge('right', b.includes('r'))}</w:tcBorders>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:vAlign w:val="${o.v || 'center'}"/></w:tcPr>${P(t, { ...o, after: 0 })}</w:tc>`;
}
const row = (cells, min = 0) => `<w:tr><w:trPr><w:cantSplit/>${min ? `<w:trHeight w:val="${min}"/>` : ''}</w:trPr>${cells.join('')}</w:tr>`;
const table = (ws, rows) => `<w:tbl><w:tblPr><w:tblW w:w="${ws.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
const scale = (ws, total) => { const s = ws.reduce((a, b) => a + b, 0); return ws.map((w) => Math.round((w / s) * total)); };
const HEAD = { b: 1, h: 'center', fill: 'DCE4F0' };

function items(ws, head, rows, aligns, totals) {
  const last = ws.length - 1, rest = ws.slice(0, -1).reduce((a, b) => a + b, 0);
  return table(ws, [
    row(head.map((t, i) => cell(t, ws[i], HEAD)), 480),
    ...rows.map((r) => row(r.map((t, i) => cell(t, ws[i], { h: aligns[i] || 'center' })), 560)),
    ...totals.map(([l, v]) => row([cell(l, rest, { span: last, b: 1, h: 'right', bd: 'r' }), cell(v, ws[last], { b: 1, h: 'right' })], 340)),
  ]);
}

const W = 10150, WL = 15080; // ширина текста на А4, книжная и альбомная
const sect = (land, end) => `<w:sectPr>${end ? '' : '<w:type w:val="nextPage"/>'}<w:pgSz w:w="${land ? 16838 : 11906}" w:h="${land ? 11906 : 16838}"${land ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="880" w:right="878" w:bottom="700" w:left="878" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>`;

function bill(m) {
  const d = m.d, b = d.bank, w = scale([10, 23, 33, 9.5, 24.5], W), L = w[0] + w[1] + w[2];
  const out = m.corner ? [P(m.corner, { h: 'right', size: 12, after: 120 })] : [];
  out.push(table(w, [
    row([cell(b.name, L, { span: 3, bd: 'tlr', v: 'top' }), cell('БИК', w[3]), cell(b.bik, w[4])], 340),
    row([cell('Банк получателя', L, { span: 3, bd: 'lbr', size: 9, v: 'bottom' }), cell('Сч. №', w[3], { v: 'top' }), cell(b.corr, w[4], { v: 'top' })], 520),
    row([cell('ИНН ' + b.inn, w[0] + w[1], { span: 2 }), cell('КПП ' + (b.kpp || ''), w[2]), cell('Сч. №', w[3], { merge: 'start', v: 'top' }), cell((b.accLabel ? b.accLabel + '\n' : '') + b.acc, w[4], { merge: 'start', v: 'top' })], 340),
    row([cell(b.recipient, L, { span: 3, bd: 'tlr' }), cell('', w[3], { merge: 'go' }), cell('', w[4], { merge: 'go' })], 400),
    row([cell('Получатель', L, { span: 3, bd: 'lbr', size: 9 }), cell('', w[3], { merge: 'go' }), cell('', w[4], { merge: 'go' })], 260),
  ]));
  out.push(P(m.bill.title, { b: 1, size: 16, before: 360, after: 200 }));
  const sw = scale([15, 85], W);
  out.push(table(sw, [['Поставщик:', d.supplier], ['Покупатель:', d.buyer]].map(([l, t]) => row([cell(l, sw[0], { bd: '-', v: 'top' }), cell(t.join('\n'), sw[1], { bd: '-', b: 1, v: 'top' })], 700))));
  out.push(P('', { after: 0, size: 6 }));
  out.push(items(scale([6, 56, 11, 10, 11, 14.5], W), ['№', d.billItemsHead, 'Кол-во', 'Ед. изм', 'Цена', 'Сумма'],
    m.items.map((i) => [i.no, i.billName, i.qty, i.unit, i.tariff, i.sum]), { 1: 'left', 5: 'right' }, [['Итого:', m.total], ['В том числе НДС:', '0,00'], ['Всего к оплате:', m.total]]));
  out.push(P(m.bill.words, { before: 240, after: 480 }));
  if (d.signBillUnder) { out.push(par(run('Руководитель', { b: 1 }) + TAB + run('_________________________'), { tab: 1900, after: 0 })); out.push(par(TAB + run(d.signBill, { b: 1, size: 10 }), { tab: 1900 })); }
  else out.push(P(`Руководитель _________________ / ${d.signBill} /`));
  return out.join('');
}
function act(m) {
  const d = m.d;
  const out = d.landlordAct.map((t, i) => (i === 0 && m.corner ? par(run(t) + TAB + run(m.corner, { size: 12 }), { tab: W, tabRight: 1 }) : P(t)));
  out.push(P(m.act.title, { b: 1, size: 15, h: 'center', before: 300, after: 300 }));
  d.tenantAct.forEach((t) => out.push(P(t)));
  out.push(P('', { after: 0, size: 6 }));
  out.push(items(scale([6, 49, 14, 17, 11, 15], W), ['№', 'Наименование работы (услуги)', 'Ед. измер.', 'Количество', 'Цена', d.sumHead],
    m.items.map((i) => [i.no, i.actName, i.unit, i.qty, i.tariff, i.sum]), { 1: 'left', 5: 'right' }, [[d.totalAct, m.total]]));
  out.push(par(run('Исполнитель _________________') + TAB + run('Заказчик _________________'), { tab: 6100, before: 900 }));
  if (d.signAct) out.push(P(d.signAct));
  return out.join('');
}
function calc(m) {
  const d = m.d, out = [];
  if (m.corner) out.push(P(m.corner, { h: 'right', size: 13, after: 0 }));
  out.push(P(m.calcDoc.title, { b: 1, size: 15, h: 'center' }), P(m.calcDoc.sub, { b: 1, size: 12, h: 'center', after: 300 }));
  out.push(items(scale([40, 12, 12, 11, 9, 9.5, 13, 10, 14], WL), ['ЗАТРАТЫ', 'Нач. показ.', 'Конечн. показ.', 'Разница', 'Коэф. тр.', 'Потери', d.qtyHead, 'Тариф', 'Сумма'],
    m.items.map((i) => [i.calcName, i.start, i.end, i.diff, i.coef, i.loss, i.qty, i.tariff, i.sum]), { 0: 'left', 8: 'right' }, [[d.totalCalc, m.total]]));
  m.calcDoc.notes.forEach((t) => out.push(P(t, { size: 10, before: 100 })));
  out.push(par(run('_____________________ ПОДПИСЬ АРЕНДОДАТЕЛЯ') + TAB + run('_____________________ ПОДПИСЬ АРЕНДАТОРА'), { tab: 8700, before: 900 }));
  return out.join('');
}

export async function docsDocx(m, which = 'all') {
  const make = { bill, act, calc };
  const list = which === 'all' ? ['bill', 'act', 'calc'] : [which];
  let body = '';
  list.forEach((k, i) => {
    body += make[k](m);
    const land = k === 'calc';
    body += i < list.length - 1 ? par('', { sect: sect(land), after: 0 }).replace(/(<w:sectPr>.*?<\/w:sectPr>)(.*?)<\/w:pPr>/, '$2$1</w:pPr>') : sect(land, true);
  });
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006';
  return zip([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="${PK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PK}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>` },
    { name: 'word/document.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>` },
  ]);
}
