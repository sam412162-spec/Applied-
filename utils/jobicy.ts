import type { ExperienceLevel, Job, JobType } from '../data/jobs';
import { timeAgo } from './jobs.ts';

// Jobicy public Jobs API: https://jobicy.com/api/jobs (no key).
// Terms: credit Jobicy with a direct link, and every Apply goes to the job's
// original URL from the feed.
export const JOBICY_ENDPOINT = 'https://jobicy.com/api/jobs';
export const JOBICY_HOME = 'https://jobicy.com';

export interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  companyLogo?: string;
  jobIndustry?: string[];
  jobType?: string[];
  jobTypeSlugs?: string[];
  jobLevelSlugs?: string[];
  jobGeo?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
}

export interface JobicyResponse {
  jobs?: JobicyJob[];
  nextCursor?: string | null;
  hasMore?: boolean;
}

/** Levels the API accepts, keyed by the app's levels. */
export const LEVEL_SLUGS: Record<ExperienceLevel, string> = {
  Entry: 'entry-level,junior',
  Mid: 'midweight',
  Senior: 'senior',
  Lead: 'director',
  Executive: 'director',
};

export type GeoOption = 'all' | 'anywhere' | 'emea';

export interface JobicySearch {
  query?: string;
  level?: ExperienceLevel | null;
  geo?: GeoOption;
  cursor?: string | null;
  count?: number;
}

/** Build the request URL. Returns null when the query is too short for the API's `tag` (2 to 140 characters). */
export function buildJobicyUrl(s: JobicySearch): string | null {
  const params: string[] = [`count=${Math.min(Math.max(s.count ?? 50, 1), 100)}`];
  const q = (s.query ?? '').trim().replace(/\s+/g, ' ');
  if (q.length === 1) return null;
  if (q) params.push(`tag=${encodeURIComponent(q.slice(0, 140))}`);
  if (s.level) params.push(`level=${encodeURIComponent(LEVEL_SLUGS[s.level])}`);
  if (s.geo && s.geo !== 'all') params.push(`geo=${s.geo}`);
  if (s.cursor) params.push(`cursor=${encodeURIComponent(s.cursor)}`);
  return `${JOBICY_ENDPOINT}?${params.join('&')}`;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  hellip: '…', ndash: '–', mdash: '-', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** HTML to readable plain text: block tags become line breaks, everything else is dropped. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\s*(br|\/p|\/h\d|\/div|\/ul|\/ol)\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function shortMoney(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(n);
}

const PERIOD: Record<string, string> = { yearly: 'year', monthly: 'month', weekly: 'week', daily: 'day', hourly: 'hour' };

export function formatSalary(j: Pick<JobicyJob, 'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'>): string | undefined {
  const min = j.salaryMin ?? null;
  const max = j.salaryMax ?? null;
  if (!min && !max) return undefined;
  const cur = j.salaryCurrency ? `${j.salaryCurrency} ` : '';
  const per = j.salaryPeriod && PERIOD[j.salaryPeriod] ? `/${PERIOD[j.salaryPeriod]}` : '';
  const range = min && max && min !== max ? `${shortMoney(min)} – ${shortMoney(max)}` : shortMoney((min || max) as number);
  return `${cur}${range}${per}`;
}

function mapType(slugs: string[] | undefined): JobType {
  const s = slugs?.[0];
  if (s === 'part-time') return 'Part-time';
  if (s === 'contract') return 'Contract';
  if (s === 'internship') return 'Internship';
  if (s === 'freelance') return 'Freelance';
  return 'Full-time';
}

function mapLevel(slugs: string[] | undefined): ExperienceLevel {
  const s = slugs?.[0];
  if (s === 'entry-level' || s === 'junior') return 'Entry';
  if (s === 'senior') return 'Senior';
  if (s === 'director') return 'Lead';
  return 'Mid';
}

export const isJobicyId = (id: string) => id.startsWith('jobicy-');

/** Turn one Jobicy listing into the app's Job shape. */
export function mapJobicyJob(j: JobicyJob, now: Date = new Date()): Job {
  const fullText = htmlToText(j.jobDescription ?? '');
  const excerpt = htmlToText(j.jobExcerpt ?? '') || fullText.slice(0, 240);
  const geo = (j.jobGeo ?? '').replace(/\s*,\s*/g, ', ').trim();
  return {
    id: `jobicy-${j.id}`,
    platform: 'Jobicy',
    title: decodeEntities(j.jobTitle ?? '').trim(),
    company: decodeEntities(j.companyName ?? '').trim(),
    location: geo ? `Remote · ${geo}` : 'Remote',
    remote: true,
    jobType: mapType(j.jobTypeSlugs),
    experienceLevel: mapLevel(j.jobLevelSlugs),
    salary: formatSalary(j),
    description: excerpt,
    requirements: [],
    tags: (j.jobIndustry ?? []).map(t => decodeEntities(t)),
    url: j.url,
    postedAt: j.pubDate ? timeAgo(j.pubDate, now) : '',
    logo: '💼',
    logoUrl: j.companyLogo || undefined,
    source: { name: 'Jobicy', url: j.url },
    fullText,
  };
}
