import { inflateSync, strFromU8, unzipSync, unzlibSync } from 'fflate';
import { decodeEntities } from './jobicy.ts';

// Reads the text out of a CV on the device. Nothing is uploaded.
// Supports .docx, text-based PDFs (including the Identity-H fonts Word and
// Google Docs export) and plain text. Scanned PDFs are images and have no text.

export type CvFormat = 'pdf' | 'docx' | 'txt';

export class CvReadError extends Error {}

/** Work out the format from the file's first bytes, falling back to its name. */
export function sniffFormat(bytes: Uint8Array, fileName = ''): CvFormat | null {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'pdf'; // %PDF
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return /\.docx$/i.test(fileName) || !/\.\w+$/.test(fileName) ? 'docx' : 'docx';
  if (/\.txt$/i.test(fileName)) return 'txt';
  return null;
}

export function extractCvText(bytes: Uint8Array, fileName = ''): string {
  const format = sniffFormat(bytes, fileName);
  if (!format) {
    if (/\.doc$/i.test(fileName)) throw new CvReadError('Old Word (.doc) files are not supported. Save it as .docx or PDF and try again.');
    throw new CvReadError('Choose a PDF or Word (.docx) file.');
  }
  const text = format === 'pdf' ? pdfToText(bytes) : format === 'docx' ? docxToText(bytes) : strFromU8(bytes);
  return tidy(text);
}

function tidy(s: string): string {
  return s
    .replace(/\u0000/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------- DOCX ----------

export function docxToText(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: f => f.name === 'word/document.xml' });
  } catch {
    throw new CvReadError('This Word file looks damaged. Try saving it again or use a PDF.');
  }
  const xml = files['word/document.xml'];
  if (!xml) throw new CvReadError("This isn't a Word document. Choose a PDF or .docx file.");
  return decodeEntities(
    strFromU8(xml)
      .replace(/<w:tab\/>/g, ' ')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, ''),
  );
}

// ---------- PDF ----------

interface PdfObject {
  dict: string;
  raw?: Uint8Array;
}

function latin1(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x2000) {
    out += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x2000)));
  }
  return out;
}

function inflate(data: Uint8Array): Uint8Array | null {
  try {
    return unzlibSync(data);
  } catch {
    try {
      return inflateSync(data);
    } catch {
      return null;
    }
  }
}

function readObjects(bytes: Uint8Array, s: string): Map<number, PdfObject> {
  const objs = new Map<number, PdfObject>();
  const re = /(\d+)\s+\d+\s+obj\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const num = Number(m[1]);
    const start = m.index + m[0].length;
    const end = s.indexOf('endobj', start);
    if (end < 0) break;
    const body = s.slice(start, end);
    const si = body.search(/\bstream\r?\n/);
    if (si >= 0) {
      const dataStart = start + si + (body[si + 6] === '\r' ? 8 : 7);
      let dataEnd = s.lastIndexOf('endstream', end);
      if (dataEnd < dataStart) dataEnd = end;
      objs.set(num, { dict: body.slice(0, si), raw: bytes.subarray(dataStart, dataEnd) });
    } else {
      objs.set(num, { dict: body });
    }
    re.lastIndex = end;
  }
  // Objects packed inside object streams (PDF 1.5+).
  for (const o of Array.from(objs.values())) {
    if (!/\/Type\s*\/ObjStm/.test(o.dict)) continue;
    const data = streamData(o);
    if (!data) continue;
    const text = latin1(data);
    const n = Number(/\/N\s+(\d+)/.exec(o.dict)?.[1] ?? 0);
    const first = Number(/\/First\s+(\d+)/.exec(o.dict)?.[1] ?? 0);
    const header = text.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < n; i++) {
      const num = header[i * 2];
      const off = first + header[i * 2 + 1];
      const next = i + 1 < n ? first + header[i * 2 + 3] : text.length;
      if (!objs.has(num)) objs.set(num, { dict: text.slice(off, next) });
    }
  }
  return objs;
}

