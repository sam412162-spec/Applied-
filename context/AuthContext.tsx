import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { AUTH_APPLE, AUTH_GOOGLE } from '../lib/config';
import { supabase } from '../lib/supabase';
import { hasAuthParams, parseAuthCallback, stripAuthParams } from '../utils/authCallback';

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
// Supabase dashboard (Authentication > Sign In / Providers) and its flag is on
// at build time (EXPO_PUBLIC_AUTH_GOOGLE / EXPO_PUBLIC_AUTH_APPLE, see
// lib/config.ts and docs/SIGN-IN-SETUP.md). Until then the button explains
// that instead of sending people to a Supabase error page.
export const OAUTH_READY: Record<OAuthProvider, boolean> = { apple: AUTH_APPLE, google: AUTH_GOOGLE };

// Where the provider sends people back to on a phone (Expo Go: exp://.../--/auth-callback,
// a store build: applied://auth-callback). Both must be in Supabase's redirect list.
const NATIVE_REDIRECT_PATH = 'auth-callback';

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
  /** Set when an Apple / Google round trip came back with an error (web). */
  authError: string | null;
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
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    // Coming back to the tester link from Apple or Google: the client swaps the
    // ?code= for a session during getSession(). Keep any error to show on the
    // sign-in screen, then tidy the address so a reload doesn't retry an old code.
    let callbackError: string | null = null;
    const href = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : '';
    if (href && hasAuthParams(href)) callbackError = parseAuthCallback(href).error ?? null;

    // If the session read fails (bad storage, network), fall through to sign-in
    // instead of spinning forever.
    supabase.auth.getSession()
      .then(({ data: { session }, error }) => {
        setSession(session);
        if (!session && (callbackError || error) && href && hasAuthParams(href)) {
          setAuthError(friendlyAuthError(callbackError ? new Error(callbackError) : error));
        }
      })
      .catch(() => setSession(null))
      .finally(() => {
        if (href && hasAuthParams(href)) {
          try { window.history.replaceState(window.history.state, '', stripAuthParams(href)); } catch { /* ignore */ }
        }
        setLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    // Resume a guest "session" from a previous run, so reopening the app
    // doesn't drop you back to the sign-in screen.
    AsyncStorage.getItem(GUEST_ID_KEY).then(id => {
      if (id) setGuestUser({ id, email: 'guest@local.test', user_metadata: { full_name: 'Test User' } });
    });

    return () => subscription.unsubscribe();
  }, []);

  const continueAsGuest = async () => {
    let id = await AsyncStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      await AsyncStorage.setItem(GUEST_ID_KEY, id);
    }
    setGuestUser({ id, email: 'guest@local.test', user_metadata: { full_name: 'Test User' } });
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
    setAuthError(null);
    if (!OAUTH_READY[provider]) {
      return { error: `Sign in with ${name} is coming soon. For now, use your email or try the app as a guest.` };
    }
    try {
      if (Platform.OS === 'web') {
        // Full-page redirect to the provider and back to this same page; the
        // client finishes the sign-in when the page loads again (see useEffect).
        const redirectTo = window.location.origin + window.location.pathname;
        const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
        return { error: error ? friendlyAuthError(error) : null };
      }

      // Phone: open the provider in an in-app browser and wait for it to hand
      // back to the app's own address, then swap the code for a session here.
      const redirectTo = Linking.createURL(NATIVE_REDIRECT_PATH);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data?.url) return { error: friendlyAuthError(error ?? new Error(`Couldn't start ${name} sign-in.`)) };

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return { error: null }; // closed or cancelled: stay on the screen quietly

      const cb = parseAuthCallback(result.url);
      if (cb.error) return { error: cb.error };
      if (cb.code) {
        const { error: exErr } = await supabase.auth.exchangeCodeForSession(cb.code);
        return { error: exErr ? friendlyAuthError(exErr) : null };
      }
      if (cb.accessToken && cb.refreshToken) {
        const { error: setErr } = await supabase.auth.setSession({ access_token: cb.accessToken, refresh_token: cb.refreshToken });
        return { error: setErr ? friendlyAuthError(setErr) : null };
      }
      return { error: `${name} didn't finish signing you in. Please try again.` };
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
      authError,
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
