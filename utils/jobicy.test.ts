/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildJobicyUrl, decodeEntities, formatSalary, htmlToText, isJobicyId, mapJobicyJob, type JobicyResponse } from './jobicy.ts';

const sample: JobicyResponse = JSON.parse(
  readFileSync(new URL('./__fixtures__/jobicy-sample.json', import.meta.url), 'utf8'),
);

test('buildJobicyUrl: defaults, query, level, geo, cursor', () => {
  assert.equal(buildJobicyUrl({}), 'https://jobicy.com/api/jobs?count=50');
  assert.equal(buildJobicyUrl({ query: '  react   native ' }), 'https://jobicy.com/api/jobs?count=50&tag=react%20native');
  assert.equal(buildJobicyUrl({ level: 'Entry' }), 'https://jobicy.com/api/jobs?count=50&level=entry-level%2Cjunior');
  assert.equal(buildJobicyUrl({ geo: 'anywhere' }), 'https://jobicy.com/api/jobs?count=50&geo=anywhere');
  assert.equal(buildJobicyUrl({ geo: 'all' }), 'https://jobicy.com/api/jobs?count=50');
  assert.equal(buildJobicyUrl({ cursor: 'a b' }), 'https://jobicy.com/api/jobs?count=50&cursor=a%20b');
});

test('buildJobicyUrl: one-character query is not sent; long query is cut to 140', () => {
  assert.equal(buildJobicyUrl({ query: 'a' }), null);
  const url = buildJobicyUrl({ query: 'x'.repeat(200) })!;
  assert.equal(decodeURIComponent(url.split('tag=')[1]).length, 140);
});

test('buildJobicyUrl: commas and ampersands in the query are encoded', () => {
  assert.equal(buildJobicyUrl({ query: 'sales & ops' }), 'https://jobicy.com/api/jobs?count=50&tag=sales%20%26%20ops');
});

test('buildJobicyUrl: count is clamped to 1..100', () => {
  assert.match(buildJobicyUrl({ count: 500 })!, /count=100/);
  assert.match(buildJobicyUrl({ count: 0 })!, /count=1(&|$)/);
});

test('decodeEntities and htmlToText', () => {
  assert.equal(decodeEntities('Tom &amp; Jerry&hellip; &#8217;s &#x41;'), 'Tom & Jerry… ’s A');
  assert.equal(decodeEntities('&unknown;'), '&unknown;');
  assert.equal(
    htmlToText('<p>Hello <strong>world</strong></p><ul><li>One</li><li>Two</li></ul><script>x()</script>'),
    'Hello world\n\n• One\n• Two',
  );
  assert.equal(htmlToText(''), '');
});

test('formatSalary', () => {
  assert.equal(formatSalary({ salaryMin: 71000, salaryMax: 71000, salaryCurrency: 'USD', salaryPeriod: 'yearly' }), 'USD 71k/year');
  assert.equal(formatSalary({ salaryMin: 125000, salaryMax: 250000, salaryCurrency: 'USD', salaryPeriod: 'yearly' }), 'USD 125k – 250k/year');
  assert.equal(formatSalary({ salaryMin: 45.5, salaryMax: 60, salaryCurrency: 'EUR', salaryPeriod: 'hourly' }), 'EUR 45.5 – 60/hour');
  assert.equal(formatSalary({ salaryMin: 1500, salaryMax: null, salaryCurrency: null, salaryPeriod: null }), '1.5k');
  assert.equal(formatSalary({ salaryMin: null, salaryMax: null }), undefined);
  assert.equal(formatSalary({ salaryMin: 0, salaryMax: 0 }), undefined);
});

test('mapJobicyJob on a real API response', () => {
  const raw = sample.jobs![0];
  const job = mapJobicyJob(raw, new Date('2026-12-11T06:35:18+00:00'));
  assert.equal(job.id, 'jobicy-168424');
  assert.ok(isJobicyId(job.id));
  assert.equal(job.platform, 'Jobicy');
  assert.equal(job.title, 'Senior Salesforce Administrator');
  assert.equal(job.company, 'brightwheel');
  assert.equal(job.location, 'Remote · Argentina, Brazil');
  assert.equal(job.remote, true);
  assert.equal(job.jobType, 'Full-time');
  assert.equal(job.experienceLevel, 'Senior');
  assert.equal(job.salary, 'USD 71k/year');
  assert.equal(job.url, raw.url, 'Apply must go to the original job URL');
  assert.deepEqual(job.source, { name: 'Jobicy', url: raw.url });
  assert.equal(job.postedAt, '2h ago');
  assert.ok(job.logoUrl?.startsWith('https://'));
  assert.ok(!job.description.includes('&hellip;') && !job.description.includes('<'));
  assert.ok(job.fullText && !job.fullText.includes('<'));
});

test('mapJobicyJob fills gaps in sparse listings', () => {
  const job = mapJobicyJob({ id: 1, url: 'https://jobicy.com/jobs/1', jobTitle: 'Dev', companyName: 'Co' });
  assert.equal(job.location, 'Remote');
  assert.equal(job.jobType, 'Full-time');
  assert.equal(job.experienceLevel, 'Mid');
  assert.equal(job.salary, undefined);
  assert.deepEqual(job.tags, []);
  assert.equal(job.postedAt, '');
  assert.equal(job.logoUrl, undefined);
});

test('mapJobicyJob maps every level and type slug', () => {
  const lv = (s: string) => mapJobicyJob({ id: 1, url: 'u', jobTitle: 't', companyName: 'c', jobLevelSlugs: [s] }).experienceLevel;
  assert.equal(lv('entry-level'), 'Entry');
  assert.equal(lv('junior'), 'Entry');
  assert.equal(lv('midweight'), 'Mid');
  assert.equal(lv('senior'), 'Senior');
  assert.equal(lv('director'), 'Lead');
  const ty = (s: string) => mapJobicyJob({ id: 1, url: 'u', jobTitle: 't', companyName: 'c', jobTypeSlugs: [s] }).jobType;
  assert.equal(ty('part-time'), 'Part-time');
  assert.equal(ty('contract'), 'Contract');
  assert.equal(ty('internship'), 'Internship');
  assert.equal(ty('full-time'), 'Full-time');
});
