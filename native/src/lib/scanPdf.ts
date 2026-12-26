// 4.8: OENOD Scan in the app. Turns the phone scanner's pages into the same files the web scanner sends to
// POST /api/scn1/scans: a PDF (one JPEG per page, under 4.6 MB), a small list picture and the page Ava reads.
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

const MAX_PDF = 4.6 * 1048576;

export const b64ToBytes = (b64: string) => {
  const s = globalThis.atob(b64); const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};
export const bytesToB64 = (b: Uint8Array) => {
  let s = ''; const step = 0x8000;
  for (let i = 0; i < b.length; i += step) s += String.fromCharCode.apply(null, Array.from(b.subarray(i, i + step)));
  return globalThis.btoa(s);
};

/** One page as a JPEG no longer than `side` on its long edge. */
export async function jpeg(uri: string, side: number, q: number) {
  const src = await manipulateAsync(uri, [], {});
  const big = Math.max(src.width, src.height);
  const act = big > side ? [{ resize: src.width >= src.height ? { width: side } : { height: side } }] : [];
  const r = await manipulateAsync(uri, act, { compress: q, format: SaveFormat.JPEG, base64: true });
  return { w: r.width, h: r.height, b64: r.base64 || '' };
}

/** Same layout as the web scanner's makePdf: each page 612 pt wide, picture fills the page. */
export function makePdf(pages: { w: number; h: number; bytes: Uint8Array }[], title: string) {
  const parts: Uint8Array[] = []; const offs: number[] = []; let len = 0;
  const enc = (s: string) => { const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i) & 0xff; return o; };
  const push = (x: string | Uint8Array) => { const b = typeof x === 'string' ? enc(x) : x; parts.push(b); len += b.length; };
  const n = pages.length, info = 3 + n * 3;
  const pdfStr = (s: string) => '(' + String(s).replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1').slice(0, 120) + ')';
  push('%PDF-1.4\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const obj = (id: number, body: () => void) => { offs[id] = len; push(id + ' 0 obj\n'); body(); push('\nendobj\n'); };
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push('<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>'));
  pages.forEach((p, i) => {
    const id = 3 + i * 3, pw = 612, ph = Math.round(612 * p.h / p.w * 100) / 100;
    obj(id, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im${i} ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`));
    const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im${i} Do Q`;
    obj(id + 1, () => { push(`<< /Length ${cs.length} >>\nstream\n`); push(cs); push('\nendstream'); });
    obj(id + 2, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); push(p.bytes); push('\nendstream'); });
  });
  const d = new Date(), pad = (v: number) => String(v).padStart(2, '0');
  obj(info, () => push(`<< /Title ${pdfStr(title || 'Scan')} /Producer (OENOD Scan) /Creator (OENOD) /CreationDate (D:${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z) >>`));
  const xref = len; let x = 'xref\n0 ' + (info + 1) + '\n0000000000 65535 f \n';
  for (let i = 1; i <= info; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; parts.forEach((b) => { out.set(b, o); o += b.length; });
  return out;
}

/** Builds everything the server wants. Shrinks the pages until the PDF fits, like the web scanner. */
export async function buildScan(uris: string[], title: string, onStep?: (s: string) => void) {
  let side = 3840, q = 0.92 /* 5.2: 4K pages */, pdf: Uint8Array | null = null;
  for (let tries = 0; tries < 5; tries++) {
    const pages = [];
    for (const u of uris) { const j = await jpeg(u, side, q); pages.push({ w: j.w, h: j.h, bytes: b64ToBytes(j.b64) }); }
    pdf = makePdf(pages, title);
    if (pdf.length <= MAX_PDF) break;
    side = Math.round(side * 0.8); q = Math.max(0.6, q - 0.07);
    onStep?.('Making the file smaller…');
  }
  if (!pdf || pdf.length > MAX_PDF) throw new Error('This scan is too big to save. Split it into two scans.');
  const thumb = await jpeg(uris[0], 480, 0.78);
  const page1 = await jpeg(uris[0], 1600, 0.82);
  return { pdf, thumb: 'data:image/jpeg;base64,' + thumb.b64, page1: 'data:image/jpeg;base64,' + page1.b64, pdfUrl: 'data:application/pdf;base64,' + bytesToB64(pdf) };
}
