import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // PKCE: Apple / Google send back a one-time ?code= that only this browser
    // or phone can swap for a session (the verifier stays in local storage).
    flowType: 'pkce',
    // On web the provider redirects back to the tester link, and the client has
    // to read the code from the address to finish signing in. Before this was
    // false, so a Google or Apple round trip would land back on the sign-in page.
    // Native finishes the swap itself in AuthContext.
    detectSessionInUrl: Platform.OS === 'web',
  },
});
