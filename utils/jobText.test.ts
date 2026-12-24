import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJobAd } from './jobText.ts';

// Text as a phone screenshot of a recruiter's page reads, clock and logo included.
const AD = `15:27
BLUE
RECRUITING
Remote International
Full Time
Staff Accountant (Monthly Accounting)
Remote, South Africa R360k p/a
A growing AI business automating accounting work. Our client is an international technology company.
To apply, contact Raeesa Soondka (Recruitment Consultant) at raeesa@example.co.za.
Apply now
Show less`;

test('a job ad gives its title, contact person and email', () => {
  const bits = parseJobAd(AD);
  assert.equal(bits.title, 'Staff Accountant (Monthly Accounting)');
  assert.equal(bits.email, 'raeesa@example.co.za');
  assert.equal(bits.person, 'Raeesa Soondka');
});

test('a short pasted ad still finds a title and phone', () => {
  const bits = parseJobAd('WE ARE HIRING\nWaiter / Waitress\nSea Point restaurant needs staff. WhatsApp 072 123 4567.');
  assert.equal(bits.title, 'Waiter / Waitress');
  assert.equal(bits.phone, '072 123 4567');
});

test('no title found gives an empty title for the person to fill in', () => {
  assert.equal(parseJobAd('apply now.\nhttps://example.com').title, '');
});

test('a title that wraps onto two lines is joined', () => {
  assert.equal(parseJobAd('Full Time\nStaff Accountant (Monthly\nAccounting)\nRemote, South Africa').title, 'Staff Accountant (Monthly Accounting)');
});
