import type { Job } from '../data/jobs';
import { buildJobicyUrl, mapJobicyJob, type JobicyResponse, type JobicySearch } from '../utils/jobicy';

const CACHE_TTL_MS = 30 * 60 * 1000; // results change slowly; spare the API
const CACHE_MAX = 20;
// In memory only: 50 full descriptions per search would fill Android's
// ~6 MB AsyncStorage limit after a few dozen searches.
const cache = new Map<string, { at: number; page: JobicyPage }>();
const TIMEOUT_MS = 15000;

export interface JobicyPage {
  jobs: Job[];
  nextCursor: string | null;
  fromCache: boolean;
}

export class JobicyError extends Error {
  constructor(message: string, readonly kind: 'offline' | 'rate' | 'server' | 'short') {
    super(message);
  }
}

/** Search live remote jobs on Jobicy. Cached in memory per URL for 30 minutes. */
export async function searchJobicy(search: JobicySearch, signal?: AbortSignal): Promise<JobicyPage> {
  const url = buildJobicyUrl(search);
  if (!url) throw new JobicyError('Type at least 2 characters.', 'short');

  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { ...hit.page, fromCache: true };

  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  const onAbort = () => timeout.abort();
  signal?.addEventListener('abort', onAbort);
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: timeout.signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new JobicyError("Can't reach the job search. Check your connection and try again.", 'offline');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  if (res.status === 429) {
    throw new JobicyError('Too many searches in a row. Wait a few seconds and try again.', 'rate');
  }
  if (!res.ok) {
    throw new JobicyError(`Job search is unavailable right now (error ${res.status}).`, 'server');
  }

  const body = (await res.json()) as JobicyResponse;
  const now = new Date();
  const page: JobicyPage = {
    jobs: (body.jobs ?? []).filter(j => j && j.id && j.url).map(j => mapJobicyJob(j, now)),
    nextCursor: body.hasMore && body.nextCursor ? body.nextCursor : null,
    fromCache: false,
  };
  cache.delete(url);
  cache.set(url, { at: Date.now(), page });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
  return page;
}
