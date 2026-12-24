import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextMinimized } from './tabBarScroll.ts';

test('tab bar shrinks scrolling down and comes back scrolling up', () => {
  assert.equal(nextMinimized(false, 100, 140), true);
  assert.equal(nextMinimized(true, 300, 250), false);
});

test('small moves keep the tab bar as it is', () => {
  assert.equal(nextMinimized(true, 200, 203), true);
  assert.equal(nextMinimized(false, 200, 197), false);
});

test('the tab bar is always full near the top', () => {
  assert.equal(nextMinimized(true, 60, 10), false);
  assert.equal(nextMinimized(true, 0, 20), false);
});
