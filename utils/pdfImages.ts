// Finds the page pictures inside a scanned PDF, so they can be read like photos.
// Phone scanner apps and most office scanners save each page as one JPEG
// (a /DCTDecode image), which can be taken out of the file as it is.

const MIN_BYTES = 8 * 1024; // smaller pictures are logos and icons, not pages

function latin1(bytes: Uint8Array): string {
  let s = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + step)));
  }
  return s;
}

/** The JPEG page pictures in a PDF, in the order they appear in the file. */
export function pdfJpegs(bytes: Uint8Array, max = 10): Uint8Array[] {
  const text = latin1(bytes);
  const found: Uint8Array[] = [];
  const seen = new Set<number>();
  let from = 0;
  while (found.length < max) {
    const at = text.indexOf('/DCTDecode', from);
    if (at < 0) break;
    from = at + 10;
    // The picture's settings end at the "stream" keyword; it must be an image.
    const streamAt = text.indexOf('stream', at);
    if (streamAt < 0) break;
    const dictStart = text.lastIndexOf('obj', at);
    const dict = text.slice(Math.max(0, dictStart), streamAt);
    if (!/\/Subtype\s*\/Image/.test(dict)) continue;
    let start = streamAt + 6;
    if (text[start] === '\r') start++;
    if (text[start] === '\n') start++;
    if (seen.has(start)) continue;
    seen.add(start);
    const end = text.indexOf('endstream', start);
    if (end < 0) break;
    // Raw JPEG data starts FF D8 and ends at its last FF D9.
    if (bytes[start] !== 0xff || bytes[start + 1] !== 0xd8) continue;
    let stop = end;
    while (stop > start + 1 && !(bytes[stop - 2] === 0xff && bytes[stop - 1] === 0xd9)) stop--;
    if (stop - start < MIN_BYTES) continue;
    found.push(bytes.slice(start, stop));
  }
  return found;
}
