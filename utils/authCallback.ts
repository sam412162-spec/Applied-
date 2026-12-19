// Small, dependency-free helpers for the Apple / Google sign-in round trip,
// kept apart from React so they can be unit tested with node --test.

/** True for "1", "on", "true" or "yes" (any case). Anything else is off. */
export function flagOn(value: string | undefined | null): boolean {
  return /^(1|on|true|yes)$/i.test((value ?? '').trim());
}

export interface AuthCallback {
  code?: string;
  accessToken?: string;
  refreshToken?: string;
  error?: string;
}

/**
 * Reads what Supabase sends back after Apple or Google sign-in. It can arrive in
 * the query (?code=... with PKCE) or the hash (#access_token=... implicit flow),
 * and errors arrive as error / error_description in either place.
 */
export function parseAuthCallback(url: string): AuthCallback {
  const params = new URLSearchParams();
  const q = url.indexOf('?');
  const h = url.indexOf('#');
  if (q !== -1) {
    const query = url.slice(q + 1, h > q ? h : undefined);
    new URLSearchParams(query).forEach((v, k) => params.set(k, v));
  }
  if (h !== -1) {
    new URLSearchParams(url.slice(h + 1)).forEach((v, k) => params.set(k, v));
  }
  const out: AuthCallback = {};
  const err = params.get('error_description') || params.get('error');
  if (err) out.error = err.replace(/\+/g, ' ');
  const code = params.get('code');
  if (code) out.code = code;
  const at = params.get('access_token');
  const rt = params.get('refresh_token');
  if (at && rt) { out.accessToken = at; out.refreshToken = rt; }
  return out;
}

const AUTH_KEYS = ['code', 'error', 'error_code', 'error_description', 'state',
  'access_token', 'refresh_token', 'expires_at', 'expires_in', 'token_type', 'provider_token', 'provider_refresh_token', 'type'];

/** The same address with the sign-in leftovers removed, so a reload or a shared link carries no code. */
export function stripAuthParams(href: string): string {
  const u = new URL(href);
  AUTH_KEYS.forEach(k => u.searchParams.delete(k));
  if (u.hash) {
    const hp = new URLSearchParams(u.hash.slice(1));
    const had = AUTH_KEYS.some(k => hp.has(k));
    AUTH_KEYS.forEach(k => hp.delete(k));
    if (had) u.hash = hp.toString();
  }
  return u.toString().replace(/[?#]$/, '');
}

export function hasAuthParams(href: string): boolean {
  const p = parseAuthCallback(href);
  return !!(p.code || p.error || p.accessToken);
}
