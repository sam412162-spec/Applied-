-- ============================================================
-- Rate limiting for the CV-photo-reading Edge Function.
-- Run this once in your Supabase SQL editor (Dashboard > SQL Editor)
-- before using the read-cv-photo function.
-- ============================================================

create table if not exists public.cv_photo_requests (
  id         bigint generated always as identity primary key,
  ip         text not null,
  created_at timestamptz default now()
);

create index if not exists cv_photo_requests_ip_time
  on public.cv_photo_requests (ip, created_at desc);

alter table public.cv_photo_requests enable row level security;
-- No policies: only the Edge Function's service-role key reads or writes
-- this table, so clients can't see or tamper with request counts.

-- Keep the table from growing forever: drop rows older than a day.
create or replace function public.prune_cv_photo_requests()
returns void language sql as $$
  delete from public.cv_photo_requests where created_at < now() - interval '1 day';
$$;
