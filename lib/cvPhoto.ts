import * as ImagePicker from 'expo-image-picker';
import { Linking, Platform } from 'react-native';
import { askFirst } from '../utils/dialog';
import { photoErrorMessage, readerIsOff } from '../utils/photoErrors';
import { cleanReadText } from '../utils/ocrClean';
import { orderAdParts } from '../utils/jobText';

/** True only when the browser knows it has no connection. Native apps can't tell cheaply, so say false. */
const isOffline = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;

export class CvPhotoError extends Error {}

export interface PickedCvPhoto {
  fileName: string;
  text: string;
  /** True when the phone read it (the AI reader was off), so the person should check it closely. */
  onDevice?: boolean;
  /** How many pictures were read, in the order they were chosen. */
  count?: number;
}

const READ_CV_PHOTO_URL = 'https://uhtgrkvbksemgnxyevsz.supabase.co/functions/v1/read-cv-photo';

function mediaTypeFor(uri: string): string {
  const ext = uri.split('.').pop()?.toLowerCase().split('?')[0];
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

async function toBase64(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1] ?? '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/** Thrown when the AI reader can't be used at all, so the app can fall back to reading on the device. */
class ReaderOff extends CvPhotoError {}

async function readWithServer(uri: string, kind: DocLabel): Promise<string> {
  const image = await toBase64(uri);
  const mediaType = mediaTypeFor(uri);

  let res: Response;
  try {
    res = await fetch(READ_CV_PHOTO_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image, mediaType, kind }),
    });
  } catch {
    if (isOffline()) throw new CvPhotoError(photoErrorMessage(null, true, kind));
    throw new ReaderOff(photoErrorMessage(null, false, kind));
  }
  if (!res.ok) {
    const message = photoErrorMessage(res.status, false, kind);
    throw readerIsOff(res.status) ? new ReaderOff(message) : new CvPhotoError(message);
  }
  const data = await res.json().catch(() => null);
  if (!data?.text) {
    throw new CvPhotoError("Couldn't read that picture. Try again, or paste the text instead.");
  }
  return data.text as string;
}

/**
 * Reads the text on the device with tesseract.js, in the browser only. Good
 * for screenshots and clear photos of printed text; weak on handwriting.
 * The picture never leaves the device; only the reading engine is fetched
 * from a public CDN the first time.
 */
async function readOnDevice(uri: string, kind: DocLabel): Promise<string> {
  const Tesseract = await import('tesseract.js');
  const { data } = await Tesseract.recognize(uri, 'eng');
  // Keep only lines the reader is fairly sure of; the rest is usually icons,
  // smudges or handwriting it is guessing at.
  const lines = (data.lines ?? []).filter(l => l.confidence >= 60).map(l => l.text);
  const text = cleanReadText(lines.length ? lines.join('\n') : data.text);
  if (data.confidence < 55 || text.replace(/\s/g, '').length < 20) {
    throw new CvPhotoError(
      `This picture looks handwritten or unclear, and the phone can't read that reliably yet. Use a clear screenshot or printed ${kind}, upload a PDF or Word file, or paste the text.`,
    );
  }
  return text;
}

/**
 * The text in a picture of a CV, cover letter or job ad. Uses the AI reader
 * when it's online; when it isn't, the web version reads it on the device.
 */
export async function readPictureText(uri: string, kind: DocLabel): Promise<{ text: string; onDevice: boolean }> {
  try {
    return { text: await readWithServer(uri, kind), onDevice: false };
  } catch (e) {
    if (!(e instanceof ReaderOff) || Platform.OS !== 'web') throw e;
    try {
      return { text: await readOnDevice(uri, kind), onDevice: true };
    } catch (err) {
      if (err instanceof CvPhotoError) throw err;
      throw new CvPhotoError(`We couldn't read that picture. Try a clearer screenshot of the ${kind}, upload a PDF or Word file, or paste the text instead.`);
    }
  }
}

/** Which document a photo is of, for the words in messages. */
export type DocLabel = 'CV' | 'cover letter' | 'job ad';

/** Why the app asks for the camera. Shown before the system prompt, and the same wording is in app.json. */
export const CAMERA_REASON =
  'Applied uses your camera only to take a picture of your CV, cover letter or a job ad so it can read the text. The picture is sent once to be read, then discarded. It is never stored.';

