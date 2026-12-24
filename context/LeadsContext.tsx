import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

// A "lead" is a job post the person found themselves somewhere we can't
// search (mainly Facebook/Instagram): a link they pasted, or the ad itself
// from a file, picture or pasted text (then url is empty and note holds the ad). Stored on this
// device only, keyed by user id, same pattern as saved jobs and the CV.
export interface Lead {
  id: string;
  url: string;
  source: 'Facebook' | 'Instagram' | 'LinkedIn' | 'Other';
  title: string;
  note?: string;
  image?: string;
  addedAt: string;
}

interface LeadsContextType {
  leads: Lead[];
  addLead: (lead: Omit<Lead, 'id' | 'addedAt'>) => Promise<void>;
  removeLead: (id: string) => Promise<void>;
}

const LeadsContext = createContext<LeadsContextType | null>(null);
const keyFor = (userId: string) => `applied_leads_v1_${userId}`;

export function LeadsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLeads([]);
    if (!user) return;
    AsyncStorage.getItem(keyFor(user.id))
      .then(raw => { if (!cancelled && raw) setLeads(JSON.parse(raw)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id]);

  const store = async (next: Lead[]) => {
    setLeads(next);
    if (user) await AsyncStorage.setItem(keyFor(user.id), JSON.stringify(next));
  };

  const addLead = async (lead: Omit<Lead, 'id' | 'addedAt'>) => {
    const next: Lead = { ...lead, id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, addedAt: new Date().toISOString() };
    await store([next, ...leads]);
  };

  const removeLead = async (id: string) => {
    await store(leads.filter(l => l.id !== id));
  };

  return (
    <LeadsContext.Provider value={{ leads, addLead, removeLead }}>
      {children}
    </LeadsContext.Provider>
  );
}

export function useLeads() {
  const ctx = useContext(LeadsContext);
  if (!ctx) throw new Error('useLeads must be used inside LeadsProvider');
  return ctx;
}
