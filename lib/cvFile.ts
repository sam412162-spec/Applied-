import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { CvReadError, extractCvText, sniffFormat } from '../utils/cvText';
import { pdfJpegs } from '../utils/pdfImages';
import { CvPhotoError, readPictureText, type DocLabel } from './cvPhoto';

const MAX_BYTES = 10 * 1024 * 1024;

export interface PickedCv {
  fileName: string;
  text: string;
  /** True when the text came from reading pictures (a photo, or a scanned PDF), so it should be checked before saving. */
  fromPicture?: boolean;
  /** True when the phone read the pictures, which is less reliable. */
  onDevice?: boolean;
}

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
const MAX_PAGES = 6;

const isImageFile = (name: string, mime?: string | null) =>
  /^image\//i.test(mime ?? '') || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(name);

/** Draws each page of a PDF to a picture in the browser, for scans that aren't plain JPEGs. */
async function renderPdfPages(bytes: Uint8Array): Promise<string[]> {
  // Loaded from the CDN at runtime so the app bundle stays small.
  const load = new Function('u', 'return import(u)') as (u: string) => Promise<any>;
  const pdfjs = await load(`${PDFJS}pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const urls: string[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGES); i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    urls.push(canvas.toDataURL('image/png'));
  }
  return urls;
}

/** Reads pictures in order and joins their text, naming the page when one can't be read. */
async function readPictures(uris: string[], label: DocLabel): Promise<{ text: string; onDevice: boolean }> {
  const parts: string[] = [];
  let onDevice = false;
  for (let i = 0; i < uris.length; i++) {
    try {
      const read = await readPictureText(uris[i], label);
      parts.push(read.text.trim());
      onDevice = onDevice || read.onDevice;
    } catch (e) {
      const why = e instanceof Error ? e.message : 'It could not be read.';
      throw new CvPhotoError(uris.length > 1 ? `Page ${i + 1} of ${uris.length}: ${why}` : why);
    }
  }
  return { text: parts.filter(Boolean).join('\n\n'), onDevice };
}

/** A scanned PDF has pictures of pages instead of text, so read the pictures. */
async function readScannedPdf(bytes: Uint8Array, label: DocLabel): Promise<{ text: string; onDevice: boolean }> {
  const noText = new CvReadError(
    `This PDF is a scan, and we couldn't read its pages. Upload a clear photo of each page with Upload photo, a Word (.docx) version, or paste the text.`,
  );
  if (Platform.OS !== 'web') throw noText;
  const jpegs = pdfJpegs(bytes, MAX_PAGES);
  let uris = jpegs.map(j => URL.createObjectURL(new Blob([new Uint8Array(j)], { type: 'image/jpeg' })));
  try {
    if (!uris.length) {
      try {
        uris = await renderPdfPages(bytes);
      } catch {
        throw noText;
      }
    }
    if (!uris.length) throw noText;
    return await readPictures(uris, label);
  } finally {
    uris.forEach(u => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); });
  }
}

/** Let the user choose a CV or cover letter and read its text on the device. Returns null if they cancel. */
export async function pickAndReadCv(label: 'CV' | 'cover letter' | 'job ad' = 'CV'): Promise<PickedCv | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'image/*',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  if (asset.size && asset.size > MAX_BYTES) throw new CvReadError(`That file is over 10 MB. Choose a smaller ${label}.`);

  const buffer = Platform.OS === 'web' && asset.file
    ? await asset.file.arrayBuffer()
    : await new File(asset.uri).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length > MAX_BYTES) throw new CvReadError(`That file is over 10 MB. Choose a smaller ${label}.`);

  // A photo or screenshot chosen as a file: read it like any picture.
  if (isImageFile(asset.name, asset.mimeType) && !sniffFormat(bytes, asset.name)) {
    if (/\.(heic|heif)$/i.test(asset.name)) {
      throw new CvReadError('That photo is in HEIC format, which the browser can\'t open. Use Upload photo instead, or take a screenshot of it.');
    }
    const read = await readPictures([asset.uri], label);
    return { fileName: asset.name, text: read.text, fromPicture: true, onDevice: read.onDevice };
  }

  // Parsing a large PDF can take a moment; let the spinner paint first.
  await new Promise(r => setTimeout(r, 30));
  const text = extractCvText(bytes, asset.name);
  if (text.replace(/\s/g, '').length >= 80) return { fileName: asset.name, text };

  if (sniffFormat(bytes, asset.name) === 'pdf') {
    const read = await readScannedPdf(bytes, label);
    if (read.text.replace(/\s/g, '').length < 20) {
      throw new CvReadError(`We couldn't find enough text in this scan. Upload a clear photo of each page, or paste the text.`);
    }
    return { fileName: asset.name, text: read.text, fromPicture: true, onDevice: read.onDevice };
  }
  throw new CvReadError(
    "We couldn't find text in this file. Try a Word (.docx) or PDF version, use Upload photo, or paste the text.",
  );
}
