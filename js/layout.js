// Раскладка документов на страницах А4 в пунктах. Используется и для экрана, и для PDF, и для печати.
import { FONT } from './fontdata.js';

export function textWidth(t, size, bold) {
  const f = bold ? FONT.bold : FONT.regular;
  let w = 0;
  for (const ch of t) w += f.w[f.map[ch] ?? f.map['?']];
  return (w * size) / 1000;
}

// Короткие слова не отрываются от того, к чему относятся: «кв. 99», «ИНН 30…».
const glue = (t) => t.replace(/(^|[ (])(ИНН|КПП|ОГРН|ОГРНИП|БИК|ул\.|кв\.|дом|г\.|№|от|за|по) (?=\S)/g, '$1$2\u00a0');

function wrap(text, max, size, bold) {
  const out = [];
  for (const para of glue(String(text)).split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (textWidth(t, size, bold) <= max) { line = t; continue; }
      if (line) out.push(line);
      while (textWidth(word, size, bold) > max && word.length > 1) {
        let k = word.length;
        while (k > 1 && textWidth(word.slice(0, k), size, bold) > max) k--;
        out.push(word.slice(0, k)); word = word.slice(k);
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}

const HEAD = '#DCE4F0';
const LH = 1.18;

class Page {
  constructor(w, h, name) { this.w = w; this.h = h; this.name = name; this.items = []; this.y = 48; this.m = 44; }
  get iw() { return this.w - this.m * 2; }
  line(x1, y1, x2, y2, w = 0.8) { this.items.push({ t: 'line', x1, y1, x2, y2, w }); }
  // Текст в полосе [x, x+w], y это верх строки. Возвращает высоту.
  text(str, { x = this.m, y = this.y, w = this.iw, size = 11, bold = false, align = 'left' } = {}) {
    const lines = wrap(str, w, size, bold);
    lines.forEach((s, i) => {
      const tw = textWidth(s, size, bold);
      const tx = align === 'center' ? x + (w - tw) / 2 : align === 'right' ? x + w - tw : x;
      if (s) this.items.push({ t: 'text', x: tx, y: y + size * 0.86 + i * size * LH, s: size, b: bold, str: s });
    });
    return lines.length * size * LH;
  }
  para(str, o = {}) { this.y += this.text(str, o) + (o.gap || 0); }
  table(cols, head, rows, { size = 11, pad = 4, minRow = 24, headMin = 26 } = {}) {
    const k = this.iw / cols.reduce((a, c) => a + c.w, 0);
    const ws = cols.map((c) => c.w * k);
    const draw = (cells, bold, min, fill) => {
      const hs = cells.map((t, i) => wrap(t, ws[i] - pad * 2, size, bold).length * size * LH);
      const h = Math.max(min, Math.max(...hs) + pad * 1.6);
      if (fill) this.items.push({ t: 'rect', x: this.m, y: this.y, w: this.iw, h, fill });
      let x = this.m;
      cells.forEach((t, i) => {
        this.text(t, { x: x + pad, y: this.y + (h - hs[i]) / 2, w: ws[i] - pad * 2, size, bold, align: fill ? 'center' : cols[i].a || 'center' });
        this.line(x, this.y, x, this.y + h);
        x += ws[i];
      });
      this.line(x, this.y, x, this.y + h);
      this.line(this.m, this.y + h, this.m + this.iw, this.y + h);
      this.y += h;
    };
    this.line(this.m, this.y, this.m + this.iw, this.y);
    draw(head, true, headMin, HEAD);
    rows.forEach((r) => draw(r, false, minRow, null));
    return ws;
  }
  totals(ws, lines, size = 11) {
    const last = ws[ws.length - 1], h = 19, x = this.m + this.iw - last;
    for (const [label, val] of lines) {
      this.text(label, { x: this.m, w: this.iw - last - 6, y: this.y + 3, size, bold: true, align: 'right' });
      this.text(val, { x: x + 4, w: last - 8, y: this.y + 3, size, bold: true, align: 'right' });
      this.line(x, this.y, x, this.y + h); this.line(x + last, this.y, x + last, this.y + h); this.line(x, this.y + h, x + last, this.y + h);
      this.y += h;
    }
  }
}

function calcPage(m) {
  const p = new Page(841.89, 595.28, 'calc');
  if (m.corner) p.text(m.corner, { align: 'right', size: 13 });
  p.para(m.calcDoc.title, { size: 15, bold: true, align: 'center', gap: 4 });
  p.para(m.calcDoc.sub, { size: 12, bold: true, align: 'center', gap: 18 });
  const cols = [{ w: 40, a: 'left' }, { w: 12 }, { w: 12 }, { w: 11 }, { w: 9 }, { w: 9.5 }, { w: 13 }, { w: 10 }, { w: 14, a: 'right' }];
  const ws = p.table(cols, ['ЗАТРАТЫ', 'Нач. показ.', 'Конечн. показ.', 'Разница', 'Коэф. тр.', 'Потери', m.d.qtyHead, 'Тариф', 'Сумма'],
    m.items.map((i) => [i.calcName, i.start, i.end, i.diff, i.coef, i.loss, i.qty, i.tariff, i.sum]), { minRow: 28, headMin: 34 });
  p.totals(ws, [[m.d.totalCalc, m.total]], 12);
  if (m.calcDoc.notes.length) { p.y += 10; m.calcDoc.notes.forEach((t) => p.para(t, { size: 10.5, gap: 2 })); }
  p.y += 46;
  p.text('_____________________ ПОДПИСЬ АРЕНДОДАТЕЛЯ', { size: 11 });
  p.text('_____________________ ПОДПИСЬ АРЕНДАТОРА', { size: 11, x: p.m + p.iw * 0.58, w: p.iw * 0.42 });
  return p;
}

function actPage(m) {
  const p = new Page(595.28, 841.89, 'act');
  const d = m.d;
  if (m.corner) p.text(m.corner, { align: 'right', size: 12 });
  d.landlordAct.forEach((t) => p.para(t, { w: p.iw - (m.corner ? 100 : 0), gap: 3 }));
  p.y += 18;
  p.para(m.act.title, { size: 15, bold: true, align: 'center', gap: 16 });
  d.tenantAct.forEach((t) => p.para(t, { gap: 3 }));
  p.y += 10;
  const cols = [{ w: 6 }, { w: 51, a: 'left' }, { w: 13 }, { w: 16 }, { w: 11 }, { w: 15, a: 'right' }];
  const ws = p.table(cols, ['№', 'Наименование работы (услуги)', 'Ед. измер.', 'Количество', 'Цена', d.sumHead],
    m.items.map((i) => [String(i.no), i.actName, i.unit, i.qty, i.tariff, i.sum]), { minRow: 32 });
  p.totals(ws, [[d.totalAct, m.total]]);
  p.y += 48;
  p.text('Исполнитель _________________');
  p.text('Заказчик _________________', { x: p.m + p.iw * 0.6, w: p.iw * 0.4 });
  if (d.signAct) { p.y += 18; p.text(d.signAct); }
  return p;
}

function billPage(m) {
  const p = new Page(595.28, 841.89, 'bill');
  const d = m.d, b = d.bank;
  if (m.corner) p.para(m.corner, { align: 'right', size: 12, gap: 8 });
  const x0 = p.m, x3 = p.m + p.iw, x1 = x0 + p.iw * 0.655, x2 = x1 + p.iw * 0.095, xk = x0 + p.iw * 0.33;
  const y = p.y, yb = y + 46, yi = yb + 18, ye = yi + 42;
  const cell = (t, x, yy, w, size = 11) => p.text(t, { x: x + 3, y: yy + 2.5, w: w - 6, size });
  cell(b.name, x0, y, x1 - x0); cell('Банк получателя', x0, yb - 14, x1 - x0, 9);
  cell('БИК', x1, y, x2 - x1); cell(b.bik, x2, y, x3 - x2); cell('Сч. №', x1, y + 18, x2 - x1); cell(b.corr, x2, y + 18, x3 - x2);
  cell('ИНН  ' + b.inn, x0, yb, xk - x0); cell('КПП  ' + (b.kpp || ''), xk, yb, x1 - xk); cell('Сч. №', x1, yb, x2 - x1);
  if (b.accLabel) { cell(b.accLabel, x2, yb, x3 - x2); cell(b.acc, x2, yb + 15, x3 - x2); } else cell(b.acc, x2, yb, x3 - x2);
  cell(b.recipient, x0, yi, x1 - x0); cell('Получатель', x0, ye - 14, x1 - x0, 9);
  for (const [a, bb, c, e] of [[x0, y, x3, y], [x0, yb, x3, yb], [x0, ye, x3, ye], [x0, yi, x1, yi], [x1, y + 18, x3, y + 18],
    [x0, y, x0, ye], [x1, y, x1, ye], [x2, y, x2, ye], [x3, y, x3, ye], [xk, yb, xk, yi]]) p.line(a, bb, c, e);
  p.y = ye + 24;
  p.para(m.bill.title, { size: 16, bold: true, gap: 7 });
  p.line(x0, p.y, x3, p.y, 1.4); p.y += 14;
  const side = (label, lines) => {
    const top = p.y; p.text(label);
    lines.forEach((t) => p.para(t, { x: x0 + 76, w: p.iw - 76, bold: true, gap: 1 }));
    p.y = Math.max(p.y, top + 16) + 12;
  };
  side('Поставщик:', d.supplier); side('Покупатель:', d.buyer);
  const cols = [{ w: 6 }, { w: 56, a: 'left' }, { w: 11 }, { w: 10 }, { w: 11 }, { w: 14.5, a: 'right' }];
  const ws = p.table(cols, ['№', d.billItemsHead, 'Кол-во', 'Ед. изм', 'Цена', 'Сумма'],
    m.items.map((i) => [String(i.no), i.billName, i.qty, i.unit, i.tariff, i.sum]), { minRow: 32 });
  p.totals(ws, [['Итого:', m.total], ['В том числе НДС:', '0,00'], ['Всего к оплате:', m.total]]);
  p.y += 16;
  p.para(m.bill.words, { gap: 8 });
  p.line(x0, p.y, x3, p.y, 1.4); p.y += 26;
  if (d.signBillUnder) {
    p.text('Руководитель', { bold: true }); p.text('_________________________', { x: x0 + 90 }); p.y += 17; p.text(d.signBill, { x: x0 + 90, bold: true, size: 10 });
  } else p.text(`Руководитель _________________ / ${d.signBill} /`);
  p.y += 14;
  return p;
}

export function layoutDocs(m, which = 'all') {
  const make = { bill: billPage, act: actPage, calc: calcPage };
  const list = which === 'all' ? ['bill', 'act', 'calc'] : [which];
  return list.map((k) => {
    const p = make[k](m);
    // Если услуг стало очень много, страница сжимается целиком, ничего не теряется за краем.
    const over = p.y / (p.h - 34);
    if (over > 1) {
      const f = 1 / over, dx = (p.w - p.w * f) / 2;
      for (const i of p.items) {
        for (const q of ['x', 'x1', 'x2']) if (q in i) i[q] = i[q] * f + dx;
        for (const q of ['y', 'y1', 'y2', 's', 'h']) if (q in i) i[q] *= f;
        if (i.t !== 'text') i.w *= f;
      }
    }
    return p;
  });
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n2 = (v) => +v.toFixed(2);
export function pageSvg(p, label) {
  const body = p.items.map((i) => {
    if (i.t === 'rect') return `<rect x="${n2(i.x)}" y="${n2(i.y)}" width="${n2(i.w)}" height="${n2(i.h)}" fill="${i.fill}"/>`;
    if (i.t === 'line') return `<line x1="${n2(i.x1)}" y1="${n2(i.y1)}" x2="${n2(i.x2)}" y2="${n2(i.y2)}" stroke="#000" stroke-width="${i.w}" stroke-linecap="square"/>`;
    return `<text x="${n2(i.x)}" y="${n2(i.y)}" font-size="${n2(i.s)}"${i.b ? ' font-weight="700"' : ''} xml:space="preserve">${esc(i.str)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="paper-svg" viewBox="0 0 ${p.w} ${p.h}" role="img" aria-label="${esc(label || '')}">${body}</svg>`;
}
