import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CAPE_TOWN_JOBS, MORE_JOB_SEARCHES, type Job } from '../data/jobs';
import { fetchJobs } from '../lib/jobs';
import { mapDbJob, withPostedLabel } from '../utils/jobs';
import { useAuth } from './AuthContext';

interface JobsContextType {
  jobs: Job[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

const JobsContext = createContext<JobsContextType | null>(null);

export function JobsProvider({ children }: { children: ReactNode }) {
  const { user, isGuest } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    if (isGuest) {
      // No backend involved in guest mode: the bundled snapshot of real Cape Town ads,
      // plus live-search links for categories we don't have a hand-checked ad for yet.
      setJobs([...CAPE_TOWN_JOBS, ...MORE_JOB_SEARCHES].map(withPostedLabel));
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchJobs();
      if (id !== requestId.current) return; // a newer request replaced this one
      const now = new Date();
      setJobs(rows.map(r => mapDbJob(r, now)));
    } catch {
      if (id !== requestId.current) return;
      setError("Couldn't load jobs. Check your connection and try again.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [isGuest]);

  useEffect(() => {
    if (!user) {
      requestId.current++;
      setJobs([]);
      setLoading(false);
      return;
    }
    reload();
  }, [user?.id, isGuest, reload]);

  return (
    <JobsContext.Provider value={{ jobs, loading, error, reload }}>
      {children}
    </JobsContext.Provider>
  );
}

export function useJobs() {
  const ctx = useContext(JobsContext);
  if (!ctx) throw new Error('useJobs must be used within JobsProvider');
  return ctx;
}
