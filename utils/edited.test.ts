import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editedCv, editedLetter, tidyWriting } from './tailor.ts';

test('tidyWriting fixes spacing, bullets and a lone i without changing words', () => {
  assert.equal(
    tidyWriting('i  worked   at the till .\n\n\n\n- served customers\n* handled cash , daily'),
    'I worked at the till.\n\n• Served customers\n• Handled cash, daily',
  );
});

test('editedCv puts the name, contact line and skills on top and keeps the CV body', () => {
  const cv = 'Thandi Mokoena\nthandi@example.com\n072 123 4567\n\nexperience\n- cashier at a supermarket, using Excel for stock';
  const out = editedCv({ name: 'Thandi Mokoena', email: 'thandi@example.com', phone: '072 123 4567' }, cv);
  assert.match(out, /^THANDI MOKOENA\nthandi@example.com {2}\| {2}072 123 4567\n/);
  assert.match(out, /KEY SKILLS\n• /);
  assert.match(out, /Experience\n• Cashier at a supermarket, using Excel for stock$/);
});

test('editedLetter keeps their greeting and words, and adds a sign-off only when missing', () => {
  const now = new Date(2026, 11, 25);
  const out = editedLetter({ name: 'Thandi Mokoena' }, 'dear Ms Smith\ni would like to apply for the cashier job.', now);
  assert.equal(out, 'Thandi Mokoena\n\n25 December 2026\n\nDear Ms Smith,\n\nI would like to apply for the cashier job.\n\nKind regards,\nThandi Mokoena');
  const signed = editedLetter({ name: 'Thandi' }, 'Dear Sir\nThank you.\nKind regards\nThandi', now);
  assert.equal(signed.match(/Kind regards/g)?.length, 1);
});
