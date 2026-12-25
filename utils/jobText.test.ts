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

import { cleanAdText, looksLikeJobAd, orderAdParts } from './jobText.ts';

const TOP = 'RECRUITING\nRemote International Full Time\nStaff Accountant (Monthly Accounting)\nRemote, South Africa R360k p/a\nPurpose of the role\nYou will run the monthly accounting cycle.';
const BOTTOM = 'Skills that will help\nGood Excel: lookups and pivot tables\nTo apply, contact Raeesa Soondka (Recruitment Consultant) at raeesa@bluerecruiting.co.za.\nShow less';

test('orderAdParts puts the piece with the title first, whatever order they were picked in', () => {
  assert.deepEqual(orderAdParts([BOTTOM, TOP]), [TOP, BOTTOM]);
  assert.deepEqual(orderAdParts([TOP, BOTTOM]), [TOP, BOTTOM]);
});

test('cleanAdText drops site words and logo text, and decodes entities', () => {
  const out = cleanAdText(`15:27\nBLUE\n${TOP}\nIt&#x27;s remote.\n${BOTTOM}`);
  assert.doesNotMatch(out, /Show less|^BLUE$|^RECRUITING$|15:27/m);
  assert.match(out, /It's remote\./);
  assert.match(out, /^Remote International Full Time/);
});

test('parseJobAd finds the contact, their role and the recruiter', () => {
  const bits = parseJobAd(`${TOP}\n${BOTTOM}`);
  assert.equal(bits.person, 'Raeesa Soondka');
  assert.equal(bits.personRole, 'Recruitment Consultant');
  assert.equal(bits.email, 'raeesa@bluerecruiting.co.za');
  assert.equal(bits.company, 'Blue Recruiting');
});

test('looksLikeJobAd tells an ad from a CV', () => {
  assert.equal(looksLikeJobAd(`${TOP}\nRequirements\n${BOTTOM}`), true);
  assert.equal(looksLikeJobAd('Thandi Mokoena\nCurriculum Vitae\nWork experience\nWaiter at Harbour House\nEducation\nMatric\nReferences on request'), false);
});
