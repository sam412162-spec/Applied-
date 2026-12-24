import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanReadText, decodeEntities } from './ocrClean.ts';

// What the on-phone reader made of a recruiter's page screenshot (shortened).
const RAW = `15:27 EBM » a= @
RECRUITING =
Remote International Full Time
Staff Accountant (Monthly
Accounting)
© Remote, South Africa R360k p/a
A growing Al business automating
accounting work Our client is an
international technology company.
An Al partner reviews
I oO <`;

test('junk from icons and the status bar is dropped, wrapped lines are joined', () => {
  const out = cleanReadText(RAW);
  assert.ok(!out.includes('EBM'));
  assert.ok(!out.includes('I oO'));
  assert.ok(out.includes('Staff Accountant (Monthly Accounting)'));
  assert.ok(out.includes('A growing AI business automating accounting work Our client is an international technology company.'));
  assert.ok(out.startsWith('RECRUITING') || out.startsWith('Remote'));
});

test('website entities are turned back into letters', () => {
  assert.equal(decodeEntities('doesn&#x27;t balance &amp; more'), "doesn't balance & more");
});
