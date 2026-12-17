// Local-only data for "Continue as Guest" mode, used when there's no backend
// to talk to (or no account yet). Everything here lives in AsyncStorage on
// this device only — it never touches Supabase and isn't shared between
// testers or devices.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Profile } from './profile';

const storageKey = (scope: string, guestId: string) => `applied_guest_${scope}_${guestId}`;

async function readIds(scope: string, guestId: string): Promise<string[]> {
  const raw = await AsyncStorage.getItem(storageKey(scope, guestId));
  return raw ? JSON.parse(raw) : [];
}

async function writeIds(scope: string, guestId: string, ids: string[]): Promise<void> {
  await AsyncStorage.setItem(storageKey(scope, guestId), JSON.stringify(ids));
}

export const guestFetchSavedJobIds = (guestId: string) => readIds('saved', guestId);
export const guestFetchAppliedJobIds = (guestId: string) => readIds('applied', guestId);

export async function guestSaveJob(guestId: string, jobId: string) {
  const ids = await readIds('saved', guestId);
  if (!ids.includes(jobId)) await writeIds('saved', guestId, [...ids, jobId]);
}

export async function guestUnsaveJob(guestId: string, jobId: string) {
  const ids = await readIds('saved', guestId);
  await writeIds('saved', guestId, ids.filter(id => id !== jobId));
}

export async function guestMarkApplied(guestId: string, jobId: string) {
  const ids = await readIds('applied', guestId);
  if (!ids.includes(jobId)) await writeIds('applied', guestId, [...ids, jobId]);
}

export async function guestFetchProfile(guestId: string): Promise<Profile | null> {
  const raw = await AsyncStorage.getItem(storageKey('profile', guestId));
  return raw ? JSON.parse(raw) : null;
}

export async function guestUpdateProfile(guestId: string, updates: Partial<Profile>): Promise<void> {
  const current = (await guestFetchProfile(guestId)) ?? { id: guestId, skills: [], open_to_work: true };
  const next: Profile = { ...current, ...updates, id: guestId };
  await AsyncStorage.setItem(storageKey('profile', guestId), JSON.stringify(next));
}
