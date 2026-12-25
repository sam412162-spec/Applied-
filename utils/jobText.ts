import { decodeEntities } from './ocrClean.ts';

// Reads the useful bits out of a job ad's text (from a PDF, a Word file, a
// picture or pasted text). Best effort: the person checks the title before
// saving, and the full text is kept so tailoring can use every word of it.

export interface JobAdBits {
  title: string;
  email?: string;
  phone?: string;
  /** "Contact Raeesa Soondka" -> "Raeesa Soondka", when the ad names someone to contact. */
  person?: string;
  /** The contact's role when the ad gives it, e.g. "Recruitment Consultant". */
  personRole?: string;
  /** The company or recruiter, when the ad names one. */
  company?: string;
}

const ROLE_WORDS = /\b(accountant|bookkeeper|clerk|manager|assistant|administrator|admin|officer|consultant|developer|engineer|designer|analyst|specialist|coordinator|supervisor|representative|rep|agent|waiter|waitress|barista|chef|cook|cleaner|driver|cashier|receptionist|teacher|tutor|nurse|carer|technician|intern|internship|attendant|operator|controller|director|lead|executive|associate|marketer|writer|editor|sales|trainee|learner|host|hostess|housekeeper|security|guard|merchandiser|packer|picker|labourer|electrician|plumber|artisan|accounting)\b/i;
const NOT_TITLE = /^(remote( international)?|hybrid|on[- ]site|full[- ]?time|part[- ]?time|contract|permanent|temporary|freelance|apply now|show (less|more)|open roles|job details|description|requirements|responsibilities)\b/i;

function cleanLine(l: string): string {
  return l.replace(/\s+/g, ' ').replace(/^[\s•\-–*>|]+/, '').trim();
}

function looksLikeTitle(l: string): boolean {
  if (l.length < 4 || l.length > 80) return false;
  if (NOT_TITLE.test(l)) return false;
  if (/https?:\/\/|www\.|@|\d{1,2}:\d{2}/.test(l)) return false; // links, emails, a phone's clock
  if (/[.!?]$/.test(l)) return false; // sentences, not titles
  const words = l.split(' ');
  if (words.length > 9) return false;
  if (l === l.toUpperCase() && words.length <= 3) return false; // a site's logo text, like "BLUE RECRUITING"
  return /[a-z]/i.test(l);
}

export function parseJobAd(text: string): JobAdBits {
  const raw = decodeEntities(text).replace(/\r/g, '').split('\n').map(cleanLine).filter(Boolean);
  // A title that wraps onto the next line, like "Staff Accountant (Monthly" + "Accounting)".
  const lines: string[] = [];
  for (const l of raw) {
    const prev = lines[lines.length - 1];
    if (prev && prev.split('(').length > prev.split(')').length) lines[lines.length - 1] = `${prev} ${l}`;
    else lines.push(l);
  }
  const head = lines.slice(0, 25);
  const title =
    head.find(l => looksLikeTitle(l) && ROLE_WORDS.test(l)) ??
    head.find(looksLikeTitle) ??
    '';
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = text.match(/(?:\+27|\b0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/)?.[0]?.trim();
  const flat = decodeEntities(text).replace(/\s+/g, ' ');
  const who = flat.match(/\b(?:contact|email|send (?:your )?(?:cv|application) to)\s+([A-Z][a-z'’-]+(?:\s+[A-Z][a-z'’-]+){1,2})(?:\s*\(([^)]{3,40})\))?/i);
  const person = who?.[1] && /^[A-Z]/.test(who[1]) ? who[1] : undefined;
  const personRole = person ? who?.[2]?.trim() : undefined;
  return { title, email, phone, person, personRole, company: companyFrom(lines, email) };
}

const COMPANY_WORDS = /\b(recruit(?:ing|ment|ers)?|staffing|personnel|consult(?:ing|ants)|holdings|group|\(pty\)|pty|ltd|inc|limited|agency)\b/i;

