import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import {
  guestFetchAppliedJobIds,
  guestFetchSavedJobIds,
  guestMarkApplied,
  guestSaveJob,
  guestUnsaveJob,
} from '../lib/guestStore';
import {
  fetchAppliedJobIds,
  fetchSavedJobIds,
  markJobApplied,
  saveJob,
  unsaveJob,
} from '../lib/savedJobs';
import { showMessage } from '../utils/dialog';
import { useAuth } from './AuthContext';

interface SavedContextType {
  savedIds: Set<string>;
  appliedIds: Set<string>;
  toggleSaved: (jobId: string) => Promise<void>;
  applyToJob: (jobId: string, url: string) => Promise<void>;
  isSaved: (id: string) => boolean;
  isApplied: (id: string) => boolean;
}

const SavedContext = createContext<SavedContextType | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
  const { user, isGuest } = useAuth();
  const backend = isGuest
    ? { fetchSavedJobIds: guestFetchSavedJobIds, fetchAppliedJobIds: guestFetchAppliedJobIds, saveJob: guestSaveJob, unsaveJob: guestUnsaveJob, markJobApplied: guestMarkApplied }
    : { fetchSavedJobIds, fetchAppliedJobIds, saveJob, unsaveJob, markJobApplied };
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  // Mirror of savedIds that is always current, plus jobs with a request in flight.
  // Stops a fast double tap from sending insert + insert (unique violation) and
  // leaving the UI out of step with the database.
  const savedRef = useRef<Set<string>>(new Set());
  const pending = useRef<Set<string>>(new Set());

  const setSaved = (next: Set<string>) => {
    savedRef.current = next;
    setSavedIds(next);
  };

  useEffect(() => {
    let cancelled = false;
    setSaved(new Set());
    setAppliedIds(new Set());
    if (!user) return;
    backend.fetchSavedJobIds(user.id)
      .then(ids => { if (!cancelled) setSaved(new Set(ids)); })
      .catch(() => {});
    backend.fetchAppliedJobIds(user.id)
      .then(ids => { if (!cancelled) setAppliedIds(new Set(ids)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, isGuest]);

  const toggleSaved = async (jobId: string) => {
    if (!user || pending.current.has(jobId)) return;
    pending.current.add(jobId);
    const wasSaved = savedRef.current.has(jobId);
    const optimistic = new Set(savedRef.current);
    wasSaved ? optimistic.delete(jobId) : optimistic.add(jobId);
    setSaved(optimistic);
    try {
      wasSaved ? await backend.unsaveJob(user.id, jobId) : await backend.saveJob(user.id, jobId);
    } catch {
      const rollback = new Set(savedRef.current);
      wasSaved ? rollback.add(jobId) : rollback.delete(jobId);
      setSaved(rollback);
      showMessage(
        wasSaved ? 'Could not remove job' : 'Could not save job',
        'Check your connection and try again.',
      );
    } finally {
      pending.current.delete(jobId);
    }
  };

  const applyToJob = async (jobId: string, url: string) => {
    if (!user) return;
    try {
      await Linking.openURL(url);
    } catch {
      showMessage('Could not open link', 'This listing link could not be opened.');
      return;
    }
    if (appliedIds.has(jobId)) return;
    setAppliedIds(prev => new Set(prev).add(jobId));
    try {
      await backend.markJobApplied(user.id, jobId);
    } catch {
      setAppliedIds(prev => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  };

  return (
    <SavedContext.Provider value={{
      savedIds,
      appliedIds,
      toggleSaved,
      applyToJob,
      isSaved: (id) => savedIds.has(id),
      isApplied: (id) => appliedIds.has(id),
    }}>
      {children}
    </SavedContext.Provider>
  );
}

export function useSaved() {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error('useSaved must be used within SavedProvider');
  return ctx;
}
