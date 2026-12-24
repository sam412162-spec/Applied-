import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

// What screens actually read off `user` — real Supabase users and the local
// guest identity both fit this shape, so screens don't need to care which one is active.
export interface AppUser {
  id: string;
  email?: string;
  user_metadata?: { full_name?: string };
}

const GUEST_ID_KEY = 'applied_guest_id';

export type OAuthProvider = 'apple' | 'google';

// Apple and Google sign-in only work once each provider is switched on in the
// Supabase dashboard (Authentication > Sign In / Providers). Google needs an
// OAuth client from Google Cloud; Apple needs an Apple Developer account, a
// Services ID and a key. Native builds also need expo-apple-authentication and
// a browser session for Google. Until a provider is set up its button explains
// that instead of sending people to a Supabase error page.
export const OAUTH_READY: Record<OAuthProvider, boolean> = { apple: false, google: false };

const PROVIDER_NAME: Record<OAuthProvider, string> = { apple: 'Apple', google: 'Google' };

interface AuthContextType {
  session: Session | null;
  user: AppUser | null;
  isGuest: boolean;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  continueAsGuest: () => Promise<void>;
  signInWithProvider: (provider: OAuthProvider) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  /** Guests only: delete everything this guest saved on the device and start as a new tester. */
  startFresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function friendlyAuthError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e ?? '');
  const name = e instanceof Error ? e.name : '';
  if (name === 'AuthRetryableFetchError' || /fetch|network/i.test(msg)) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return msg || 'Something went wrong. Please try again.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [guestUser, setGuestUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If the session read fails (bad storage, network), fall through to sign-in
    // instead of spinning forever.
    supabase.auth.getSession()
      .then(({ data: { session } }) => setSession(session))
      .catch(() => setSession(null))
      .finally(() => setLoading(false));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    // Resume a guest "session" from a previous run, so reopening the app
    // doesn't drop you back to the sign-in screen.
    AsyncStorage.getItem(GUEST_ID_KEY).then(id => {
      if (id) setGuestUser({ id, email: 'guest@local.test', user_metadata: {} });
    });

    return () => subscription.unsubscribe();
  }, []);

  const continueAsGuest = async () => {
    let id = await AsyncStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      await AsyncStorage.setItem(GUEST_ID_KEY, id);
    }
    setGuestUser({ id, email: 'guest@local.test', user_metadata: {} });
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      return { error: error ? friendlyAuthError(error) : null };
    } catch (e) {
      return { error: friendlyAuthError(e) };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error ? friendlyAuthError(error) : null };
    } catch (e) {
      return { error: friendlyAuthError(e) };
    }
  };

  const signInWithProvider = async (provider: OAuthProvider) => {
    const name = PROVIDER_NAME[provider];
    if (!OAUTH_READY[provider] || Platform.OS !== 'web') {
      return { error: `Sign in with ${name} is coming soon. For now, use your email or try the app as a guest.` };
    }
    try {
      const redirectTo = window.location.origin + window.location.pathname;
      const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
      return { error: error ? friendlyAuthError(error) : null };
    } catch (e) {
      return { error: friendlyAuthError(e) };
    }
  };

  const signOut = async () => {
    if (guestUser) {
      // Keep the guest's locally-stored test data (profile, saved/applied jobs) in
      // place so tapping "Continue as Guest" again picks up where they left off;
      // only drop the active "signed in" state.
      setGuestUser(null);
      return;
    }
    // Clear the local session even if the server call fails (offline).
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' });
  };

  const startFresh = async () => {
    if (!guestUser) return;
    const id = guestUser.id;
    try {
      const keys = await AsyncStorage.getAllKeys();
      const mine = keys.filter(k => k.endsWith(`_${id}`) || k === GUEST_ID_KEY);
      if (mine.length) await AsyncStorage.multiRemove(mine);
    } catch {
      await AsyncStorage.removeItem(GUEST_ID_KEY).catch(() => {});
    }
    setGuestUser(null);
  };

  return (
    <AuthContext.Provider value={{
      session,
      user: guestUser ?? session?.user ?? null,
      isGuest: !!guestUser,
      loading,
      signUp,
      signIn,
      continueAsGuest,
      signInWithProvider,
      signOut,
      startFresh,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
