import { supabase } from './supabase';

export interface Profile {
  id: string;
  full_name?: string;
  tagline?: string;
  location?: string;
  /** Overrides what's read from the CV, so a mis-read or missing contact detail can be fixed in one place. */
  email?: string;
  phone?: string;
  skills: string[];
  preferred_salary?: string;
  job_type_pref?: string;
  open_to_work: boolean;
  avatar_url?: string;
}

export interface Subscription {
  plan: string;
  status: string;
  current_period_end?: string;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) return null;
  return data;
}

// Upsert, so an edit still saves if the sign-up trigger never created the row.
// A plain update on a missing row "succeeds" with 0 rows and loses the edit.
export async function updateProfile(userId: string, updates: Partial<Profile>) {
  const { error } = await supabase
    .from('profiles')
    .upsert({ ...updates, id: userId, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
}

export async function fetchSubscription(userId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('plan, status, current_period_end')
    .eq('user_id', userId)
    .single();
  if (error) return null;
  return data;
}
