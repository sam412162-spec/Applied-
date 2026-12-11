/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { CvReadError, extractCvText, sniffFormat } from './cvText.ts';
import { findSkills, matchJob, suggestedSearches } from './cvMatch.ts';

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url)));

const EXPECTED_LINES = [
  'Thandi Test',
  'Junior Software Developer | Cape Town, South Africa',
  'JavaScript, TypeScript, React, React Native, Node.js, SQL, PostgreSQL, Git, REST APIs, Figma,',
  'React and Supabase; wrote Python scripts for data cleaning; worked with AWS and Docker.',
  'Education: BSc Computer Science, Café Résumé University',
];

test('reads a PDF exported by Microsoft Word (Identity-H fonts, per-glyph placement)', () => {
  const text = extractCvText(fixture('test-cv.pdf'), 'test-cv.pdf');
  for (const line of EXPECTED_LINES) assert.ok(text.includes(line), `missing: ${line}\n---\n${text}`);
});

test('reads a PDF printed by Chrome', () => {
  const text = extractCvText(fixture('chrome-cv.pdf'), 'cv.pdf');
  assert.ok(text.includes('Customer support, Zendesk, Salesforce, HubSpot'), text);
  assert.ok(text.includes('Naïve résumé test.'), text);
});

test('reads a Word .docx file', () => {
  const text = extractCvText(fixture('test-cv.docx'), 'test-cv.docx');
  assert.ok(text.startsWith('Thandi Test\nJunior Software Developer'), text);
  assert.ok(text.includes('Café Résumé University'));
});

test('docx: tabs, line breaks and entities', () => {
  const xml = '<w:document><w:body><w:p><w:r><w:t>A&amp;B</w:t><w:tab/><w:t>C</w:t><w:br/><w:t>D</w:t></w:r></w:p><w:p><w:r><w:t>E</w:t></w:r></w:p></w:body></w:document>';
  const zip = zipSync({ 'word/document.xml': strToU8(xml) });
  assert.equal(extractCvText(zip, 'x.docx'), 'A&B C\nD\nE');
});

test('rejects unsupported and broken files with a clear message', () => {
  assert.throws(() => extractCvText(strToU8('hello'), 'cv.doc'), (e: Error) => e instanceof CvReadError && /\.docx/.test(e.message));
  assert.throws(() => extractCvText(strToU8('hello'), 'photo.jpg'), CvReadError);
  assert.throws(() => extractCvText(zipSync({ 'a.txt': strToU8('x') }), 'x.docx'), CvReadError);
  assert.equal(sniffFormat(strToU8('%PDF-1.7'), 'anything'), 'pdf');
  assert.equal(extractCvText(strToU8('  Plain  text CV '), 'cv.txt'), 'Plain text CV');
});

test('findSkills: aliases, symbols and word edges', () => {
  assert.deepEqual(findSkills('Built apps in React Native and Node.js; C++ and C# too'), ['React', 'React Native', 'Node.js', 'C#', 'C++']);
  assert.deepEqual(findSkills('Worked at a restaurant in Javanese village'), []);
  assert.deepEqual(findSkills('Strong in ReactJS. Used postgres daily.'), ['React', 'PostgreSQL']);
  assert.deepEqual(findSkills(''), []);
});

test('skills found in the test CV', () => {
  const skills = findSkills(extractCvText(fixture('test-cv.pdf'), 'cv.pdf'));
  for (const s of ['JavaScript', 'TypeScript', 'React', 'React Native', 'Node.js', 'Python', 'SQL', 'PostgreSQL', 'REST APIs', 'AWS', 'Docker', 'Git', 'Supabase', 'Figma', 'Agile', 'Customer support']) {
    assert.ok(skills.includes(s), `expected ${s} in ${skills.join(', ')}`);
  }
});

test('matchJob scores coverage and lists gaps', () => {
  const cv = ['React', 'TypeScript', 'Node.js', 'SQL'];
  const strong = matchJob(cv, { title: 'React Developer', tags: [], description: 'React, TypeScript, Node.js and SQL.' })!;
  assert.equal(strong.score, 100);
  assert.deepEqual(strong.missing, []);
  const partial = matchJob(cv, { title: 'Backend Engineer', tags: [], description: 'Python, Django, PostgreSQL, Docker, AWS and SQL.' })!;
  assert.equal(partial.score, 17); // 1 of 6
  assert.deepEqual(partial.matched, ['SQL']);
  assert.deepEqual(partial.missing, ['Python', 'Django', 'PostgreSQL', 'AWS', 'Docker']);
  assert.equal(matchJob(cv, { title: 'Chef', tags: [], description: 'Cook great food.' }), null);
  assert.equal(matchJob([], { title: 'React Developer', tags: [], description: '' }), null);
});

test('suggestedSearches puts specific skills before generic ones', () => {
  assert.deepEqual(suggestedSearches(['Git', 'React', 'Agile', 'Python'], 3), ['React', 'Python', 'Git']);
});
