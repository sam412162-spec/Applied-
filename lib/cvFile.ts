import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { CvReadError, extractCvText } from '../utils/cvText';

const MAX_BYTES = 10 * 1024 * 1024;

export interface PickedCv {
  fileName: string;
  text: string;
}

/** Let the user choose a CV or cover letter and read its text on the device. Returns null if they cancel. */
export async function pickAndReadCv(label: 'CV' | 'cover letter' | 'job ad' = 'CV'): Promise<PickedCv | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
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

  // Parsing a large PDF can take a moment; let the spinner paint first.
  await new Promise(r => setTimeout(r, 30));
  const text = extractCvText(bytes, asset.name);
  if (text.replace(/\s/g, '').length < 80) {
    throw new CvReadError(
      "We couldn't find text in this file. It may be a scanned image. Try a Word (.docx) version, take a picture of it instead, or paste the text.",
    );
  }
  return { fileName: asset.name, text };
}
