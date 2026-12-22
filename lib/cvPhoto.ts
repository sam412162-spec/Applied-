import * as ImagePicker from 'expo-image-picker';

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

/**
 * Lets the user pick a photo or screenshot of their CV and reads whatever
 * text is in it, so they can review and fix it before saving. The photo is
 * sent once to read it, then discarded — never stored.
 */
export async function pickAndReadCvPhoto(): Promise<PickedCvPhoto | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new CvPhotoError('We need permission to open your photos to read a CV from one.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  const text = await readCvPhoto(asset.uri);
  if (text.replace(/\s/g, '').length < 20) {
    throw new CvPhotoError("We couldn't find much text in that photo. Try a clearer, well-lit one, or paste the text instead.");
  }
  return { fileName: asset.fileName || 'Photo', text };
}
