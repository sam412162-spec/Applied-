import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export class CvPhotoError extends Error {}

export interface PickedCvPhoto {
  fileName: string;
  text: string;
}

async function ocrImage(uri: string): Promise<string> {
  // Loaded only when someone actually picks a photo, so it never slows down
  // app startup, and only the web bundle ever pulls it in.
  const Tesseract = await import('tesseract.js');
  const { data } = await Tesseract.recognize(uri, 'eng');
  return data.text;
}

/**
 * Lets the user pick a photo or screenshot of their CV and reads whatever
 * text is in it, so they can review and fix it before saving. Runs entirely
 * on the device — the photo is never uploaded anywhere. Only works on web
 * for now; the recognition engine needs a browser to run in.
 */
export async function pickAndReadCvPhoto(): Promise<PickedCvPhoto | null> {
  if (Platform.OS !== 'web') {
    throw new CvPhotoError(
      "Reading text from a photo isn't available in the app yet — paste the text instead, or upload a PDF/Word CV.",
    );
  }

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

  let text: string;
  try {
    text = await ocrImage(asset.uri);
  } catch {
    throw new CvPhotoError("We couldn't read that photo. Try a clearer, well-lit one, or paste the text instead.");
  }

  if (text.replace(/\s/g, '').length < 20) {
    throw new CvPhotoError(
      "We couldn't find much text in that photo. It works best on a clear photo of typed or printed text — handwriting is hit-or-miss. Try again, or paste the text instead.",
    );
  }
  return { fileName: asset.fileName || 'Photo', text };
}
