// Tidies text that was read from a picture on the phone itself (tesseract.js).
// That reader also "reads" icons, a phone's status bar and smudges, which
// come out as junk like "15:27 EBM » a= @". This keeps the real lines only,
// puts wrapped lines back together and fixes a few misreads that are common
// in job ads and CVs.

const ENTITIES: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&#x27;': "'", '&apos;': "'", '&nbsp;': ' ', '&lt;': '<', '&gt;': '>' };

/** "doesn&#x27;t" -> "doesn't". Websites sometimes show these, and screenshots keep them. */
export function decodeEntities(s: string): string {
  return s.replace(/&(amp|quot|#39|#x27|apos|nbsp|lt|gt);/gi, m => ENTITIES[m.toLowerCase()] ?? m);
}

/** True for a word a person would write: letters (with ' or -), a number, or an email or web address. */
function isRealToken(t: string): boolean {
  const w = t.replace(/^[("'“‘]+|[)"'”’.,;:!?]+$/g, '');
  if (!w) return false;
  if (/^[A-Za-z][A-Za-z'’-]*$/.test(w)) return w.length > 1 || /^[aAI]$/.test(w);
  if (/^R?\d[\d\s.,/%kKmM-]*$/.test(w)) return true; // 360k, R25 000, 2026, 50%
  if (/@|\.(com|co\.za|org|net|za)\b/i.test(w)) return true;
  return false;
}

/** Share of a line's tokens that are real words. Junk lines score low. */
export function realWordShare(line: string): number {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return 0;
  return tokens.filter(isRealToken).length / tokens.length;
}

function isJunk(line: string): boolean {
  const l = line.trim();
  if (!l) return true;
  if (/^\d{1,2}:\d{2}\b/.test(l) && l.length < 30) return true; // a phone's clock and icons
  if (!/[A-Za-z]{3,}/.test(l)) return true; // needs at least one real word
  if (/\b[a-z]+[A-Z]/.test(l) && l.length < 12) return true; // "oO", "aB": misread smudges
  return realWordShare(l) < 0.6;
}

/** Joins a line to the one before it when the sentence clearly runs on. */
function joinWrapped(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const prev = out[out.length - 1];
    const runsOn = prev && !/[.!?:;]$/.test(prev) && (/^[a-z(]/.test(line) || (prev.split('(').length > prev.split(')').length));
    if (runsOn) out[out.length - 1] = `${prev} ${line}`;
    else out.push(line);
  }
  return out;
}

export function cleanReadText(raw: string): string {
  const lines = decodeEntities(raw)
    .replace(/\r/g, '')
    .split('\n')
    .map(l => l.replace(/^[©®@»«|•*~=_\-\s]+/, '').replace(/[|=~_»«]+\s*$/, '').replace(/\s+/g, ' ').trim())
    .filter(l => !isJunk(l))
    // "Al" is how this reader nearly always sees "AI".
    .map(l => l.replace(/\bAl\b/g, 'AI'));
  return joinWrapped(lines).join('\n');
}