/** Why the app asks for photos. Shown before the system prompt, and the same wording is in app.json. */
export const PHOTOS_REASON =
  'Applied opens your photos only so you can choose a picture of your CV, cover letter or a job ad. The picture you choose is sent once to be read, then discarded. It is never stored.';

async function readPicked(result: ImagePicker.ImagePickerResult, label: DocLabel): Promise<PickedCvPhoto | null> {
  if (result.canceled || !result.assets?.length) return null;
  // Read every picture, in the order they were chosen, as one document.
  const parts: string[] = [];
  let onDevice = false;
  for (const [i, asset] of result.assets.entries()) {
    try {
      const read = await readPictureText(asset.uri, label);
      parts.push(read.text.trim());
      onDevice = onDevice || read.onDevice;
    } catch (e) {
      if (result.assets.length > 1 && e instanceof CvPhotoError) {
        throw new CvPhotoError(`Picture ${i + 1} of ${result.assets.length}: ${e.message}`);
      }
      throw e;
    }
  }
  // Screenshots of an ad are often picked out of order: put the one with the job title first.
  const ordered = label === 'job ad' ? orderAdParts(parts.filter(Boolean)) : parts.filter(Boolean);
  const text = ordered.join('\n\n');
  if (text.replace(/\s/g, '').length < 20) {
    throw new CvPhotoError(`We couldn't find much text in that picture. Try a clearer, well-lit picture of the ${label}, or paste the text instead.`);
  }
  const n = result.assets.length;
  const fileName = n > 1 ? `${n} pictures of ${label}` : result.assets[0].fileName || `Picture of ${label}`;
  return { fileName, text, onDevice, count: n };
}

/** Says why, then asks for a permission. Resolves false when the person says no. */
async function permit(
  get: () => Promise<ImagePicker.PermissionResponse>,
  request: () => Promise<ImagePicker.PermissionResponse>,
  title: string,
  reason: string,
  blockedMessage: string,
): Promise<boolean> {
  // The browser asks by itself when it needs to.
  if (Platform.OS === 'web') return true;
  const now = await get();
  if (now.granted) return true;
  if (!now.canAskAgain) {
    const open = await askFirst(title, `${reason}\n\n${blockedMessage}`, 'Open Settings');
    if (open) Linking.openSettings().catch(() => {});
    return false;
  }
  const go = await askFirst(title, reason, 'Continue');
  if (!go) return false;
  return (await request()).granted;
}

/**
 * Lets the user pick a photo or screenshot of their CV or cover letter and
 * reads whatever text is in it, so they can review and fix it before saving.
 * The photo is sent once to read it, then discarded, never stored.
 */
export async function pickAndReadCvPhoto(label: DocLabel = 'CV'): Promise<PickedCvPhoto | null> {
  const ok = await permit(
    ImagePicker.getMediaLibraryPermissionsAsync,
    ImagePicker.requestMediaLibraryPermissionsAsync,
    'Allow access to your photos?',
    PHOTOS_REASON,
    'Photos are switched off for Applied. Turn them on in Settings, or upload a file instead.',
  );
  if (!ok) return null;
  // Several pictures at once, kept in the order they're tapped (a long ad or a CV over a few screenshots).
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: true,
    selectionLimit: 0,
    orderedSelection: true,
  });
  return readPicked(result, label);
}

/** Opens the camera so the person can take a picture of their CV or cover letter, then reads it. */
export async function takeAndReadCvPhoto(label: DocLabel = 'CV'): Promise<PickedCvPhoto | null> {
  const ok = await permit(
    ImagePicker.getCameraPermissionsAsync,
    ImagePicker.requestCameraPermissionsAsync,
    'Allow camera access?',
    CAMERA_REASON,
    'The camera is switched off for Applied. Turn it on in Settings, or upload a photo instead.',
  );
  if (!ok) return null;
  let result: ImagePicker.ImagePickerResult;
  try {
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
  } catch {
    throw new CvPhotoError('The camera could not open on this device. Upload a photo or a file instead.');
  }
  return readPicked(result, label);
}
