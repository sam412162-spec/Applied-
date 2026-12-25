import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdfJpegs } from './pdfImages.ts';

function fakeJpeg(size: number): Uint8Array {
  const b = new Uint8Array(size);
  b[0] = 0xff; b[1] = 0xd8; b[size - 2] = 0xff; b[size - 1] = 0xd9;
  for (let i = 2; i < size - 2; i++) b[i] = (i * 7) % 250;
  return b;
}

function pdfWith(parts: (string | Uint8Array)[]): Uint8Array {
  const chunks = parts.map(p => (typeof p === 'string' ? new TextEncoder().encode(p) : p));
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

test('takes page JPEGs out of a scanned PDF in order, skipping small logos', () => {
  const page1 = fakeJpeg(20000);
  const logo = fakeJpeg(500);
  const page2 = fakeJpeg(30000);
  const pdf = pdfWith([
    '%PDF-1.4\n4 0 obj\n<< /Type /XObject /Subtype /Image /Filter /DCTDecode /Length 20000 >>\nstream\n', page1, '\nendstream\nendobj\n',
    '5 0 obj\n<< /Subtype /Image /Filter /DCTDecode >>\nstream\n', logo, '\nendstream\nendobj\n',
    '6 0 obj\n<</Subtype/Image/Filter/DCTDecode>>\nstream\r\n', page2, '\r\nendstream\nendobj\n%%EOF',
  ]);
  const found = pdfJpegs(pdf);
  assert.equal(found.length, 2);
  assert.deepEqual(found[0], page1);
  assert.deepEqual(found[1], page2);
});

test('finds nothing in a PDF without pictures', () => {
  assert.equal(pdfJpegs(pdfWith(['%PDF-1.4\n1 0 obj\n<< /Type /Page >>\nendobj\n'])).length, 0);
});
