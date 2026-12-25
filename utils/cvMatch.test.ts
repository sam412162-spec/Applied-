import { test } from 'node:test';
import assert from 'node:assert/strict';

import { cvRoles, fitScore } from './cvMatch.ts';

test('cvRoles finds the work a CV shows, most mentioned first', () => {
  const cv = 'Experience\nWaiter, Harbour House (2023 to 2025)\nWaiter and barista at Tomo\nCashier at Spar';
  assert.deepEqual(cvRoles(cv).slice(0, 3), ['Waiter', 'Cashier', 'Barista']);
});

test('fitScore puts jobs for the same kind of work first', () => {
  const cv = { skills: [], text: 'Waiter at Harbour House for two years, serving tables' };
  const waiter = fitScore(cv, { title: 'Hotel Waiter / Waitress', tags: [], description: 'Table service' });
  const clerk = fitScore(cv, { title: 'Accounts Clerk', tags: [], description: 'Xero and Excel' });
  assert.ok(waiter !== null && waiter > 0);
  assert.equal(clerk, null);
});
