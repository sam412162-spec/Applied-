import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayHost, isDeepLink, mailtoHref, telHref, toWhatsAppNumber, whatsAppHref } from './contact.ts';
import { CAPE_TOWN_JOBS } from '../data/jobs.ts';

test('SA mobile numbers become wa.me numbers', () => {
  assert.equal(toWhatsAppNumber('072 2777 004'), '27722777004');
  assert.equal(toWhatsAppNumber('0752958162'), '27752958162');
  assert.equal(toWhatsAppNumber('+27 69 067 3324'), '27690673324');
  assert.equal(toWhatsAppNumber('021 555 1234'), null); // landline, no WhatsApp link
});

test('tel, mailto and WhatsApp links', () => {
  assert.equal(telHref('072 2777 004'), 'tel:0722777004');
  assert.equal(mailtoHref('hr@x.co.za', 'Application: Waiter'), 'mailto:hr@x.co.za?subject=Application%3A%20Waiter');
  assert.equal(whatsAppHref('021 555 1234', 'hi'), null);
  assert.match(whatsAppHref('0752958162', 'Hi')!, /^https:\/\/wa\.me\/27752958162\?text=Hi$/);
  assert.equal(displayHost('https://www.statusstaffing.com/'), 'statusstaffing.com');
});

test('home pages are not deep links', () => {
  assert.equal(isDeepLink('https://reddit.com'), false);
  assert.equal(isDeepLink('https://www.linkedin.com/jobs'), false);
  assert.equal(isDeepLink('https://www.careers24.com/jobs/adverts/2403323-accounts-clerk-durbanville/'), true);
});

test('every bundled listing opens its own ad', () => {
  const ids = new Set<string>();
  for (const job of CAPE_TOWN_JOBS) {
    assert.ok(isDeepLink(job.url), `${job.id} links to a home page: ${job.url}`);
    const host = new URL(job.url).hostname;
    if (job.platform === 'Gumtree') assert.equal(host, 'www.gumtree.co.za', job.id);
    if (job.platform === 'Careers24') assert.equal(host, 'www.careers24.com', job.id);
    assert.ok(!ids.has(job.id), `duplicate id ${job.id}`);
    ids.add(job.id);
    assert.match(job.postedOn ?? '', /^\d{4}-\d{2}-\d{2}$/, `${job.id} needs a post date`);
    assert.ok(job.contact?.howToApply, `${job.id} needs how-to-apply text`);
  }
});
