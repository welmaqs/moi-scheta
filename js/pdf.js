// Свой PDF: страницы из layout.js, шрифт вложен внутрь, текст можно выделять и искать.
import { FONT } from './fontdata.js';
import { bytes, concat, deflate } from './zip.js';

const hex = (n, k = 4) => n.toString(16).toUpperCase().padStart(k, '0');
const n2 = (v) => String(+v.toFixed(2));
const uhex = (s) => { let o = 'FEFF'; for (let i = 0; i < s.length; i++) o += hex(s.charCodeAt(i)); return `<${o}>`; };

export async function makePdf(pages, title, loadFont) {
  const objs = [];
  const put = (head, stream) => { objs.push({ head, stream }); return objs.length; };
  const reserve = () => put('', null);
  const packed = async (b, extra = '') => {
    const z = await deflate(b, 'deflate');
    return put(`<< /Length ${(z || b).length}${z ? ' /Filter /FlateDecode' : ''}${extra} >>`, z || b);
  };
  const catalog = reserve(), tree = reserve(), info = put(`<< /Title ${uhex(title)} >>`, null);

  const fontRef = {};
  for (const key of ['regular', 'bold']) {
    const raw = await loadFont(key), m = FONT[key];
    const file = await packed(raw, ` /Length1 ${raw.length}`);
    const name = key === 'bold' ? 'DOCRMN+DocRoman-Bold' : 'DOCRMN+DocRoman-Regular';
    const desc = put(`<< /Type /FontDescriptor /FontName /${name} /Flags 4 /FontBBox [-200 -250 1100 950] /ItalicAngle 0 /Ascent 900 /Descent -250 /CapHeight 662 /StemV ${key === 'bold' ? 140 : 84} /FontFile2 ${file} 0 R >>`, null);
    const cid = put(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R /CIDToGIDMap /Identity /W [0 [${m.w.join(' ')}]] >>`, null);
    const pairs = Object.entries(m.map).filter(([ch]) => ch !== '\u00a0').map(([ch, g]) => `<${hex(g)}> <${hex(ch.charCodeAt(0))}>`);
    let cm = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
    for (let i = 0; i < pairs.length; i += 100) { const s = pairs.slice(i, i + 100); cm += `${s.length} beginbfchar\n${s.join('\n')}\nendbfchar\n`; }
    cm += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
    const tu = await packed(bytes(cm));
    fontRef[key] = put(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${tu} 0 R >>`, null);
  }

  const kids = [];
  for (const p of pages) {
    let c = '';
    for (const i of p.items) {
      if (i.t === 'rect') {
        const [r, g, b] = [1, 3, 5].map((k) => n2(parseInt(i.fill.slice(k, k + 2), 16) / 255));
        c += `${r} ${g} ${b} rg ${n2(i.x)} ${n2(p.h - i.y - i.h)} ${n2(i.w)} ${n2(i.h)} re f 0 g\n`;
      } else if (i.t === 'line') c += `${n2(i.w)} w 2 J ${n2(i.x1)} ${n2(p.h - i.y1)} m ${n2(i.x2)} ${n2(p.h - i.y2)} l S\n`;
      else {
        const m = FONT[i.b ? 'bold' : 'regular'].map;
        let h = ''; for (const ch of i.str) h += hex(m[ch] ?? m['?']);
        c += `BT /${i.b ? 'F2' : 'F1'} ${n2(i.s)} Tf ${n2(i.x)} ${n2(p.h - i.y)} Td <${h}> Tj ET\n`;
      }
    }
    const cont = await packed(bytes(c));
    kids.push(put(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${n2(p.w)} ${n2(p.h)}] /Resources << /Font << /F1 ${fontRef.regular} 0 R /F2 ${fontRef.bold} 0 R >> >> /Contents ${cont} 0 R >>`, null));
  }
  objs[catalog - 1].head = `<< /Type /Catalog /Pages ${tree} 0 R /Lang (ru-RU) /ViewerPreferences << /DisplayDocTitle true >> >>`;
  objs[tree - 1].head = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] >>`;

  const out = [bytes('%PDF-1.7\n'), new Uint8Array([37, 0xe2, 0xe3, 0xcf, 0xd3, 10])];
  let pos = out[0].length + out[1].length;
  const off = [];
  const push = (b) => { out.push(b); pos += b.length; };
  objs.forEach((o, i) => {
    off.push(pos);
    push(bytes(`${i + 1} 0 obj\n${o.head}\n`));
    if (o.stream) { push(bytes('stream\n')); push(o.stream); push(bytes('\nendstream\n')); }
    push(bytes('endobj\n'));
  });
  const x = pos;
  push(bytes(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF\n`));
  return concat(out);
}
