import * as Legacy from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import { safeFileName, textToDocx } from '../utils/docx';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : B64[c & 63];
  }
  return out;
}

export type SaveResult = 'downloaded' | 'shared' | 'failed';

/** Save text as a Word file: a download on the web, the share sheet on a phone. */
export async function saveAsWord(name: string, text: string, opts: { title?: boolean } = {}): Promise<SaveResult> {
  const bytes = textToDocx(text, opts);
  const fileName = `${safeFileName(name)}.docx`;
  if (Platform.OS === 'web') {
    try {
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: DOCX_MIME }));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return 'downloaded';
    } catch {
      return 'failed';
    }
  }
  try {
    const uri = `${Legacy.cacheDirectory}${fileName.replace(/ /g, '_')}`;
    await Legacy.writeAsStringAsync(uri, toBase64(bytes), { encoding: Legacy.EncodingType.Base64 });
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    await Sharing.shareAsync(uri, { mimeType: DOCX_MIME, dialogTitle: fileName, UTI: 'org.openxmlformats.wordprocessingml.document' });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** Copy text on the web; open the share sheet on a phone. */
export async function copyOrShare(text: string): Promise<'copied' | 'shared' | 'failed'> {
  if (Platform.OS === 'web') {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  try {
    await Share.share({ message: text });
    return 'shared';
  } catch {
    return 'failed';
  }
}