function streamData(o: PdfObject): Uint8Array | null {
  if (!o.raw) return null;
  // Trim the end-of-line before "endstream".
  let raw = o.raw;
  if (raw[raw.length - 1] === 0x0a) raw = raw.subarray(0, raw.length - 1);
  if (raw[raw.length - 1] === 0x0d) raw = raw.subarray(0, raw.length - 1);
  if (/\/FlateDecode/.test(o.dict)) return inflate(raw);
  if (/\/Filter/.test(o.dict)) return null; // images and other encodings carry no text
  return raw;
}

const ref = (dict: string, key: string) => {
  const m = new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(dict);
  return m ? Number(m[1]) : null;
};

/** Read the text inside a dictionary's `<< ... >>` that follows `/key`, resolving an indirect reference. */
function subDict(objs: Map<number, PdfObject>, dict: string, key: string): string | null {
  const i = dict.search(new RegExp(`/${key}\\s*(<<|\\d+\\s+\\d+\\s+R)`));
  if (i < 0) return null;
  const rest = dict.slice(i + key.length + 1).trimStart();
  if (!rest.startsWith('<<')) {
    const n = Number(/^(\d+)/.exec(rest)?.[1]);
    return objs.get(n)?.dict ?? null;
  }
  let depth = 0;
  for (let j = 0; j < rest.length - 1; j++) {
    if (rest[j] === '<' && rest[j + 1] === '<') { depth++; j++; }
    else if (rest[j] === '>' && rest[j + 1] === '>') { depth--; j++; if (depth === 0) return rest.slice(2, j - 1); }
  }
  return null;
}

interface CMap {
  bytes: number;
  map: Map<number, string>;
}

function utf16beHex(hex: string): string {
  let out = '';
  for (let i = 0; i + 3 < hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
  return out;
}

export function parseCMap(text: string): CMap {
  const map = new Map<number, string>();
  const space = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(text);
  const bytes = space ? Math.max(1, space[1].length / 2) : 2;
  for (const block of text.match(/beginbfchar([\s\S]*?)endbfchar/g) ?? []) {
    for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      map.set(parseInt(m[1], 16), utf16beHex(m[2]));
    }
  }
  for (const block of text.match(/beginbfrange([\s\S]*?)endbfrange/g) ?? []) {
    for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const lo = parseInt(m[1], 16);
      const hi = parseInt(m[2], 16);
      if (hi - lo > 65535) continue;
      if (m[3][0] === '[') {
        const items = Array.from(m[3].matchAll(/<([0-9a-fA-F]*)>/g)).map(x => utf16beHex(x[1]));
        items.forEach((v, k) => map.set(lo + k, v));
      } else {
        const hex = m[3].slice(1, -1);
        const base = utf16beHex(hex);
        for (let c = lo; c <= hi; c++) {
          map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + (c - lo)));
        }
      }
    }
  }
  return { bytes, map };
}

interface PdfFont {
  cmap: CMap | null;
  /** Glyph advance widths in 1/1000 em, keyed by character code. */
  widths: Map<number, number>;
  defaultWidth: number;
  /** Bytes per character code: 2 for Identity-H composite fonts, else 1. */
  codeBytes: number;
}

function resolveArray(objs: Map<number, PdfObject>, dict: string, key: string): string | null {
  const m = new RegExp(`/${key}\\s*(\\[|(\\d+)\\s+\\d+\\s+R)`).exec(dict);
  if (!m) return null;
  if (m[2]) return objs.get(Number(m[2]))?.dict.trim() ?? null;
  // Take the bracketed array, allowing nested arrays (the /W format).
  const start = m.index + m[0].length - 1;
  let depth = 0;
  for (let i = start; i < dict.length; i++) {
    if (dict[i] === '[') depth++;
    else if (dict[i] === ']' && --depth === 0) return dict.slice(start, i + 1);
  }
  return null;
}

