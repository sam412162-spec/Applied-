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
  const person = text.match(/\bcontact\s+([A-Z][a-z'’-]+(?:\s+[A-Z][a-z'’-]+){1,2})/)?.[1];
  return { title, email, phone, person };
}
