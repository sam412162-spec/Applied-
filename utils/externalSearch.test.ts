import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXTERNAL_SITES } from './externalSearch.ts';

function urlFor(key: string) {
  const site = EXTERNAL_SITES.find(s => s.key === key);
  assert.ok(site, `missing site ${key}`);
  return site!;
}

test('LinkedIn encodes keywords, location, remote and job-type filters', () => {
  const url = urlFor('linkedin').buildUrl({ query: 'sales rep', location: 'Cape Town', filters: ['remote', 'contract'] });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('keywords'), 'sales rep');
  assert.equal(parsed.searchParams.get('location'), 'Cape Town');
  assert.equal(parsed.searchParams.get('f_WT'), '2');
  assert.equal(parsed.searchParams.get('f_JT'), 'C');
});

test('LinkedIn omits f_JT and f_WT when no matching filters are picked', () => {
  const url = urlFor('linkedin').buildUrl({ query: 'teacher', location: '', filters: [] });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.has('f_JT'), false);
  assert.equal(parsed.searchParams.has('f_WT'), false);
});

test('Indeed and Careers24 fold filters into the keyword query', () => {
  const indeed = urlFor('indeed').buildUrl({ query: 'nurse', location: 'Durban', filters: ['partTime'] });
  assert.match(indeed, /q=nurse\+part\+time/);
  assert.match(indeed, /l=Durban/);

  const careers24 = urlFor('careers24').buildUrl({ query: 'teacher', location: 'Pretoria', filters: ['permanent'] });
  assert.match(careers24, /q=teacher\+permanent/);
});

test('every site produces a well-formed https URL', () => {
  for (const site of EXTERNAL_SITES) {
    const url = site.buildUrl({ query: 'driver', location: 'Johannesburg', filters: ['shortTerm'] });
    const parsed = new URL(url);
    assert.equal(parsed.protocol, 'https:');
  }
});