function loadFont(objs: Map<number, PdfObject>, num: number): PdfFont {
  const dict = objs.get(num)?.dict ?? '';
  const tu = ref(dict, 'ToUnicode');
  const tuObj = tu != null ? objs.get(tu) : undefined;
  const tuData = tuObj ? streamData(tuObj) : null;
  const cmap = tuData ? parseCMap(latin1(tuData)) : null;
  const widths = new Map<number, number>();
  const composite = /\/Subtype\s*\/Type0/.test(dict);
  let defaultWidth = composite ? 1000 : 500;
  if (composite) {
    const desc = resolveArray(objs, dict, 'DescendantFonts');
    const dnum = desc ? Number(/(\d+)\s+\d+\s+R/.exec(desc)?.[1]) : NaN;
    const ddict = objs.get(dnum)?.dict ?? '';
    defaultWidth = Number(/\/DW\s+(\d+(\.\d+)?)/.exec(ddict)?.[1] ?? 1000);
    const w = resolveArray(objs, ddict, 'W');
    if (w) {
      // Forms: c [w1 w2 ...]  or  cFirst cLast w
      const toks = w.slice(1, -1).match(/\[[^\]]*\]|-?\d+(\.\d+)?/g) ?? [];
      for (let i = 0; i < toks.length; ) {
        const c = Number(toks[i]);
        const next = toks[i + 1];
        if (next?.startsWith('[')) {
          (next.match(/-?\d+(\.\d+)?/g) ?? []).forEach((v, k) => widths.set(c + k, Number(v)));
          i += 2;
        } else if (next != null && toks[i + 2] != null) {
          for (let k = c; k <= Number(next) && k - c < 65536; k++) widths.set(k, Number(toks[i + 2]));
          i += 3;
        } else break;
      }
    }
  } else {
    const first = Number(/\/FirstChar\s+(\d+)/.exec(dict)?.[1] ?? 0);
    const w = resolveArray(objs, dict, 'Widths');
    (w?.match(/-?\d+(\.\d+)?/g) ?? []).forEach((v, k) => widths.set(first + k, Number(v)));
  }
  return { cmap, widths, defaultWidth, codeBytes: composite ? 2 : 1 };
}

function fontsFor(objs: Map<number, PdfObject>, resources: string | null, cache: Map<number, PdfFont>): Map<string, PdfFont> {
  const fonts = new Map<string, PdfFont>();
  const fontDict = resources ? subDict(objs, resources, 'Font') : null;
  if (!fontDict) return fonts;
  for (const m of fontDict.matchAll(/\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g)) {
    const num = Number(m[2]);
    if (!cache.has(num)) cache.set(num, loadFont(objs, num));
    fonts.set(m[1], cache.get(num)!);
  }
  return fonts;
}

function codesOf(bytes: number[], n: number): number[] {
  const codes: number[] = [];
  for (let i = 0; i + n - 1 < bytes.length; i += n) {
    let code = 0;
    for (let k = 0; k < n; k++) code = (code << 8) | bytes[i + k];
    codes.push(code);
  }
  return codes;
}

function decodeString(bytes: number[], font: PdfFont | undefined): { text: string; width: number } {
  const n = font?.cmap?.bytes ?? font?.codeBytes ?? 1;
  const codes = codesOf(bytes, n);
  const width = font ? codes.reduce((sum, c) => sum + (font.widths.get(c) ?? font.defaultWidth), 0) : codes.length * 500;
  const text = font?.cmap
    ? codes.map(c => font.cmap!.map.get(c) ?? '').join('')
    : String.fromCharCode(...codes.map(b => WIN_ANSI[b] ?? b));
  return { text, width };
}

// The few WinAnsi codes that differ from Latin-1 and turn up in CVs.
const WIN_ANSI: Record<number, number> = {
  0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x85: 0x2026,
};

type Token = { t: 'str'; v: number[] } | { t: 'num'; v: number } | { t: 'name'; v: string } | { t: 'op'; v: string } | { t: 'arr'; v: Token[] };

