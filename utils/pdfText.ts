import { inflate } from 'pako';

/**
 * Minimal, dependency-light PDF text extractor.
 *
 * Supports the common case produced by Word, Google Docs, LibreOffice and
 * Chrome/Edge "Print to PDF": a flat object list (no cross-reference or
 * object streams), FlateDecode or raw content streams, and simple or
 * Type0/Identity-H composite fonts with a ToUnicode CMap. It does not
 * implement encrypted PDFs, object streams (PDF 1.5+ compressed xref), or
 * full text-matrix geometry — it is tuned for extracting readable,
 * searchable text from resume-style documents, not for pixel-accurate
 * layout.
 */

interface RawObj {
  num: number;
  dict: string;
  streamStart: number;
  streamEnd: number;
  hasStream: boolean;
}

interface PdfFont {
  /** code -> unicode text, from /ToUnicode. */
  toUnicode: Map<number, string> | null;
  /** code -> glyph advance width, in 1/1000 em. */
  widths: Map<number, number>;
  defaultWidth: number;
  /** bytes per character code: 2 for Identity-H composite fonts, else 1. */
  codeBytes: number;
}

const SPACE_GAP_EM = 0.2; // fraction of font size that counts as a deliberate gap, not kerning

function latin1(bytes: Uint8Array): string {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode(...(bytes.subarray(i, i + CHUNK) as unknown as number[]));
  }
  return s;
}

function toBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

/** Scans the flat object list: `N G obj ... endobj`, bounded by the next object header (safe against binary stream bytes that happen to contain "endobj"). */
function scanObjects(content: string): Map<number, RawObj> {
  const headerRe = /(\d+)\s+\d+\s+obj\b/g;
  const headers: { num: number; bodyStart: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(content))) {
    headers.push({ num: Number(m[1]), bodyStart: headerRe.lastIndex });
  }
  const objs = new Map<number, RawObj>();
  for (let i = 0; i < headers.length; i++) {
    const { num, bodyStart } = headers[i];
    const bodyEnd = i + 1 < headers.length ? headers[i + 1].bodyStart - String(headers[i + 1].num).length - 20 : content.length;
    // Re-scan precisely: find this object's own "endobj" or the next header's raw start, whichever is first.
    const nextHeaderCharIndex = i + 1 < headers.length ? content.lastIndexOf(`${headers[i + 1].num}`, headers[i + 1].bodyStart) : content.length;
    const region = content.slice(bodyStart, i + 1 < headers.length ? nextHeaderCharIndex : content.length);
    const streamIdx = region.indexOf('stream');
    if (streamIdx === -1) {
      objs.set(num, { num, dict: region, streamStart: -1, streamEnd: -1, hasStream: false });
      continue;
    }
    const dict = region.slice(0, streamIdx);
    // "stream" is followed by CRLF or LF before raw bytes begin.
    let dataStart = bodyStart + streamIdx + 'stream'.length;
    if (content[dataStart] === '\r') dataStart++;
    if (content[dataStart] === '\n') dataStart++;
    const lengthMatch = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
    let dataEnd: number;
    if (lengthMatch) {
      dataEnd = dataStart + Number(lengthMatch[1]);
      // Sanity check: an indirect-length PDF or a miscounted length would land
      // us away from "endstream". Fall back to a literal search when so.
      const tail = content.slice(dataEnd, dataEnd + 20);
      if (!/^\s*endstream/.test(tail)) {
        const lit = content.indexOf('endstream', dataStart);
        if (lit !== -1) dataEnd = lit;
      }
    } else {
      const lit = content.indexOf('endstream', dataStart);
      dataEnd = lit !== -1 ? lit : bodyStart + region.length;
    }
    objs.set(num, { num, dict, streamStart: dataStart, streamEnd: dataEnd, hasStream: true });
  }
  return objs;
}

function ref(dict: string, key: string): number | null {
  const m = new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(dict);
  return m ? Number(m[1]) : null;
}

