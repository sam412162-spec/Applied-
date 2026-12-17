import type { ExperienceLevel, Job, JobType, Platform } from '../data/jobs';
import type { DbJob } from '../lib/jobs';

/** Turn a Supabase `jobs` row into the shape the UI uses. */
export function mapDbJob(row: DbJob, now: Date = new Date()): Job {
  return {
    id: row.id,
    platform: row.platform as Platform,
    title: row.title,
    company: row.company,
    location: row.location,
    remote: !!row.remote,
    jobType: row.job_type as JobType,
    experienceLevel: row.experience_level as ExperienceLevel,
    salary: row.salary ?? undefined,
    description: row.description,
    requirements: row.requirements ?? [],
    tags: row.tags ?? [],
    url: row.url,
    postedAt: timeAgo(row.posted_at, now),
    logo: row.logo || '💼',
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-05" -> "5 Dec". Parsed as a calendar date, not UTC midnight. */
export function shortDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`;
}

/** Fill a snapshot listing's `postedAt` label from its post date. */
export function withPostedLabel(job: Job): Job {
  return job.postedOn ? { ...job, postedAt: `Posted ${shortDate(job.postedOn)}` } : job;
}

/** Short relative time, e.g. "just now", "5m ago", "3h ago", "2d ago", "4w ago". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const mins = Math.floor((now.getTime() - then) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

export interface JobFilters {
  query?: string;
  platform?: Platform | null;
  jobType?: JobType | null;
  level?: ExperienceLevel | null;
  remoteOnly?: boolean;
  /** City name, 'Remote', or empty for anywhere. */
  location?: string;
  /** Also match the description text, not only title, company and tags. */
  searchDescription?: boolean;
}

/** Shared filter used by Home and Search. */
export function filterJobs(jobs: Job[], f: JobFilters): Job[] {
  const q = (f.query ?? '').trim().toLowerCase();
  const loc = (f.location ?? '').trim().toLowerCase();
  return jobs.filter(job => {
    if (f.platform && job.platform !== f.platform) return false;
    if (f.jobType && job.jobType !== f.jobType) return false;
    if (f.level && job.experienceLevel !== f.level) return false;
    if (f.remoteOnly && !job.remote) return false;
    if (loc) {
      if (loc === 'remote') {
        if (!job.remote) return false;
      } else if (!job.location.toLowerCase().includes(loc)) {
        return false;
      }
    }
    if (q) {
      const hit =
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.tags.some(t => t.toLowerCase().includes(q)) ||
        (!!f.searchDescription && job.description.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });
}

export function greetingFor(hour: number): string {
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function initialOf(name?: string | null, fallback = 'A'): string {
  const c = (name ?? '').trim()[0];
  return c ? c.toUpperCase() : fallback;
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