function tokenize(s: string): Token[] {
  const out: Token[] = [];
  const stack: Token[][] = [out];
  let i = 0;
  const push = (tok: Token) => stack[stack.length - 1].push(tok);
  while (i < s.length) {
    const c = s[i];
    if (c === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (c <= ' ') { i++; continue; }
    if (c === '(') {
      const v: number[] = [];
      let depth = 1;
      i++;
      while (i < s.length && depth > 0) {
        const ch = s[i];
        if (ch === '\\') {
          const n = s[i + 1];
          const esc: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12, '(': 40, ')': 41, '\\': 92 };
          if (n in esc) { v.push(esc[n]); i += 2; }
          else if (n >= '0' && n <= '7') {
            let oct = '';
            i++;
            while (oct.length < 3 && s[i] >= '0' && s[i] <= '7') oct += s[i++];
            v.push(parseInt(oct, 8) & 0xff);
          } else if (n === '\r' || n === '\n') { i += n === '\r' && s[i + 2] === '\n' ? 3 : 2; }
          else { i++; }
          continue;
        }
        if (ch === '(') depth++;
        if (ch === ')' && --depth === 0) { i++; break; }
        v.push(ch.charCodeAt(0) & 0xff);
        i++;
      }
      push({ t: 'str', v });
      continue;
    }
    if (c === '<' && s[i + 1] !== '<') {
      const end = s.indexOf('>', i);
      let hex = s.slice(i + 1, end < 0 ? s.length : end).replace(/\s+/g, '');
      if (hex.length % 2) hex += '0';
      const v: number[] = [];
      for (let k = 0; k < hex.length; k += 2) v.push(parseInt(hex.slice(k, k + 2), 16));
      push({ t: 'str', v });
      i = end < 0 ? s.length : end + 1;
      continue;
    }
    if (c === '[') { const arr: Token[] = []; push({ t: 'arr', v: arr }); stack.push(arr); i++; continue; }
    if (c === ']') { if (stack.length > 1) stack.pop(); i++; continue; }
    if (c === '<' || c === '>') { i += 2; continue; } // inline dictionaries: ignore delimiters
    if (c === '{' || c === '}' || c === ')') { i++; continue; }
    let j = i + 1;
    while (j < s.length && s[j] > ' ' && !'()<>[]{}/%'.includes(s[j])) j++;
    const word = s.slice(i, j);
    if (c === '/') push({ t: 'name', v: word.slice(1) });
    else if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) push({ t: 'num', v: Number(word) });
    else push({ t: 'op', v: word });
    i = j;
  }
  return out;
}

function contentToText(content: string, fonts: Map<string, PdfFont>): string {
  let out = '';
  let font: PdfFont | undefined;
  let fontSize = 12;
  let operands: Token[] = [];
  // Text matrix [a b c d] and positions in text-matrix space (CTM ignored:
  // only relative gaps matter). A gap wider than 0.15 em is a word break.
  let a = 1, b = 0, c = 0, d = 1;
  let lineX = 0, lineY = 0; // start of the current line (Tlm)
  let curX = 0, curY = 0; // where the next glyph goes (Tm)
  let endX: number | null = null;
  let lastY: number | null = null;
  const em = () => Math.abs(fontSize) * (Math.hypot(a, b) || 1);
  const newline = () => { if (out && !out.endsWith('\n')) out += '\n'; endX = null; };
  const space = () => { if (out && !/\s$/.test(out)) out += ' '; };
  const moveTo = (x: number, y: number) => {
    curX = x;
    curY = y;
    if (lastY !== null && Math.abs(y - lastY) > 0.3 * Math.abs(fontSize) * (Math.hypot(c, d) || 1)) newline();
    else if (endX !== null && Math.abs(x - endX) > 0.15 * em()) space();
  };
  const draw = (bytes: number[]) => {
    const { text, width } = decodeString(bytes, font);
    if (lastY !== null && Math.abs(curY - lastY) > 0.3 * Math.abs(fontSize) * (Math.hypot(c, d) || 1)) newline();
    out += text;
    curX += (width / 1000) * fontSize * a;
    endX = curX;
    lastY = curY;
  };
  for (const tok of tokenize(content)) {
    if (tok.t !== 'op') { operands.push(tok); continue; }
    const op = tok.v;
    const nums = operands.filter(o => o.t === 'num').map(o => (o as { v: number }).v);
    switch (op) {
      case 'BT':
        a = 1; b = 0; c = 0; d = 1;
        lineX = lineY = 0;
        curX = curY = 0;
        break;
      case 'Tf': {
        const name = operands.find(o => o.t === 'name') as { v: string } | undefined;
        font = name ? fonts.get(name.v) : undefined;
        if (nums.length) fontSize = nums[nums.length - 1];
        break;
      }
      case 'Tm':
        if (nums.length >= 6) {
          [a, b, c, d] = nums;
          lineX = nums[4];
          lineY = nums[5];
          moveTo(lineX, lineY);
        }
        break;
      case 'Td': case 'TD':
        if (nums.length >= 2) {
          lineX += nums[0] * a + nums[1] * c;
          lineY += nums[0] * b + nums[1] * d;
          moveTo(lineX, lineY);
        }
        break;
      case 'T*':
        newline();
        break;
      case 'Tj': case "'": case '"': {
        if (op !== 'Tj') newline();
        const str = operands.filter(o => o.t === 'str').pop() as { v: number[] } | undefined;
        if (str) draw(str.v);
        break;
      }
      case 'TJ': {
        const arr = operands.find(o => o.t === 'arr') as { v: Token[] } | undefined;
        for (const item of arr?.v ?? []) {
          if (item.t === 'str') draw(item.v);
          else if (item.t === 'num') {
            if (item.v < -200) space();
            curX -= (item.v / 1000) * fontSize * a;
            endX = curX;
          }
        }
        break;
      }
    }
    operands = [];
  }
  return out;
}