/** Returns the bracketed array text for `key`, resolving one level of indirection, allowing nested arrays (for /W). */
function arrayFor(objs: Map<number, RawObj>, dict: string, key: string): string | null {
  const direct = new RegExp(`/${key}\\s*(\\[[^\\]]*(?:\\[[^\\]]*\\][^\\]]*)*\\])`).exec(dict);
  if (direct) return direct[1];
  const indirect = ref(dict, key);
  if (indirect != null) {
    const target = objs.get(indirect);
    if (target) return arrayFor(objs, target.dict, '') ?? (/(\[[\s\S]*\])/.exec(target.dict)?.[1] ?? null);
  }
  return null;
}

function dictFor(objs: Map<number, RawObj>, raw: RawObj, key: string): string | null {
  const inlineMatch = new RegExp(`/${key}\\s*(<<)`).exec(raw.dict);
  if (inlineMatch) {
    const start = inlineMatch.index + inlineMatch[0].length - 2;
    return sliceDict(raw.dict, start);
  }
  const indirect = ref(raw.dict, key);
  if (indirect != null) {
    const target = objs.get(indirect);
    return target ? target.dict : null;
  }
  return null;
}

function sliceDict(s: string, start: number): string {
  let depth = 0;
  for (let i = start; i < s.length - 1; i++) {
    if (s[i] === '<' && s[i + 1] === '<') { depth++; i++; }
    else if (s[i] === '>' && s[i + 1] === '>') { depth--; i++; if (depth === 0) return s.slice(start, i + 1); }
  }
  return s.slice(start);
}

/** Decodes an ASCII85-encoded stream (optionally `<~...~>` delimited) to raw bytes. */
function decodeAscii85(src: Uint8Array): Uint8Array {
  const text = latin1(src).replace(/<~|~>|\s/g, '');
  const out: number[] = [];
  let group: number[] = [];
  const flush = (n: number) => {
    let acc = 0;
    for (let i = 0; i < 5; i++) acc = acc * 85 + (i < group.length ? group[i] - 33 : 84);
    const bytes = [(acc >>> 24) & 0xff, (acc >>> 16) & 0xff, (acc >>> 8) & 0xff, acc & 0xff];
    out.push(...bytes.slice(0, n));
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === 'z' && group.length === 0) { out.push(0, 0, 0, 0); continue; }
    group.push(text.charCodeAt(i));
    if (group.length === 5) { flush(4); group = []; }
  }
  if (group.length > 0) flush(group.length - 1);
  return new Uint8Array(out);
}

function getStreamBytes(objs: Map<number, RawObj>, fullBytes: Uint8Array, raw: RawObj): Uint8Array | null {
  if (!raw.hasStream) return null;
  let slice = fullBytes.subarray(raw.streamStart, Math.max(raw.streamStart, raw.streamEnd));
  const filterMatch = /\/Filter\s*(\[[^\]]*\]|\/[A-Za-z0-9]+)/.exec(raw.dict);
  const filters = filterMatch ? [...filterMatch[1].matchAll(/\/([A-Za-z0-9]+)/g)].map(m => m[1]) : [];
  if (filters.length === 0) return slice;
  let bytes: Uint8Array = slice;
  for (const f of filters) {
    try {
      if (f === 'ASCII85Decode') bytes = decodeAscii85(bytes);
      else if (f === 'FlateDecode') bytes = inflate(bytes);
      else return null; // unsupported filter (e.g. image data) — not needed for text
    } catch {
      return null;
    }
  }
  return bytes;
}

