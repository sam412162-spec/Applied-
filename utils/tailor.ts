import type { Job } from '../data/jobs';
import { findSkills } from './cvMatch.ts';
import { shortDate } from './jobs.ts';

// Tailors a CV and writes a cover letter for one job, on the device.
//
// The job ad's keywords (its requirements, tags and the skills it names) are
// checked against the CV text. Keywords the CV already shows, plus any the
// person confirms they have, go to the top of the CV in the ad's own wording,
// which is what recruiters and screening software look for. Nothing is
// invented: a keyword the CV doesn't show only goes in once the person says
// it is true.

export interface Keyword {
  /** The ad's wording, e.g. "Upmarket waitering" or "Xero". */
  term: string;
  /** Found in the CV text. */
  inCv: boolean;
}

export interface Person {
  name: string;
  email?: string;
  phone?: string;
  location?: string;
}

const STOP = new Set([
  'a', 'an', 'and', 'or', 'the', 'of', 'in', 'to', 'for', 'with', 'on', 'at', 'as', 'is', 'be', 'by', 'from',
  'must', 'have', 'has', 'your', 'you', 'year', 'years', 'yr', 'yrs', 'experience', 'experienced', 'minimum',
  'min', 'least', 'plus', 'good', 'strong', 'excellent', 'ability', 'able', 'preferred', 'advantage',
  'advantageous', 'essential', 'required', 'recent', 'previous', 'proven', 'knowledge', 'skills', 'skill',
  'etc', 'into', 'within', 'near', 'busy', 'upmarket', 'similar', 'role', 'work', 'working', 'environment',
  'high', 'level', 'some', 'any', 'all', 'other', 'them', 'their', 'very', 'well', 'also', 'an', 'will',
]);

// Words that mean the same thing on a South African CV.
const SYNONYMS: Record<string, string[]> = {
  matric: ['matric', 'grade 12', 'national senior certificate', 'nsc'],
  transport: ['transport', 'licence', 'license', 'own car', 'own vehicle', 'code 8', 'code b', 'code 10'],
  licence: ['licence', 'license', 'code 8', 'code b', 'code 10'],
  waitering: ['waiter', 'waitress', 'waitering', 'waitron', 'waitressing'],
  waiter: ['waiter', 'waitress', 'waitering', 'waitron', 'waitressing'],
  barista: ['barista', 'latte', 'espresso', 'coffee'],
  pos: ['pos', 'point of sale', 'till'],
  references: ['references', 'referees', 'reference'],
  cleaner: ['cleaner', 'cleaning'],
  cleaning: ['cleaner', 'cleaning'],
  bookkeeping: ['bookkeeping', 'bookkeeper'],
  english: ['english'],
  afrikaans: ['afrikaans'],
};

