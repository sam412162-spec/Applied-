import { supabase } from './supabase';

export interface DbJob {
  id: string;
  platform: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  job_type: string;
  experience_level: string;
  salary?: string | null;
  description: string;
  requirements: string[];
  tags: string[];
  url: string;
  logo: string;
  posted_at: string;
}

// Filtering happens on the client (utils/jobs.ts filterJobs). Building a
// PostgREST .or() string from user input here would let commas and
// parentheses change the query.
export async function fetchJobs(): Promise<DbJob[]> {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('active', true)
    .order('posted_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
