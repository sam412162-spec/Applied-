// Stores the raw text extracted from an uploaded CV, purely on this device,
// keyed by user id (works the same for a guest id or a real Supabase user
// id). This is intentionally independent of the Supabase `profiles` table —
// it works even while that backend is unreachable, and the extracted text
// itself never leaves the device.
import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (userId: string) => `applied_cv_text_${userId}`;
const metaKey = (userId: string) => `applied_cv_meta_${userId}`;

export interface CvMeta {
  fileName: string;
  uploadedAt: string;
  skillsFound: number;
}

export async function getCvText(userId: string): Promise<string | null> {
  return AsyncStorage.getItem(key(userId));
}

export async function getCvMeta(userId: string): Promise<CvMeta | null> {
  const raw = await AsyncStorage.getItem(metaKey(userId));
  return raw ? JSON.parse(raw) : null;
}

export async function setCv(userId: string, text: string, meta: CvMeta): Promise<void> {
  await AsyncStorage.setItem(key(userId), text);
  await AsyncStorage.setItem(metaKey(userId), JSON.stringify(meta));
}

export async function clearCv(userId: string): Promise<void> {
  await AsyncStorage.removeItem(key(userId));
  await AsyncStorage.removeItem(metaKey(userId));
}
