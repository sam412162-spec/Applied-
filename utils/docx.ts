import { strToU8, zipSync } from 'fflate';

// Builds a plain Word (.docx) file from text, on the device. A line in capitals
// becomes a bold heading, "• " lines become bullets, and the first line is the
// title. Enough for a CV or cover letter the person can open and edit in Word.

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const run = (text: string, opts: { bold?: boolean; size?: number } = {}) =>
  `<w:r><w:rPr>${opts.bold ? '<w:b/>' : ''}${opts.size ? `<w:sz w:val="${opts.size}"/>` : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;

const para = (inner: string, spacingAfter = 80, indent = 0) =>
  `<w:p><w:pPr><w:spacing w:after="${spacingAfter}"/>${indent ? `<w:ind w:left="${indent}" w:hanging="200"/>` : ''}</w:pPr>${inner}</w:p>`;

function isHeading(line: string) {
  const letters = line.replace(/[^A-Za-z]/g, '');
  return letters.length >= 4 && letters === letters.toUpperCase() && line.length <= 40;
}

export function documentXml(text: string, title = false): string {
  const lines = text.replace(/\r/g, '').split('\n');
  const body = lines.map((line, i) => {
    if (!line.trim()) return para('', 0);
    if (i === 0 && title) return para(run(line, { bold: true, size: 32 }), 60);
    if (line.startsWith('• ')) return para(run(line), 40, 360);
    if (isHeading(line)) return para(run(line, { bold: true, size: 24 }), 60);
    return para(run(line));
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="en-ZA"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;

/** Bytes of a .docx file holding the text. A4 pages, Calibri 11 pt. */
export function textToDocx(text: string, opts: { title?: boolean } = {}): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/_rels/document.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'word/styles.xml': strToU8(STYLES),
    'word/document.xml': strToU8(documentXml(text, opts.title)),
  });
}

/** File-name safe: letters, digits, spaces, dots, dashes and underscores. */
export function safeFileName(name: string): string {
  return name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Document';
}
