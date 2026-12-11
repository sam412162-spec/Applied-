-- ============================================================
-- Applied: review fixes, 2026-12-11
-- Run once in the Supabase SQL editor after schema.sql.
-- Safe to re-run.
-- ============================================================

-- Content: no em dash in titles, no real government body attached to a sample listing.
update public.jobs set title = 'Product Manager, EdTech' where title = 'Product Manager — EdTech';
update public.jobs set company = 'Government Department' where company = 'SA Dept. of Labour';

-- Server-side limits on profile fields (the app also limits input length).
alter table public.profiles drop constraint if exists profiles_lengths;
alter table public.profiles add constraint profiles_lengths check (
  coalesce(char_length(full_name), 0)        <= 80 and
  coalesce(char_length(tagline), 0)          <= 80 and
  coalesce(char_length(location), 0)         <= 80 and
  coalesce(char_length(preferred_salary), 0) <= 80 and
  coalesce(char_length(job_type_pref), 0)    <= 80 and
  coalesce(cardinality(skills), 0)           <= 30
) not valid;

-- Users may only set status/notes on their own applied rows (already covered by RLS),
-- and status must be a known value.
alter table public.applied_jobs drop constraint if exists applied_jobs_status_check;
alter table public.applied_jobs add constraint applied_jobs_status_check
  check (status in ('applied', 'interview', 'offer', 'rejected')) not valid;