// --- CMap (ToUnicode) parsing: bfchar and bfrange entries ---
function parseToUnicode(cmapText: string): Map<number, string> {
  const map = new Map<number, string>();
  const hexToStr = (hex: string): string => {
    const codes: number[] = [];
    for (let i = 0; i < hex.length; i += 4) codes.push(parseInt(hex.slice(i, i + 4), 16));
    return String.fromCharCode(...codes);
  };
  const bfcharRe = /beginbfchar([\s\S]*?)endbfchar/g;
  let m: RegExpExecArray | null;
  while ((m = bfcharRe.exec(cmapText))) {
    const pairRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let p: RegExpExecArray | null;
    while ((p = pairRe.exec(m[1]))) {
      map.set(parseInt(p[1], 16), hexToStr(p[2]));
    }
  }
  const bfrangeRe = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = bfrangeRe.exec(cmapText))) {
    const body = m[1];
    const arrRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([^\]]+)\]/g;
    let a: RegExpExecArray | null;
    const consumed = new Set<number>();
    while ((a = arrRe.exec(body))) {
      consumed.add(a.index);
      const lo = parseInt(a[1], 16);
      const dsts = [...a[3].matchAll(/<([0-9A-Fa-f]+)>/g)].map(x => hexToStr(x[1]));
      dsts.forEach((d, i) => map.set(lo + i, d));
    }
    const simpleRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let s: RegExpExecArray | null;
    while ((s = simpleRe.exec(body))) {
      if (consumed.has(s.index)) continue;
      const lo = parseInt(s[1], 16);
      const hi = parseInt(s[2], 16);
      const dstBase = parseInt(s[3], 16);
      for (let c = lo; c <= hi; c++) map.set(c, String.fromCharCode(dstBase + (c - lo)));
    }
  }
  return map;
}

function loadFont(objs: Map<number, RawObj>, fullBytes: Uint8Array, num: number): PdfFont {
  const raw = objs.get(num);
  const dict = raw?.dict ?? '';
  const composite = /\/Subtype\s*\/Type0/.test(dict);
  let toUnicode: Map<number, string> | null = null;
  const tuNum = ref(dict, 'ToUnicode');
  if (tuNum != null && raw) {
    const tuObj = objs.get(tuNum);
    if (tuObj) {
      const bytes = getStreamBytes(objs, fullBytes, tuObj);
      if (bytes) toUnicode = parseToUnicode(latin1(bytes));
    }
  }
  const widths = new Map<number, number>();
  let defaultWidth = composite ? 1000 : 500;
  if (composite) {
    const descArr = arrayFor(objs, dict, 'DescendantFonts');
    const dNum = descArr ? Number(/(\d+)\s+\d+\s+R/.exec(descArr)?.[1]) : NaN;
    const dDict = Number.isFinite(dNum) ? objs.get(dNum)?.dict ?? '' : '';
    const dw = /\/DW\s+(\d+)/.exec(dDict);
    if (dw) defaultWidth = Number(dw[1]);
    const wArr = dDict ? arrayFor(objs, dDict, 'W') : null;
    if (wArr) {
      // [ c [w1 w2 ...] c_first c_last w ... ] — mixed list and range forms.
      const re = /(\d+)\s*(\[([^\]]*)\]|(\d+)\s+(\d+))/g;
      let mm: RegExpExecArray | null;
      while ((mm = re.exec(wArr))) {
        const c = Number(mm[1]);
        if (mm[3] !== undefined) {
          const ws = mm[3].trim().split(/\s+/).filter(Boolean).map(Number);
          ws.forEach((w, i) => widths.set(c + i, w));
        } else if (mm[4] !== undefined) {
          // handled by the next outer match consuming the trailing width number
        }
      }
      // Range form `c_first c_last w` isn't captured cleanly above; handle separately.
      const rangeRe = /(\d+)\s+(\d+)\s+(\d+)(?!\s*\])/g;
      let rm: RegExpExecArray | null;
      while ((rm = rangeRe.exec(wArr))) {
        const lo = Number(rm[1]), hi = Number(rm[2]), w = Number(rm[3]);
        if (hi - lo < 10000) for (let c = lo; c <= hi; c++) if (!widths.has(c)) widths.set(c, w);
      }
    }
  } else {
    const firstChar = Number(/\/FirstChar\s+(\d+)/.exec(dict)?.[1] ?? NaN);
    const widthsArr = arrayFor(objs, dict, 'Widths');
    if (widthsArr && Number.isFinite(firstChar)) {
      const ws = widthsArr.slice(1, -1).trim().split(/\s+/).filter(Boolean).map(Number);
      ws.forEach((w, i) => widths.set(firstChar + i, w));
    }
  }
  return { toUnicode, widths, defaultWidth, codeBytes: composite ? 2 : 1 };
}