function pageOrder(objs: Map<number, PdfObject>, s: string): number[] {
  const root = ref(/trailer[\s\S]*$/.exec(s)?.[0] ?? '', 'Root')
    ?? Array.from(objs.entries()).find(([, o]) => /\/Type\s*\/Catalog/.test(o.dict))?.[0];
  const pagesRoot = root != null ? ref(objs.get(root)?.dict ?? '', 'Pages') : null;
  const pages: number[] = [];
  const walk = (n: number, depth: number) => {
    const d = objs.get(n)?.dict;
    if (!d || depth > 20) return;
    if (/\/Type\s*\/Page\b/.test(d)) { pages.push(n); return; }
    const kids = /\/Kids\s*\[([^\]]*)\]/.exec(d)?.[1] ?? '';
    for (const k of kids.matchAll(/(\d+)\s+\d+\s+R/g)) walk(Number(k[1]), depth + 1);
  };
  if (pagesRoot != null) walk(pagesRoot, 0);
  if (pages.length) return pages;
  return Array.from(objs.entries()).filter(([, o]) => /\/Type\s*\/Page\b/.test(o.dict)).map(([n]) => n).sort((a, b) => a - b);
}

function inheritedResources(objs: Map<number, PdfObject>, pageNum: number): string | null {
  let n: number | null = pageNum;
  for (let depth = 0; n != null && depth < 20; depth++) {
    const d: string = objs.get(n)?.dict ?? '';
    const res = subDict(objs, d, 'Resources');
    if (res) return res;
    n = ref(d, 'Parent');
  }
  return null;
}

export function pdfToText(bytes: Uint8Array): string {
  const s = latin1(bytes);
  if (/\/Encrypt\s/.test(s)) throw new CvReadError('This PDF is password protected. Save an unprotected copy and try again.');
  const objs = readObjects(bytes, s);
  const fontCache = new Map<number, PdfFont>();
  const pages = pageOrder(objs, s);
  let text = '';
  for (const p of pages) {
    const d = objs.get(p)!.dict;
    const fonts = fontsFor(objs, inheritedResources(objs, p), fontCache);
    const arr = /\/Contents\s*\[([^\]]*)\]/.exec(d)?.[1];
    const refs = arr ? Array.from(arr.matchAll(/(\d+)\s+\d+\s+R/g)).map(m => Number(m[1])) : [ref(d, 'Contents')].filter((x): x is number => x != null);
    let content = '';
    for (const r of refs) {
      const o = objs.get(r);
      const data = o && streamData(o);
      if (data) content += latin1(data) + '\n';
    }
    text += contentToText(content, fonts) + '\n\n';
  }
  return text;
}