/** The company or recruiter: a short line that names one, or the email's domain ("bluerecruiting.co.za" -> "Blue Recruiting"). */
function companyFrom(lines: string[], email?: string): string | undefined {
  const line = lines.slice(0, 40).find(l => l.length <= 50 && COMPANY_WORDS.test(l) && !/@|https?:/.test(l) && !/[.!?]$/.test(l) && l.split(' ').length >= 2 && l.split(' ').length <= 6 && !ROLE_WORDS.test(l));
  if (line) return titleCase(line);
  const domain = email?.split('@')[1]?.split('.')[0];
  if (!domain || /^(gmail|yahoo|outlook|hotmail|icloud|live|mweb|telkomsa|webmail)$/i.test(domain)) return undefined;
  const split = domain.replace(/(recruit(?:ing|ment)?|staffing|personnel|consulting|group|holdings)$/i, ' $1').trim();
  return titleCase(split.replace(/[-_]/g, ' '));
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/\(Pty\)/i, '(Pty)').replace(/\bLtd\b/i, 'Ltd');
}

const JUNK_LINE = /^(show (less|more)|read (less|more)|see more|apply now|apply|save( job)?|share|report (this )?job|easy apply|\d+ (applicants?|views?)|promoted|posted \d+ \w+ ago)$/i;

/**
 * The ad's text with a website's own words taken out ("Show less", "Apply now",
 * a phone's clock, a logo in capitals) and HTML entities decoded. Lines that
 * run on are joined.
 */
export function cleanAdText(text: string): string {
  const lines = decodeEntities(text).replace(/\r/g, '').split('\n').map(l => l.replace(/\s+/g, ' ').trim());
  const kept = lines.filter(l => {
    if (!l) return true;
    if (JUNK_LINE.test(l)) return false;
    if (/^\d{1,2}:\d{2}\b/.test(l) && l.length < 25) return false; // a phone's clock
    if (l === l.toUpperCase() && /[A-Z]/.test(l) && l.split(' ').length <= 2 && !ROLE_WORDS.test(l)) return false; // logo text
    return true;
  });
  // Inline leftovers, like "Show less" stuck to the end of a line.
  return kept.join('\n').replace(/\s*\b(Show less|Show more|Read more)\b\s*/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

const HEAD_SIGNS = /(purpose of the role|about the role|job description|the role|p\/a|per (month|annum)|salary|full[- ]time|part[- ]time|remote|location|we are looking for|our client)/i;
const TAIL_SIGNS = /(to apply|how to apply|apply now|closing date|show less|what (we|our client) offers?|benefits|recruitment consultant)/i;

/**
 * Puts the pieces of an ad read from several screenshots in reading order:
 * the piece with the job title and the role's purpose first, the one with how
 * to apply last. Pieces that give no sign keep the order they were added in.
 */
export function orderAdParts(parts: string[]): string[] {
  if (parts.length < 2) return parts;
  const score = (p: string) => {
    const top = p.split('\n').slice(0, 12).join('\n');
    let s = 0;
    if (top.split('\n').some(l => looksLikeTitle(cleanLine(l)) && ROLE_WORDS.test(l))) s += 3;
    if (HEAD_SIGNS.test(top)) s += 2;
    if (TAIL_SIGNS.test(p)) s -= 3;
    return s;
  };
  return parts.map((p, i) => ({ p, i, s: score(p) })).sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.p);
}

/** True when text reads like a job advert rather than someone's CV or letter. */
export function looksLikeJobAd(text: string): boolean {
  const t = text.toLowerCase();
  const signs = [
    /\b(to apply|how to apply|apply now|apply (online|here|via))\b/, /\b(requirements|minimum requirements|key responsibilities)\b/,
    /\b(our client|we are looking for|we're looking for|the successful candidate|purpose of the role)\b/,
    /\b(salary|p\/a|per annum|market related|ctc)\b/, /\b(closing date|recruitment consultant|recruiting)\b/,
  ].filter(r => r.test(t)).length;
  const cvSigns = [/\b(curriculum vitae|references|education|work experience|employment history|personal details)\b/, /\b(i am|i have|my )\b/].filter(r => r.test(t)).length;
  return signs >= 3 && cvSigns < 2;
}
