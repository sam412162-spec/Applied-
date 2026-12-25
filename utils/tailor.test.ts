import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { cleanRequirement, coverLetter, inSentence, jobKeywords, letterBody, ownLetter, personFromCv, tailoredCv, termInCv, usableKeywords, whatsAppMessage } from './tailor.ts';
import { docxToText } from './cvText.ts';
import { safeFileName, textToDocx } from './docx.ts';
import { CAPE_TOWN_JOBS } from '../data/jobs.ts';

const CV = `Ayanda Mokoena
ayanda.m@example.com | 072 123 4567 | Sea Point, Cape Town

PROFILE
Friendly waitress with 3 years in busy restaurants.

EXPERIENCE
Waitress, Ocean Basket V&A Waterfront (2023 to now): table service, POS, cashing up, wine pairing.
Barista, Vida e Caffe (2021 to 2023): espresso, latte art.

EDUCATION
National Senior Certificate (Grade 12), 2020
Languages: English and isiXhosa. Driver's licence code 8.`;

const job = (id: string) => CAPE_TOWN_JOBS.find(j => j.id === id)!;

test('requirements lose filler like years and experience', () => {
  assert.equal(cleanRequirement('2+ years upmarket waitering'), 'Upmarket waitering');
  assert.equal(cleanRequirement('3–5 years accounts clerk'), 'Accounts clerk');
  assert.equal(cleanRequirement('Minimum 1 year restaurant experience'), 'Restaurant');
  assert.equal(cleanRequirement('Matric'), 'Matric');
});

test('keywords are found through synonyms and stems, not loose prefixes', () => {
  assert.equal(termInCv('Upmarket waitering', CV), true); // waitress
  assert.equal(termInCv('Matric', CV), true); // National Senior Certificate
  assert.equal(termInCv('Own transport', CV), true); // driver's licence
  assert.equal(termInCv('POS experience', CV), true);
  assert.equal(termInCv('English and Afrikaans', CV), false); // has English, not Afrikaans
  assert.equal(termInCv('Xero', CV), false);
  assert.equal(termInCv('Excel', 'Excellent people skills'), false); // short words need a whole word
  assert.equal(termInCv('Housekeeping', 'Worked as a housekeeper'), true);
});

test('job keywords come from the ad and are marked against the CV', () => {
  const kws = jobKeywords(job('gt-jp-hotel-waiter'), CV);
  const byTerm = Object.fromEntries(kws.map(k => [k.term, k.inCv]));
  assert.equal(byTerm['Upmarket waitering'], true);
  assert.equal(byTerm['Matric'], true);
  assert.equal(byTerm['SA citizen'], false);
  assert.ok(kws.length >= 4 && kws.length <= 12);
  assert.equal(new Set(kws.map(k => k.term.toLowerCase())).size, kws.length, 'no duplicates');
});

test('name, email and phone come from the top of the CV', () => {
  assert.deepEqual(personFromCv(CV), { name: 'Ayanda Mokoena', email: 'ayanda.m@example.com', phone: '072 123 4567' });
});

test('tailored CV leads with the ad keywords and keeps the original text', () => {
  const kws = jobKeywords(job('gt-jp-hotel-waiter'), CV);
  const using = usableKeywords(kws, new Set(['SA citizen']));
  assert.ok(using.includes('SA citizen'), 'confirmed keyword is used');
  const out = tailoredCv(job('gt-jp-hotel-waiter'), { name: 'Ayanda Mokoena', email: 'a@x.co.za' }, CV, using);
  assert.ok(out.startsWith('AYANDA MOKOENA\na@x.co.za'));
  const skills = out.indexOf('KEY SKILLS FOR THIS ROLE');
  assert.ok(skills > 0 && out.indexOf('• Upmarket waitering') > skills);
  assert.ok(out.includes('Waitress, Ocean Basket V&A Waterfront'), 'original CV text kept');
  assert.ok(!out.includes('• Xero'));
  assert.ok(out.includes('APPLYING FOR\nHotel Waiter / Waitress, Hospitality Hire'));
  assert.ok(!out.includes('• Point of sale'), 'POS is not listed twice');
  assert.equal(out.split('ayanda.m@example.com').length, 1, 'old contact line removed');
});

