import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flagOn, hasAuthParams, parseAuthCallback, stripAuthParams } from './authCallback.ts';

test('flags are off unless clearly switched on', () => {
  for (const v of ['1', 'on', 'ON', 'true', 'yes', ' on ']) assert.equal(flagOn(v), true, v);
  for (const v of ['', '0', 'off', 'false', 'no', undefined, null, 'maybe']) assert.equal(flagOn(v), false, String(v));
});

test('reads a PKCE code from the query', () => {
  assert.deepEqual(parseAuthCallback('https://sam412162-spec.github.io/Applied-/?code=abc123'), { code: 'abc123' });
});

test('reads implicit-flow tokens from the hash', () => {
  const p = parseAuthCallback('exp://192.168.1.5:8081/--/auth-callback#access_token=AT&refresh_token=RT&expires_in=3600');
  assert.equal(p.accessToken, 'AT');
  assert.equal(p.refreshToken, 'RT');
  assert.equal(p.code, undefined);
});

test('reads the error Supabase sends when a provider is not enabled', () => {
  const p = parseAuthCallback('https://x.io/Applied-/?error=validation_failed&error_description=Unsupported+provider%3A+provider+is+not+enabled');
  assert.equal(p.error, 'Unsupported provider: provider is not enabled');
});

test('strips sign-in leftovers and keeps the rest', () => {
  assert.equal(stripAuthParams('https://x.io/Applied-/?code=abc'), 'https://x.io/Applied-/');
  assert.equal(stripAuthParams('https://x.io/Applied-/?tab=saved&code=abc'), 'https://x.io/Applied-/?tab=saved');
  assert.equal(stripAuthParams('https://x.io/Applied-/#access_token=a&refresh_token=b'), 'https://x.io/Applied-/');
  assert.equal(stripAuthParams('https://x.io/Applied-/#section'), 'https://x.io/Applied-/#section');
  assert.equal(hasAuthParams('https://x.io/Applied-/'), false);
  assert.equal(hasAuthParams('https://x.io/Applied-/?code=abc'), true);
});