function decodeShowString(raw: string, font: PdfFont): { text: string; advance: number } {
  // `raw` is the content-stream literal string with PDF escapes already resolved
  // to actual bytes (as latin1 chars), one char per input byte.
  let text = '';
  let advance = 0;
  const step = font.codeBytes;
  for (let i = 0; i + step <= raw.length; i += step) {
    let code = 0;
    for (let b = 0; b < step; b++) code = (code << 8) | (raw.charCodeAt(i + b) & 0xff);
    const w = font.widths.get(code) ?? font.defaultWidth;
    advance += w;
    if (font.toUnicode?.has(code)) text += font.toUnicode.get(code);
    else if (step === 1) text += winAnsiChar(code);
    // else: composite font with no ToUnicode entry for this code — best effort, skip.
  }
  return { text, advance };
}

function winAnsiChar(code: number): string {
  if (code >= 32 && code < 127) return String.fromCharCode(code);
  const HIGH: Record<number, string> = {
    145: '‘', 146: '’', 147: '“', 148: '”', 150: '–', 151: '—',
    160: ' ', 169: '©', 174: '®', 176: '°',
    192: 'À', 193: 'Á', 194: 'Â', 196: 'Ä', 199: 'Ç', 201: 'É', 203: 'Ë',
    207: 'Ï', 209: 'Ñ', 211: 'Ó', 214: 'Ö', 217: 'Ù', 220: 'Ü',
    224: 'à', 225: 'á', 226: 'â', 228: 'ä', 231: 'ç', 232: 'è', 233: 'é',
    234: 'ê', 235: 'ë', 238: 'î', 239: 'ï', 241: 'ñ', 242: 'ò', 243: 'ó',
    244: 'ô', 246: 'ö', 249: 'ù', 250: 'ú', 251: 'û', 252: 'ü',
  };
  return HIGH[code] ?? '';
}

/** Parses literal `(...)` and hex `<...>` PDF strings into raw bytes (as a latin1-char string). */
function parsePdfString(src: string, at: number): { value: string; end: number } {
  if (src[at] === '(') {
    let i = at + 1;
    let depth = 1;
    let out = '';
    while (i < src.length && depth > 0) {
      const c = src[i];
      if (c === '\\') {
        const n = src[i + 1];
        const esc: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
        if (n >= '0' && n <= '7') {
          let oct = n; let j = i + 2;
          for (let k = 0; k < 2 && src[j] >= '0' && src[j] <= '7'; k++, j++) oct += src[j];
          out += String.fromCharCode(parseInt(oct, 8) & 0xff);
          i = j;
        } else if (n === '\n') { i += 2; }
        else { out += esc[n] ?? n; i += 2; }
        continue;
      }
      if (c === '(') depth++;
      if (c === ')') { depth--; if (depth === 0) { i++; break; } }
      out += c;
      i++;
    }
    return { value: out, end: i };
  }
  if (src[at] === '<') {
    const end = src.indexOf('>', at);
    const hex = src.slice(at + 1, end === -1 ? undefined : end).replace(/\s+/g, '');
    let out = '';
    for (let i = 0; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2).padEnd(2, '0'), 16));
    return { value: out, end: (end === -1 ? src.length : end) + 1 };
  }
  return { value: '', end: at + 1 };
}

