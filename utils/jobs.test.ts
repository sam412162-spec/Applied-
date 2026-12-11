/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Job } from '../data/jobs';
import { filterJobs, greetingFor, initialOf, mapDbJob, plural, timeAgo } from './jobs.ts';

const job = (over: Partial<Job>): Job => ({
  id: 'x',
  platform: 'Indeed',
  title: 'Developer',
  company: 'Acme',
  location: 'Cape Town, SA',
  remote: false,
  jobType: 'Full-time',
  experienceLevel: 'Mid',
  description: 'Build things',
  requirements: [],
  tags: [],
  url: 'https://example.com',
  postedAt: '',
  logo: '💼',
  ...over,
});

const JOBS: Job[] = [
  job({ id: 'a', title: 'React Native Dev', tags: ['Expo'], location: 'Cape Town, SA' }),
  job({ id: 'b', title: 'Designer', company: 'Studio', location: 'Remote', remote: true, jobType: 'Contract', experienceLevel: 'Senior' }),
  job({ id: 'c', title: 'Analyst', location: 'Durban, SA', platform: 'LinkedIn', description: 'Python and SQL', experienceLevel: 'Entry' }),
];

const ids = (js: Job[]) => js.map(j => j.id);

test('no filters returns everything', () => {
  assert.deepEqual(ids(filterJobs(JOBS, {})), ['a', 'b', 'c']);
});

test('query matches title, company and tags, case insensitive, trimmed', () => {
  assert.deepEqual(ids(filterJobs(JOBS, { query: '  REACT ' })), ['a']);
  assert.deepEqual(ids(filterJobs(JOBS, { query: 'studio' })), ['b']);
  assert.deepEqual(ids(filterJobs(JOBS, { query: 'expo' })), ['a']);
});

test('description only searched when asked', () => {
  assert.deepEqual(ids(filterJobs(JOBS, { query: 'python' })), []);
  assert.deepEqual(ids(filterJobs(JOBS, { query: 'python', searchDescription: true })), ['c']);
});

test('special characters in query do not throw', () => {
  assert.deepEqual(ids(filterJobs(JOBS, { query: '%,()*.' })), []);
});

test('platform, type, level and remote filters combine', () => {
  assert.deepEqual(ids(filterJobs(JOBS, { platform: 'LinkedIn' })), ['c']);
  assert.deepEqual(ids(filterJobs(JOBS, { jobType: 'Contract' })), ['b']);
  assert.deepEqual(ids(filterJobs(JOBS, { level: 'Entry' })), ['c']);
  assert.deepEqual(ids(filterJobs(JOBS, { remoteOnly: true })), ['b']);
  assert.deepEqual(ids(filterJobs(JOBS, { remoteOnly: true, level: 'Entry' })), []);
});

test('location filter: city substring and Remote', () => {
  assert.deepEqual(ids(filterJobs(JOBS, { location: 'Durban' })), ['c']);
  assert.deepEqual(ids(filterJobs(JOBS, { location: 'Remote' })), ['b']);
  assert.deepEqual(ids(filterJobs(JOBS, { location: '' })), ['a', 'b', 'c']);
});

test('empty list stays empty', () => {
  assert.deepEqual(filterJobs([], { query: 'a' }), []);
});

test('timeAgo boundaries', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  assert.equal(timeAgo('2026-01-10T11:59:30Z', now), 'just now');
  assert.equal(timeAgo('2026-01-10T11:59:00Z', now), '1m ago');
  assert.equal(timeAgo('2026-01-10T11:00:01Z', now), '59m ago');
  assert.equal(timeAgo('2026-01-10T11:00:00Z', now), '1h ago');
  assert.equal(timeAgo('2026-01-09T12:00:01Z', now), '23h ago');
  assert.equal(timeAgo('2026-01-09T12:00:00Z', now), '1d ago');
  assert.equal(timeAgo('2026-01-03T12:00:00Z', now), '1w ago');
  assert.equal(timeAgo('not a date', now), '');
});

test('mapDbJob maps fields and fills defaults', () => {
  const j = mapDbJob(
    {
      id: 'uuid-1', platform: 'Indeed', title: 'T', company: 'C', location: 'L', remote: true,
      job_type: 'Full-time', experience_level: 'Mid', description: 'D',
      requirements: null as unknown as string[], tags: null as unknown as string[],
      url: 'https://x', logo: '', posted_at: '2026-01-10T10:00:00Z',
    },
    new Date('2026-01-10T12:00:00Z'),
  );
  assert.equal(j.id, 'uuid-1');
  assert.equal(j.jobType, 'Full-time');
  assert.equal(j.experienceLevel, 'Mid');
  assert.deepEqual(j.tags, []);
  assert.deepEqual(j.requirements, []);
  assert.equal(j.logo, '💼');
  assert.equal(j.postedAt, '2h ago');
  assert.equal(j.salary, undefined);
});

test('greetingFor covers the day', () => {
  assert.equal(greetingFor(0), 'Good evening');
  assert.equal(greetingFor(5), 'Good morning');
  assert.equal(greetingFor(11), 'Good morning');
  assert.equal(greetingFor(12), 'Good afternoon');
  assert.equal(greetingFor(16), 'Good afternoon');
  assert.equal(greetingFor(17), 'Good evening');
  assert.equal(greetingFor(23), 'Good evening');
});

test('initialOf and plural', () => {
  assert.equal(initialOf('  thabo '), 'T');
  assert.equal(initialOf(''), 'A');
  assert.equal(initialOf(undefined, 'J'), 'J');
  assert.equal(plural(1, 'job'), '1 job');
  assert.equal(plural(0, 'job'), '0 jobs');
  assert.equal(plural(2, 'job'), '2 jobs');
});
