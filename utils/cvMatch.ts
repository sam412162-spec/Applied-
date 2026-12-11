import { MOCK_JOBS } from '../data/jobs.ts';

/**
 * Canonical skill phrases drawn from the mock job listings' own tags and
 * requirements, longest first so multi-word phrases (e.g. "React Native")
 * are matched before their substrings ("React").
 */
export const SKILLS_DICTIONARY: string[] = (() => {
  const set = new Set<string>();
  for (const job of MOCK_JOBS) {
    for (const t of [...job.tags, ...job.requirements]) {
      const cleaned = t.replace(/^\d+\+?\s*years?\s*/i, '').trim();
      if (cleaned.length >= 2) set.add(cleaned);
    }
  }
  return [...set].sort((a, b) => b.length - a.length);
})();

const normalize = (s: string) => s.toLowerCase();
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Scans free text for known skill phrases (case-insensitive, whitespace-tolerant). */
export function extractSkillsFromText(text: string, dictionary: string[] = SKILLS_DICTIONARY): string[] {
  const hay = normalize(text);
  const haySquashed = squash(text);
  const found: string[] = [];
  for (const skill of dictionary) {
    const needle = normalize(skill);
    if (hay.includes(needle) || haySquashed.includes(squash(skill))) {
      found.push(skill);
    }
  }
  return found;
}

/** Percentage (0-100) of a job's own tags+requirements covered by the given skill set. */
export function jobMatchScore(jobTagsAndReqs: string[], skills: string[]): number {
  const keywords = jobTagsAndReqs
    .map(t => t.replace(/^\d+\+?\s*years?\s*/i, '').trim())
    .filter(t => t.length >= 2);
  if (keywords.length === 0) return 0;
  const skillSquashed = skills.map(squash);
  const hit = keywords.filter(k => {
    const ks = squash(k);
    return skillSquashed.some(s => s === ks || s.includes(ks) || ks.includes(s));
  });
  return Math.round((hit.length / keywords.length) * 100);
}
