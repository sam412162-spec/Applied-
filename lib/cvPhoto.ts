import * as ImagePicker from 'expo-image-picker';
import { Linking, Platform } from 'react-native';
import { askFirst } from '../utils/dialog';

export class CvPhotoError extends Error {}

export interface PickedCvPhoto {
  fileName: string;
  text: string;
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

async function readCvPhoto(uri: string): Promise<string> {
  const image = await toBase64(uri);
  const mediaType = mediaTypeFor(uri);

  let res: Response;
  try {
    res = await fetch(READ_CV_PHOTO_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image, mediaType }),
    });
  } catch {
    throw new CvPhotoError("Couldn't reach the server to read your photo. Check your connection and try again, or paste the text instead.");
  }

  if (res.status === 429) {
    throw new CvPhotoError("You've read a few photos already — give it a bit and try again.");
  }
  if (res.status === 422) {
    throw new CvPhotoError("That doesn't look like a CV, resume or cover letter. Try a clearer photo of the actual document.");
  }
  if (res.status === 413) {
    throw new CvPhotoError('That photo is too large. Try a smaller one.');
  }
  if (!res.ok) {
    throw new CvPhotoError("Something went wrong reading that photo. Try again, or paste the text instead.");
  }
  const data = await res.json().catch(() => null);
  if (!data?.text) {
    throw new CvPhotoError("Couldn't read that photo. Try again, or paste the text instead.");
  }
  return data.text as string;
}

/** Which document a photo is of, for the words in messages. */
export type DocLabel = 'CV' | 'cover letter';

/** Why the app asks for the camera. Shown before the system prompt, and the same wording is in app.json. */
export const CAMERA_REASON =
  'Applied uses your camera only to take a picture of your CV or cover letter so it can read the text. The picture is sent once to be read, then discarded. It is never stored.';

/** Why the app asks for photos. Shown before the system prompt, and the same wording is in app.json. */
export const PHOTOS_REASON =
  'Applied opens your photos only so you can choose a picture of your CV or cover letter. The picture you choose is sent once to be read, then discarded. It is never stored.';

async function readPicked(result: ImagePicker.ImagePickerResult, label: DocLabel): Promise<PickedCvPhoto | null> {
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const text = await readCvPhoto(asset.uri);
  if (text.replace(/\s/g, '').length < 20) {
    throw new CvPhotoError(`We couldn't find much text in that photo. Try a clearer, well-lit picture of your ${label}, or paste the text instead.`);
  }
  return { fileName: asset.fileName || (label === 'CV' ? 'Photo of CV' : 'Photo of cover letter'), text };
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
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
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
