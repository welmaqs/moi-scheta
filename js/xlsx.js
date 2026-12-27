// Книга Excel с живыми формулами: итог пересчитается сам, если расчётчик поправит клетку.
import { zip } from './zip.js';
import { str } from './num.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const col = (i) => String.fromCharCode(65 + i);

class Styles {
  constructor() {
    this.fonts = ['<font><sz val="11"/><color rgb="FF000000"/><name val="Times New Roman"/><family val="1"/></font>'];
    this.fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    this.nums = []; this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']; this.cache = {};
  }
  idx(list, x) { let i = list.indexOf(x); if (i < 0) i = list.push(x) - 1; return i; }
  get(s = {}) {
    const k = JSON.stringify(s);
    if (k in this.cache) return this.cache[k];
    const font = this.idx(this.fonts, `<font>${s.b ? '<b/>' : ''}<sz val="${s.size || 11}"/><color rgb="FF000000"/><name val="Times New Roman"/><family val="1"/></font>`);
    const fill = s.fill ? this.idx(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const e = (n, on) => (on ? `<${n} style="${on}"><color rgb="FF000000"/></${n}>` : `<${n}/>`);
    const bd = s.box ? { l: 'thin', r: 'thin', t: 'thin', b: 'thin' } : s.bd || {};
    const border = this.idx(this.borders, `<border>${e('left', bd.l)}${e('right', bd.r)}${e('top', bd.t)}${e('bottom', bd.b)}<diagonal/></border>`);
    let num = 0;
    if (s.num === '@') num = 49;
    else if (s.num) num = 164 + this.idx(this.nums, s.num);
    const xf = `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${s.h || 'left'}" vertical="${s.v || 'center'}"${s.wrap === false ? '' : ' wrapText="1"'}/></xf>`;
    return (this.cache[k] = this.xfs.push(xf) - 1);
  }
  xml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${this.nums.length ? `<numFmts count="${this.nums.length}">${this.nums.map((n, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(n)}"/>`).join('')}</numFmts>` : ''}<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Обычный" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

export class Sheet {
  constructor(name, widths, landscape = false) { this.name = name; this.widths = widths; this.landscape = landscape; this.rows = {}; this.heights = {}; this.merges = []; this.r = 1; }
  set(r, c, cell, style) { (this.rows[r] ||= {})[c] = { ...cell, style }; return this; }
  // Текст или число в объединённых клетках c1..c2
  put(r, c1, c2, cell, style, r2 = r) {
    for (let y = r; y <= r2; y++) for (let x = c1; x <= c2; x++) this.set(y, x, y === r && x === c1 ? cell : {}, style);
    if (c2 > c1 || r2 > r) this.merges.push(`${col(c1)}${r}:${col(c2)}${r2}`);
  }
  xml(st, active) {
    const rows = Object.keys(this.rows).map(Number).sort((a, b) => a - b).map((r) => {
      const cells = Object.keys(this.rows[r]).map(Number).sort((a, b) => a - b).map((c) => {
        const x = this.rows[r][c], ref = `r="${col(c)}${r}" s="${st.get(x.style)}"`;
        if (x.f !== undefined) return `<c ${ref}><f>${esc(x.f)}</f>${x.n !== undefined && x.n !== null ? `<v>${x.n}</v>` : ''}</c>`;
        if (x.n !== undefined && x.n !== null) return `<c ${ref}><v>${x.n}</v></c>`;
        if (x.t !== undefined && x.t !== '') return `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${esc(x.t)}</t></is></c>`;
        return `<c ${ref}/>`;
      }).join('');
      return `<row r="${r}"${this.heights[r] ? ` ht="${this.heights[r]}" customHeight="1"` : ''}>${cells}</row>`;
    }).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"${active ? ' tabSelected="1"' : ''} workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${this.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${this.merges.length ? `<mergeCells count="${this.merges.length}">${this.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<printOptions horizontalCentered="1"/><pageMargins left="0.6" right="0.6" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${this.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="1"/></worksheet>`;
  }
}

export async function makeBook(sheets) {
  const st = new Styles();
  const xml = sheets.map((s, i) => s.xml(st, i === 0));
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const P = 'http://schemas.openxmlformats.org/package/2006';
  return zip([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: st.xml() },
    ...xml.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x })),
  ]);
}

const T = (t) => ({ t }), N = (v) => ({ n: v === null || v === undefined || v === '' ? null : str(v) });
const numFmt = (v) => { const f = (String(v ?? '').split('.')[1] || '').length; return '#,##0' + (f ? '.' + '0'.repeat(f) : ''); };
const box = { box: 1, h: 'center' }, left = { box: 1, h: 'left' }, head = { box: 1, h: 'center', b: 1, fill: 'DCE4F0' };
const cash = { box: 1, h: 'right', num: '#,##0.00' }, cashB = { ...cash, b: 1 };
const lines = (t, w) => t.split('\n').reduce((a, s) => a + Math.max(1, Math.ceil(s.length / w)), 0);

export async function docsXlsx(m, which = 'all') {
  const d = m.d, sheets = [], all = which === 'all';
  const first = 5, pos = {};
  m.items.forEach((i, k) => { pos[i.row.id] = first + k; });
  const S = {};
  if (all || which === 'calc') {
    const s = (S.calc = new Sheet('Акт-расчёт', [44, 12, 12, 11, 9, 9, 13, 10, 14], true));
    s.put(1, 0, m.corner ? 6 : 8, T(m.calcDoc.title), { b: 1, size: 14, h: 'center' });
    if (m.corner) s.put(1, 7, 8, T(m.corner), { h: 'right' });
    s.put(2, 0, 8, T(m.calcDoc.sub), { b: 1, h: 'center' });
    ['ЗАТРАТЫ', 'Нач. показ.', 'Конечн. показ.', 'Разница', 'Коэф. тр.', 'Потери', d.qtyHead, 'Тариф', 'Сумма'].forEach((t, c) => s.set(4, c, T(t), head));
    s.heights[1] = 22; s.heights[4] = 32;
    m.items.forEach((i, k) => {
      const r = first + k, w = i.row, L = w.line;
      const n = (c, v, st = box) => s.set(r, c, N(v), { ...st, num: numFmt(v) });
      s.set(r, 0, T(i.calcName), left); n(1, w.start); n(2, w.end);
      let f;
      if (L.kind === 'meter') f = w.replaced ? null : `C${r}-B${r}`;
      else f = L.from.filter((id) => pos[id]).map((id) => `D${pos[id]}`).join('+') || null;
      s.set(r, 3, f ? { f, n: str(w.diff) } : N(w.diff), { ...box, num: numFmt(w.diff) });
      n(4, w.coef); n(5, w.loss === '' ? null : w.loss);
      s.set(r, 6, { f: `ROUND(D${r}*E${r}+F${r},2)`, n: str(w.qty) }, { ...box, num: numFmt(w.qty) });
      s.set(r, 7, N(w.tariff), { ...box, num: '#,##0.00' + '0'.repeat(Math.max(0, (String(w.tariff).split('.')[1] || '').length - 2)) });
      s.set(r, 8, { f: `ROUND(G${r}*H${r},2)`, n: str(w.sum) }, cash);
      s.heights[r] = 30;
    });
    const e = first + m.items.length;
    s.put(e, 0, 7, T(d.totalCalc), { b: 1, h: 'right', box: 1 }); s.set(e, 8, { f: `SUM(I${first}:I${e - 1})`, n: str(m.calc.total) }, cashB);
    let r = e + 1;
    m.calcDoc.notes.forEach((t) => { s.put(r, 0, 8, T(t), {}); r++; });
    r += 2;
    s.put(r, 0, 3, T('_____________________  ПОДПИСЬ АРЕНДОДАТЕЛЯ'), {}); s.put(r, 4, 8, T('_____________________  ПОДПИСЬ АРЕНДАТОРА'), {});
  }
  let actFirst;
  if (all || which === 'act') {
    const s = (S.act = new Sheet('Акт', [6, 58, 12, 13, 11, 15]));
    let r = 1;
    d.landlordAct.forEach((t, k) => { if (!k && m.corner) { s.put(r, 0, 3, T(t), {}); s.put(r, 4, 5, T(m.corner), { h: 'right' }); } else s.put(r, 0, 5, T(t), {}); s.heights[r] = 15 * lines(t, 95); r++; });
    r++; s.put(r, 0, 5, T(m.act.title), { b: 1, size: 14, h: 'center' }); s.heights[r] = 22; r += 2;
    d.tenantAct.forEach((t) => { s.put(r, 0, 5, T(t), {}); s.heights[r] = 15 * lines(t, 95); r++; });
    r++;
    ['№', 'Наименование работы (услуги)', 'Ед. измер.', 'Количество', 'Цена', d.sumHead].forEach((t, c) => s.set(r, c, T(t), head)); s.heights[r] = 30; r++;
    actFirst = r;
    m.items.forEach((i, k) => {
      const w = i.row, q = `'Акт-расчёт'!`;
      s.set(r, 0, { n: String(i.no) }, box); s.set(r, 1, T(i.actName), left); s.set(r, 2, T(i.unit), box);
      s.set(r, 3, all ? { f: `${q}G${first + k}`, n: str(w.qty) } : N(w.qty), { ...box, num: numFmt(w.qty) });
      s.set(r, 4, all ? { f: `${q}H${first + k}`, n: str(w.tariff) } : N(w.tariff), { ...box, num: '#,##0.00' });
      s.set(r, 5, { f: `ROUND(D${r}*E${r},2)`, n: str(w.sum) }, cash);
      s.heights[r] = 16 * Math.max(2, lines(i.actName, 52)); r++;
    });
    s.put(r, 0, 4, T(d.totalAct), { b: 1, h: 'right', box: 1 }); s.set(r, 5, { f: `SUM(F${actFirst}:F${r - 1})`, n: str(m.calc.total) }, cashB);
    r += 3; s.put(r, 0, 2, T('Исполнитель _________________'), {}); s.put(r, 3, 5, T('Заказчик _________________'), {});
    if (d.signAct) s.put(r + 1, 0, 2, T(d.signAct), {});
  }
  if (all || which === 'bill') {
    const s = (S.bill = new Sheet('Счёт', [13, 26, 24, 10, 10, 12, 15])), b = d.bank;
    let r = 1;
    if (m.corner) { s.put(r, 4, 6, T(m.corner), { h: 'right' }); r += 2; }
    const g = { box: 1 }, sm = { box: 1, size: 9 }, tx = { box: 1, num: '@' };
    s.put(r, 0, 3, T(b.name), { ...g, v: 'top' }, r + 1); s.set(r, 4, T('БИК'), g); s.put(r, 5, 6, T(b.bik), tx);
    s.put(r + 1, 4, 4, T('Сч. №'), { ...g, v: 'top' }, r + 2); s.put(r + 1, 5, 6, T(b.corr), { ...tx, v: 'top' }, r + 2);
    s.put(r + 2, 0, 3, T('Банк получателя'), sm); r += 3;
    s.set(r, 0, T('ИНН'), g); s.set(r, 1, T(b.inn), tx); s.set(r, 2, T('КПП'), g); s.set(r, 3, T(b.kpp || ''), tx);
    s.put(r, 4, 4, T('Сч. №'), { ...g, v: 'top' }, r + 2);
    s.put(r, 5, 6, T((b.accLabel ? b.accLabel + '\n' : '') + b.acc), { ...tx, v: 'top' }, r + 2);
    s.put(r + 1, 0, 3, T(b.recipient), g); s.put(r + 2, 0, 3, T('Получатель'), sm); r += 4;
    s.put(r, 0, 6, T(m.bill.title), { b: 1, size: 14 }); s.heights[r] = 24; r += 2;
    for (const [lab, arr] of [['Поставщик:', d.supplier], ['Покупатель:', d.buyer]]) {
      const t = arr.join('\n'); s.set(r, 0, T(lab), { v: 'top' }); s.put(r, 1, 6, T(t), { b: 1, v: 'top' }); s.heights[r] = 15.5 * lines(t, 78); r += 2;
    }
    const h = r; s.set(h, 0, T('№'), head); s.put(h, 1, 2, T(d.billItemsHead), head); ['Кол-во', 'Ед. изм', 'Цена', 'Сумма'].forEach((t, c) => s.set(h, c + 3, T(t), head)); s.heights[h] = 22; r++;
    const f0 = r;
    m.items.forEach((i, k) => {
      const w = i.row;
      s.set(r, 0, { n: String(i.no) }, box); s.put(r, 1, 2, T(i.billName), left);
      s.set(r, 3, all ? { f: `Акт!D${actFirst + k}`, n: str(w.qty) } : N(w.qty), { ...box, num: numFmt(w.qty) }); s.set(r, 4, T(i.unit), box);
      s.set(r, 5, all ? { f: `Акт!E${actFirst + k}`, n: str(w.tariff) } : N(w.tariff), { ...box, num: '#,##0.00' });
      s.set(r, 6, { f: `ROUND(D${r}*F${r},2)`, n: str(w.sum) }, cash);
      s.heights[r] = 16 * Math.max(2, lines(i.billName, 46)); r++;
    });
    const lab = { b: 1, h: 'right' };
    s.put(r, 0, 5, T('Итого:'), lab); s.set(r, 6, { f: `SUM(G${f0}:G${r - 1})`, n: str(m.calc.total) }, cashB); r++;
    s.put(r, 0, 5, T('В том числе НДС:'), lab); s.set(r, 6, { n: '0' }, cashB); r++;
    s.put(r, 0, 5, T('Всего к оплате:'), lab); s.set(r, 6, { f: `G${r - 2}`, n: str(m.calc.total) }, cashB); r += 2;
    s.put(r, 0, 6, T(m.bill.words), {}); s.heights[r] = 15.5 * lines(m.bill.words, 95); r += 3;
    if (d.signBillUnder) { s.set(r, 0, T('Руководитель'), { b: 1, wrap: false }); s.put(r, 2, 4, T('_________________________'), {}); s.put(r + 1, 2, 4, T(d.signBill), { b: 1 }); }
    else s.put(r, 0, 6, T(`Руководитель _________________ / ${d.signBill} /`), {});
  }
  for (const k of all ? ['calc', 'act', 'bill'] : [which]) sheets.push(S[k]);
  return makeBook(sheets);
}

// Сводная таблица за год: строки услуги, столбцы месяцы. cols: [{title, calc}]
export async function yearXlsx(title, objName, cols) {
  const s = new Sheet(title, [34, ...cols.map(() => 13), 15], true);
  const n = cols.length;
  s.put(1, 0, n + 1, T(`${objName}, ${title}`), { b: 1, size: 14, h: 'center' });
  s.set(3, 0, T('Услуга'), head); cols.forEach((c, i) => s.set(3, i + 1, T(c.title), head)); s.set(3, n + 1, T('За год'), head);
  const ids = []; const names = {};
  cols.forEach((c) => c.calc.rows.forEach((r) => { if (!names[r.id]) { names[r.id] = r.line.title; ids.push(r.id); } }));
  let r = 4;
  ids.forEach((id) => {
    s.set(r, 0, T(names[id]), left);
    cols.forEach((c, i) => s.set(r, i + 1, N(c.calc.byId[id]?.sum), cash));
    s.set(r, n + 1, { f: `SUM(B${r}:${col(n)}${r})` }, cashB); s.heights[r] = 20; r++;
  });
  s.set(r, 0, T('Итого'), { ...left, b: 1 });
  for (let i = 1; i <= n + 1; i++) s.set(r, i, { f: `SUM(${col(i)}4:${col(i)}${r - 1})` }, cashB);
  return makeBook([s]);
}
