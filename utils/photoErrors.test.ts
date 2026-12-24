import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoErrorMessage, READER_OFF } from './photoErrors.ts';

test('no answer from the reader says it is not switched on, unless the phone is offline', () => {
  assert.equal(photoErrorMessage(null, false), READER_OFF);
  assert.match(photoErrorMessage(null, true), /offline/);
});

test('a reader that is missing or broken says it is not switched on', () => {
  for (const s of [404, 401, 403, 500, 503]) assert.equal(photoErrorMessage(s, false), READER_OFF);
});

test('a picture that is not a CV points job ads to Add a job', () => {
  assert.match(photoErrorMessage(422, false), /Add a job in the Saved tab/);
  assert.match(photoErrorMessage(422, false, 'job ad'), /doesn't look like a job ad/);
});