function runContentStream(content: string, fonts: Map<string, PdfFont>): string {
  let out = '';
  let font: PdfFont | null = null;
  let fontSize = 12;
  // Position tracking in unscaled text-space units, relative to the text
  // line matrix (Tlm). Td/TD/Tm set a new anchor; Tj/TJ accumulate the
  // natural glyph advance since that anchor. A later Td/Tm's requested
  // offset is compared against that accumulated advance: if it roughly
  // matches, the operator is just a kerning/positioning correction (no
  // visual gap); if it's bigger, there's a real gap worth a space.
  let lineX = 0;
  let lineY: number | null = null;
  let advanceSinceAnchor = 0;

  const emitBreak = () => {
    if (!out.endsWith('\n') && out.length) out += '\n';
  };
  const emitSpace = () => {
    if (out.length && !/[\s]$/.test(out)) out += ' ';
  };
  /**
   * Td/TD/Tm all reposition the text line matrix. Real PDF generators that
   * already embed literal space glyphs inside their show-text strings often
   * *also* use a same-line Td purely as a sub-pixel kerning correction (its
   * magnitude can exceed a real space's width), so a gap threshold here is
   * unreliable — only a true vertical move is treated as a line break.
   */
  const reposition = (newX: number, newY: number | null, isNewline: boolean) => {
    if (isNewline || (lineY !== null && newY !== null && Math.abs(newY - lineY) > 0.5)) {
      emitBreak();
    }
    lineX = newX;
    if (newY !== null) lineY = newY;
    advanceSinceAnchor = 0;
  };

  let i = 0;
  const operands: string[] = [];
  while (i < content.length) {
    const c = content[i];
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { i++; continue; }
    if (c === '%') { while (i < content.length && content[i] !== '\n') i++; continue; }
    if (c === '(' || c === '<') {
      // Hex strings that aren't dict-open ("<<") are PDF string literals.
      if (c === '<' && content[i + 1] === '<') {
        // skip an inline dict operand (rare inside content streams, e.g. BDC properties)
        let depth = 0, j = i;
        do { if (content[j] === '<' && content[j + 1] === '<') { depth++; j += 2; continue; } if (content[j] === '>' && content[j + 1] === '>') { depth--; j += 2; continue; } j++; } while (depth > 0 && j < content.length);
        i = j;
        continue;
      }
      const { value, end } = parsePdfString(content, i);
      operands.push(value);
      i = end;
      continue;
    }
    if (c === '[') {
      const close = content.indexOf(']', i);
      // TJ array: a mix of strings and numbers; keep the raw slice, parsed below.
      operands.push(content.slice(i, (close === -1 ? content.length : close) + 1));
      i = close === -1 ? content.length : close + 1;
      continue;
    }
    if (c === '/') {
      const m = /^\/[A-Za-z0-9_.#+-]*/.exec(content.slice(i));
      operands.push(m ? m[0] : '/');
      i += m ? m[0].length : 1;
      continue;
    }
    if (/[-+.\d]/.test(c)) {
      const m = /^[-+]?[\d.]+/.exec(content.slice(i));
      operands.push(m ? m[0] : c);
      i += m ? m[0].length : 1;
      continue;
    }
    // operator token
    const m = /^[A-Za-z*'"]+/.exec(content.slice(i));
    const op = m ? m[0] : c;
    i += op.length || 1;

    switch (op) {
      case 'Tf':
        if (operands.length >= 2) {
          font = fonts.get(operands[operands.length - 2]) ?? null;
          fontSize = Number(operands[operands.length - 1]) || 12;
        }
        break;
      case 'BT':
        lineX = 0;
        lineY = null;
        advanceSinceAnchor = 0;
        break;
      case 'ET':
        emitBreak();
        break;
      case 'T*': {
        reposition(lineX, (lineY ?? 0) - 1, true);
        break;
      }
      case 'Td':
      case 'TD': {
        const tx = Number(operands[operands.length - 2] ?? 0);
        const ty = Number(operands[operands.length - 1] ?? 0);
        reposition(lineX + tx, (lineY ?? 0) + ty, false);
        break;
      }
      case 'Tm': {
        if (operands.length >= 6) {
          const x = Number(operands[operands.length - 2]);
          const y = Number(operands[operands.length - 1]);
          reposition(x, y, false);
        }
        break;
      }
      case "'":
      case '"':
        reposition(lineX, (lineY ?? 0) - 1, true);
      // fall through to draw the operand string
      case 'Tj': {
        const s = operands[operands.length - 1] ?? '';
        if (font) {
          const { text, advance } = decodeShowString(s, font);
          out += text;
          advanceSinceAnchor += (advance / 1000) * fontSize;
        }
        break;
      }
      case 'TJ': {
        const arrSrc = operands[operands.length - 1] ?? '[]';
        const pieceRe = /\(((?:[^()\\]|\\.)*)\)|<([0-9A-Fa-f\s]*)>|(-?\d+\.?\d*)/g;
        let pm: RegExpExecArray | null;
        while ((pm = pieceRe.exec(arrSrc))) {
          if (pm[1] !== undefined) {
            const { value } = parsePdfString(`(${pm[1]})`, 0);
            if (font) {
              const { text, advance } = decodeShowString(value, font);
              out += text;
              advanceSinceAnchor += (advance / 1000) * fontSize;
            }
          } else if (pm[2] !== undefined) {
            const hexStr = `<${pm[2]}>`;
            const { value } = parsePdfString(hexStr, 0);
            if (font) {
              const { text, advance } = decodeShowString(value, font);
              out += text;
              advanceSinceAnchor += (advance / 1000) * fontSize;
            }
          } else if (pm[3] !== undefined) {
            const n = Number(pm[3]);
            if (-n > SPACE_GAP_EM * 1000) emitSpace();
            advanceSinceAnchor -= (n / 1000) * fontSize;
          }
        }
        break;
      }
      default:
        break;
    }
    if (op !== '[') operands.length = 0;
  }
  return out;
}

function pageFontsFor(objs: Map<number, RawObj>, fullBytes: Uint8Array, page: RawObj, cache: Map<number, PdfFont>): Map<string, PdfFont> {
  const result = new Map<string, PdfFont>();
  let fontDict: string | null = dictFor(objs, page, 'Resources');
  if (fontDict) {
    const fontsSub = (() => {
      const m = /\/Font\s*(<<)/.exec(fontDict!);
      if (!m) {
        const indirect = ref(fontDict!, 'Font');
        return indirect != null ? objs.get(indirect)?.dict ?? null : null;
      }
      return sliceDict(fontDict!, m.index + m[0].length - 2);
    })();
    if (fontsSub) {
      const re = /\/([A-Za-z0-9_.#+-]+)\s+(\d+)\s+\d+\s+R/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(fontsSub))) {
        const num = Number(m[2]);
        if (!cache.has(num)) cache.set(num, loadFont(objs, fullBytes, num));
        result.set(`/${m[1]}`, cache.get(num)!);
      }
    }
  }
  return result;
}

export function extractPdfText(bytes: Uint8Array): string {
  const content = latin1(bytes);
  const objs = scanObjects(content);
  const pages: RawObj[] = [...objs.values()]
    .filter(o => /\/Type\s*\/Page(?!s)/.test(o.dict))
    .sort((a, b) => a.num - b.num);
  const fontCache = new Map<number, PdfFont>();
  let out = '';
  for (const page of pages) {
    const contentsRef = /\/Contents\s+(\d+)\s+\d+\s+R/.exec(page.dict);
    const contentsArr = /\/Contents\s*(\[[^\]]*\])/.exec(page.dict);
    const contentNums: number[] = contentsRef
      ? [Number(contentsRef[1])]
      : contentsArr
        ? [...contentsArr[1].matchAll(/(\d+)\s+\d+\s+R/g)].map(m => Number(m[1]))
        : [];
    const fonts = pageFontsFor(objs, bytes, page, fontCache);
    let pageStream = '';
    for (const cn of contentNums) {
      const obj = objs.get(cn);
      if (!obj) continue;
      const decoded = getStreamBytes(objs, bytes, obj);
      if (decoded) pageStream += latin1(decoded) + '\n';
    }
    if (pageStream) out += runContentStream(pageStream, fonts) + '\n';
  }
  return out.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export { toBytes, latin1 };