const words = (text: string) => text.toLowerCase().match(/[a-z0-9+#&]+/g) ?? [];

/** Significant words of a keyword, without filler like "years" or "experience". */
export function keyTokens(term: string): string[] {
  return words(term).filter(w => !STOP.has(w) && !/^\d+$/.test(w) && w.length >= 2);
}

/** Whether one significant word shows up in the CV. Short words must match a whole word. */
function tokenInCv(token: string, cvWords: Set<string>, cvLower: string): boolean {
  const alts = SYNONYMS[token] ?? [token];
  return alts.some(alt => {
    if (alt.includes(' ')) return cvLower.includes(alt);
    if (alt.length <= 5) return cvWords.has(alt);
    // Longer words: a shared stem counts, so "housekeeping" finds "housekeeper".
    const stem = alt.slice(0, Math.max(5, alt.length - 3));
    for (const w of cvWords) if (w.startsWith(stem)) return true;
    return false;
  });
}

/** Whether the CV shows a keyword. "A and B" needs both, "A, B or C" any one, otherwise half the words. */
export function termInCv(term: string, cvText: string): boolean {
  const tokens = keyTokens(term);
  if (tokens.length === 0) return false;
  const cvLower = cvText.toLowerCase();
  const cvWords = new Set(words(cvText));
  const hits = tokens.filter(t => tokenInCv(t, cvWords, cvLower)).length;
  const lower = term.toLowerCase();
  if (/\band\b/.test(lower) && !/,|\bor\b/.test(lower)) return hits === tokens.length;
  if (/\bor\b|,/.test(lower)) return hits >= 1;
  return hits >= Math.ceil(tokens.length / 2);
}

/** Turn "2+ years upmarket waitering" into "Upmarket waitering". */
export function cleanRequirement(req: string): string {
  let t = req
    .replace(/^(minimum|at least|min\.?)\s+/i, '')
    .replace(/^\d+\s*(\+|[–-]\s*\d+)?\s*(years?|yrs?)('|’)?\s*(of\s+)?/i, '')
    .replace(/\s+(experience|exp\.?)$/i, '')
    .trim();
  if (!t) t = req.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const sameIdea = (a: string, b: string) => {
  const ta = keyTokens(a);
  const tb = new Set(keyTokens(b));
  return ta.length > 0 && ta.every(t => tb.has(t) || [...tb].some(x => x.slice(0, 5) === t.slice(0, 5)));
};

/** The ad's keywords, most important first, each marked as found in the CV or not. */
export function jobKeywords(job: Pick<Job, 'title' | 'requirements' | 'tags' | 'description'>, cvText: string, max = 12): Keyword[] {
  const terms: string[] = [];
  const add = (t: string) => {
    const term = t.trim();
    if (!term || keyTokens(term).length === 0) return;
    if (terms.some(x => sameIdea(term, x) || sameIdea(x, term))) return;
    terms.push(term);
  };
  job.requirements.forEach(r => add(cleanRequirement(r)));
  findSkills([job.title, job.description].join('\n')).forEach(add);
  job.tags.forEach(add);
  return terms.slice(0, max).map(term => ({ term, inCv: termInCv(term, cvText) }));
}

/** Email, phone and name read from the top of a CV. */
export function personFromCv(cvText: string): { name?: string; email?: string; phone?: string } {
  const email = cvText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = cvText.match(/(?:\+27|0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{4}/)?.[0]?.trim();
  const name = cvText
    .split('\n')
    .slice(0, 6)
    .map(l => l.trim())
    .find(l => /^[A-Z][A-Za-z'’-]+(\s+[A-Z][A-Za-z'’-]+){1,3}$/.test(l) && !/curriculum|vitae|resume|profile/i.test(l));
  return { name, email, phone };
}

// Words that keep their capital letter in the middle of a sentence.
const PROPER = new Set(['english', 'afrikaans', 'isixhosa', 'xhosa', 'isizulu', 'zulu', 'xero', 'excel', 'word',
  'outlook', 'ms', 'microsoft', 'sage', 'pastel', 'pos', 'sa', 'south', 'cape', 'police', 'iso']);

/** "Upmarket waitering" -> "upmarket waitering", but "Xero" and "English and Afrikaans" stay. */
export function inSentence(term: string): string {
  const first = term.split(/\s+/)[0];
  if (PROPER.has(first.toLowerCase()) || /[A-Z]/.test(first.slice(1))) return term;
  return first.charAt(0).toLowerCase() + term.slice(1);
}

const listOf = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** The keywords to use: found in the CV, plus ones the person confirmed. */
export function usableKeywords(keywords: Keyword[], confirmed: Set<string>): string[] {
  return keywords.filter(k => k.inCv || confirmed.has(k.term)).map(k => k.term);
}

/** The CV text without its own name and contact lines, which the tailored header replaces. */
export function cvBody(cvText: string, person: Pick<Person, 'name'>): string {
  const lines = cvText.trim().split('\n');
  const name = person.name.trim().toLowerCase();
  let i = 0;
  while (i < Math.min(lines.length, 5)) {
    const l = lines[i].trim();
    const isHeader = !l || l.toLowerCase() === name || /@|(?:\+27|\b0)\d{2}[\s-]?\d{3}[\s-]?\d{4}/.test(l) || /^(curriculum vitae|cv|resume)$/i.test(l);
    if (!isHeader) break;
    i++;
  }
  return lines.slice(i).join('\n').trim();
}

/** The CV with the ad's keywords up front. The person's own CV text follows unchanged. */
export function tailoredCv(job: Pick<Job, 'title' | 'company' | 'employer'>, person: Person, cvText: string, using: string[]): string {
  const contact = [person.email, person.phone, person.location].filter(Boolean).join('  |  ');
  // CV skills the ad keywords don't already cover ("Point of sale" is the same as "POS").
  const covered = new Set(findSkills(using.join('\n')));
  const cvSkills = findSkills(cvText).filter(s => !covered.has(s) && !using.some(u => sameIdea(s, u) || sameIdea(u, s)));
  const lines = [person.name.toUpperCase()];
  if (contact) lines.push(contact);
  lines.push('', 'APPLYING FOR', `${job.title}, ${job.employer ?? job.company}`);
  lines.push('', 'KEY SKILLS FOR THIS ROLE');
  [...using, ...cvSkills].slice(0, 14).forEach(s => lines.push(`• ${s}`));
  lines.push('', cvBody(cvText, person));
  return lines.join('\n');
}

const today = (d: Date) => `${d.getDate()} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getMonth()]} ${d.getFullYear()}`;

/** " on Gumtree", or nothing when the ad came from an unnamed website, a file or a picture. */
const onWhere = (platform: string) => (platform && platform !== 'Website' ? ` on ${platform}` : '');

export type LetterStyle = 'own' | 'direct' | 'warm' | 'ai';
export const LETTER_STYLES: { key: LetterStyle; label: string }[] = [
  { key: 'ai', label: 'AI letter' },
  { key: 'own', label: 'My letter' },
  { key: 'direct', label: 'Direct' },
  { key: 'warm', label: 'Warm' },
];

/**
 * The body of the person's own cover letter: everything after its greeting
 * ("Dear ...") and any "Re:" line, so a new header, date and greeting for this
 * job can go on top. Their own words and sign-off stay as written.
 */
export function letterBody(letterText: string): string {
  const lines = letterText.replace(/\r/g, '').trim().split('\n');
  const dear = lines.slice(0, 20).findIndex(l => /^\s*(dear|to whom|good (morning|day)|hi|hello)\b/i.test(l));
  let i = dear >= 0 ? dear + 1 : 0;
  while (i < lines.length && (!lines[i].trim() || /^\s*(re|subject|ref)\s*:/i.test(lines[i]))) i++;
  return lines.slice(i).join('\n').trim();
}

/** "Raeesa Soondka" -> "Raeesa", but "Ms Jacobs" stays "Ms Jacobs". */
export function greetName(name: string): string {
  return /^(mr|mrs|ms|miss|dr|prof)\.?\s/i.test(name) ? name : name.split(/\s+/)[0];
}

/** The person's own letter, addressed to this ad's contact, with today's date and the job in the Re line. */
export function ownLetter(
  job: Pick<Job, 'title' | 'ref'> & { contact?: Job['contact'] },
  person: Person,
  letterText: string,
  now: Date = new Date(),
): string {
  const header = [person.name, [person.phone, person.email].filter(Boolean).join('  |  '), person.location].filter(Boolean);
  const re = `Re: Application for ${job.title}${job.ref ? ` (ref ${job.ref})` : ''}`;
  const contactName = job.contact?.person?.trim();
  const recipient = [contactName, job.contact?.role, job.contact?.email].filter(Boolean) as string[];
  const greeting = `Dear ${contactName ? greetName(contactName) : 'Hiring Manager'},`;
  return [...header, '', today(now), '', ...(recipient.length ? [...recipient, ''] : []), re, '', greeting, '', letterBody(letterText)].join('\n');
}

/** A cover letter for the job, addressed to the contact the ad names. Pass a different `style` for a second version. */
export function coverLetter(
  job: Pick<Job, 'title' | 'company' | 'employer' | 'ref' | 'location'> & { platform: string; contact?: Job['contact'] },
  person: Person,
  using: string[],
  now: Date = new Date(),
  style: LetterStyle = 'direct',
): string {
  const contactName = job.contact?.person?.trim();
  const greeting = `Dear ${contactName ? greetName(contactName) : 'Hiring Manager'}`;
  const header = [person.name, [person.phone, person.email].filter(Boolean).join('  |  '), person.location].filter(Boolean);
  const re = `Re: Application for ${job.title}${job.ref ? ` (ref ${job.ref})` : ''}`;
  const named = job.employer ?? job.company;
  const employer = !named || named === 'the employer' ? 'your company' : named;
  // Who it goes to, from the ad: never the applicant's own details.
  const recipient = [contactName, job.contact?.role, employer !== 'your company' ? employer : '', job.contact?.email].filter(Boolean) as string[];
  const body: string[] = style === 'warm'
    ? [`My name is ${person.name}, and I'd love to be considered for the ${job.title} role at ${employer}. I came across it${onWhere(job.platform)} and it caught my eye straight away.`]
    : [`I'm applying for the ${job.title} position at ${employer}, which I saw advertised${onWhere(job.platform)}.`];
  if (using.length) {
    body.push(style === 'warm'
      ? `A bit about me: ${listOf(using.slice(0, 5).map(inSentence))} — all things your ad asked for.`
      : `I meet what your ad asks for: ${listOf(using.slice(0, 5).map(inSentence))}.`);
  }
  body.push(
    style === 'warm'
      ? "I show up on time, I work hard, and I genuinely care about doing a good job. I'd really appreciate the chance to meet and show you what I can offer."
      : 'I am reliable, I work well in a team, and I take pride in doing the job properly. I would welcome the chance to show you what I can do.',
    'My CV is attached. I am available for an interview at a time that suits you.',
  );
  return [
    ...header,
    '',
    today(now),
    '',
    ...(recipient.length ? [...recipient, ''] : []),
    re,
    '',
    `${greeting},`,
    '',
    body.join('\n\n'),
    '',
    'Kind regards,',
    person.name,
  ].join('\n');
}

/** A short first message for WhatsApp, where a full letter is too long. */
export function whatsAppMessage(job: Pick<Job, 'title' | 'platform'>, person: Person, using: string[]): string {
  const offer = using.length ? ` I have ${listOf(using.slice(0, 3).map(inSentence))}.` : '';
  return `Hi, my name is ${person.name}. I'm applying for the ${job.title} job you posted${onWhere(job.platform)}.${offer} Can I send you my CV here?`;
}

/** Closing date in words, or '' when the ad gives none. */
export const closesLabel = (job: Pick<Job, 'closesOn'>) => (job.closesOn ? `Closes ${shortDate(job.closesOn)}` : '');

/**
 * Light clean-up of pasted or read text: one space between words, bullets in
 * one style, "i" as "I", a capital at the start of each line, and no runs of
 * empty lines. It fixes typing, not content: no words are added or removed.
 */
export function tidyWriting(text: string): string {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim())
    .map(l => l.replace(/^[-*·•▪●◦]\s*/, '• '))
    .map(l => l.replace(/(^|[\s(])i(?=[\s,.!?;:'’)]|$)/g, '$1I').replace(/\bi'(m|ve|ll|d)\b/g, "I'$1"))
    .map(l => l.replace(/^(•\s)?([a-z])/, (_m, b = '', c: string) => `${b}${c.toUpperCase()}`))
    .map(l => l.replace(/\s+([,.;:!?])/g, '$1'))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** The person's CV, tidied and laid out with their name, contact line and key skills on top, ready to send. */
export function editedCv(person: Person, cvText: string): string {
  const clean = tidyWriting(cvText);
  const contact = [person.email, person.phone, person.location].filter(Boolean).join('  |  ');
  const skills = findSkills(clean);
  const lines = [person.name.toUpperCase()];
  if (contact) lines.push(contact);
  if (skills.length) {
    lines.push('', 'KEY SKILLS');
    skills.slice(0, 14).forEach(s => lines.push(`• ${s}`));
  }
  lines.push('', cvBody(clean, person));
  return lines.join('\n');
}

/** The person's own cover letter, tidied, with their details, today's date and a greeting on top. Their words stay as written. */
export function editedLetter(person: Person, letterText: string, now: Date = new Date()): string {
  const clean = tidyWriting(letterText);
  const header = [person.name, [person.phone, person.email].filter(Boolean).join('  |  '), person.location].filter(Boolean);
  const greeting = clean.split('\n').slice(0, 20).find(l => /^\s*(dear|to whom)\b/i.test(l))?.replace(/,?\s*$/, ',') ?? 'Dear Hiring Manager,';
  const body = letterBody(clean);
  const signed = /(kind regards|regards|sincerely|yours (faithfully|truly)|best wishes)/i.test(body.split('\n').slice(-4).join(' '));
  return [...header, '', today(now), '', greeting, '', body, ...(signed ? [] : ['', 'Kind regards,', person.name])].join('\n');
}
