import { flagOn } from '../utils/authCallback';

// Build-time settings. Expo only inlines EXPO_PUBLIC_* values when they are read
// as `process.env.EXPO_PUBLIC_NAME` literally, so keep each one spelled out.
// The web tester link gets them from the repo's Actions variables (see
// .github/workflows/publish-test-version.yml); Expo Go updates get them from a
// local .env or the EAS "preview" environment. See docs/SIGN-IN-SETUP.md.

// Fallbacks are the original project, so a build with no settings behaves as before.
export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://uhtgrkvbksemgnxyevsz.supabase.co';

// The publishable (anon) key is meant to be public; row level security protects the data.
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_zJ3xSOd6nzdxhGb6NIQTxQ__dPC_Vg4';

// Switch a provider on only after it is enabled in Supabase (Authentication > Sign In / Providers).
export const AUTH_GOOGLE = flagOn(process.env.EXPO_PUBLIC_AUTH_GOOGLE);
export const AUTH_APPLE = flagOn(process.env.EXPO_PUBLIC_AUTH_APPLE);
