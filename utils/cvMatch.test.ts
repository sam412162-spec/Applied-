/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractSkillsFromText, jobMatchScore, SKILLS_DICTIONARY } from './cvMatch.ts';

test('SKILLS_DICTIONARY is non-empty and longest-first', () => {
  assert.ok(SKILLS_DICTIONARY.length > 10);
  for (let i = 1; i < SKILLS_DICTIONARY.length; i++) {
    assert.ok(SKILLS_DICTIONARY[i - 1].length >= SKILLS_DICTIONARY[i].length);
  }
});

test('extractSkillsFromText finds known phrases case-insensitively', () => {
  const found = extractSkillsFromText('Experienced in react native and TypeScript, plus some sql and AWS work.');
  assert.ok(found.includes('TypeScript'));
  assert.ok(found.includes('AWS'));
  assert.ok(found.some(s => /react native/i.test(s)));
});

test('extractSkillsFromText tolerates a stray space inside a skill phrase', () => {
  const found = extractSkillsFromText('Built apps with React  Native and Type Script.', ['React Native', 'TypeScript']);
  assert.ok(found.includes('React Native'));
});

test('extractSkillsFromText finds nothing for unrelated text', () => {
  const found = extractSkillsFromText('I enjoy long walks on the beach.', ['TypeScript', 'AWS']);
  assert.deepEqual(found, []);
});

test('jobMatchScore is 100 when every requirement is covered', () => {
  const score = jobMatchScore(['React Native', 'TypeScript'], ['React Native', 'TypeScript', 'Figma']);
  assert.equal(score, 100);
});

test('jobMatchScore is 0 when nothing overlaps', () => {
  const score = jobMatchScore(['React Native', 'TypeScript'], ['Figma', 'Excel']);
  assert.equal(score, 0);
});

test('jobMatchScore strips a leading "N+ years" qualifier before matching', () => {
  const score = jobMatchScore(['3+ years React Native'], ['React Native']);
  assert.equal(score, 100);
});

test('jobMatchScore is 50 for a half-matching requirement list', () => {
  const score = jobMatchScore(['React Native', 'AWS'], ['React Native']);
  assert.equal(score, 50);
});