test('cover letter is addressed to the named contact and quotes the reference', () => {
  const letter = coverLetter(job('gt-ctlodge-assistant-restaurant-manager'), { name: 'Ayanda Mokoena', phone: '072 123 4567' }, ['Restaurant management', 'Matric'], new Date(2026, 11, 17));
  assert.match(letter, /^Ayanda Mokoena\n072 123 4567\n\n17 December 2026\n\nCindi Onia\nCape Town Lodge Hotel\ngm@capetownlodge.co.za\n\nRe: Application for Assistant Restaurant Manager\n\nDear Cindi,/);
  assert.match(letter, /Gumtree/);
  assert.match(letter, /I meet what your ad asks for: restaurant management and matric\./);
  assert.match(letter, /position at Cape Town Lodge Hotel, which I saw/);
  const ref = coverLetter(job('c24-wcp-bookkeeper'), { name: 'A B' }, [], new Date(2026, 11, 17));
  assert.match(ref, /Dear Hiring Manager,/);
  assert.match(ref, /\(ref CPT001490\/JA\)/);
  assert.doesNotMatch(ref, /I meet what/);
  assert.match(ref, /position at West Coast Personnel,/);
});

test('proper nouns keep their capitals mid-sentence', () => {
  assert.equal(inSentence('Xero'), 'Xero');
  assert.equal(inSentence('English and Afrikaans'), 'English and Afrikaans');
  assert.equal(inSentence('Own transport'), 'own transport');
  assert.equal(inSentence('POS experience'), 'POS experience');
  assert.match(whatsAppMessage(job('gt-royal-cleaning-bantry-bay'), { name: 'Ayanda' }, ['Cleaning']), /I have cleaning\. Can I send you my CV here\?$/);
});

test('Word file opens and holds the text', () => {
  const bytes = textToDocx('AYANDA MOKOENA\nKEY SKILLS\n• Waitering\nA & B <ok>', { title: true });
  const files = unzipSync(bytes);
  assert.ok(files['word/document.xml'] && files['[Content_Types].xml'] && files['_rels/.rels']);
  assert.match(strFromU8(files['word/document.xml']), /A &amp; B &lt;ok&gt;/);
  assert.equal(docxToText(bytes).trim(), 'AYANDA MOKOENA\nKEY SKILLS\n• Waitering\nA & B <ok>');
  assert.equal(safeFileName('CV: Waiter/Waitress @ Tomo'), 'CV Waiter Waitress Tomo');
});

const MY_LETTER = `Ayanda Mokoena
072 123 4567

3 March 2026

Dear Sir or Madam,

Re: Waitress position

I have three years of table service in busy Cape Town restaurants and I love working with people.

Kind regards,
Ayanda Mokoena`;

test('own letter keeps the person\'s words and sign-off, with a new greeting and Re line', () => {
  assert.equal(
    letterBody(MY_LETTER),
    'I have three years of table service in busy Cape Town restaurants and I love working with people.\n\nKind regards,\nAyanda Mokoena',
  );
  const out = ownLetter(
    { title: 'Waiter', ref: 'W12', contact: { person: 'Ms Jacobs' } },
    { name: 'Ayanda Mokoena', email: 'ayanda.m@example.com' },
    MY_LETTER,
    new Date(2026, 11, 24),
  );
  assert.match(out, /^Ayanda Mokoena\nayanda\.m@example\.com\n\n24 December 2026\n\nMs Jacobs\n\nRe: Application for Waiter \(ref W12\)\n\nDear Ms Jacobs,\n\nI have three years/);
  assert.ok(!out.includes('Sir or Madam'));
  assert.ok(!out.includes('Waitress position'));
  assert.ok(out.endsWith('Kind regards,\nAyanda Mokoena'));
});

test('a letter with no greeting is used whole', () => {
  assert.equal(letterBody('I would like to apply.\n\nThanks,\nSam'), 'I would like to apply.\n\nThanks,\nSam');
});
