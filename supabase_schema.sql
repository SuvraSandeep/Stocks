-- JebMeKitna v2 Supabase Schema (100% Free Tier)
-- Run this in Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto;

-- 1. User Profiles & Cloud Trade Sync
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  trades jsonb not null default '[]'::jsonb,
  deleted_ids jsonb not null default '[]'::jsonb,
  prefs jsonb not null default '{}'::jsonb,
  is_banned boolean not null default false,
  last_active_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can read own profile" on public.user_profiles;
create policy "Users can read own profile"
  on public.user_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = user_id and is_banned = false);

drop policy if exists "Users can update own non-banned profile" on public.user_profiles;
create policy "Users can update own non-banned profile"
  on public.user_profiles for update
  using (auth.uid() = user_id and is_banned = false)
  with check (auth.uid() = user_id and is_banned = false);

drop policy if exists "Users can delete own profile" on public.user_profiles;
create policy "Users can delete own profile"
  on public.user_profiles for delete
  using (auth.uid() = user_id);

-- 2. User Feedback Inbox (Submitted via Cloudflare Worker POST /api/feedback)
create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text,
  category text not null default 'General',
  mood text not null default '😄',
  message text not null,
  status text not null default 'OPEN' check (status in ('OPEN', 'RESOLVED')),
  created_at timestamptz not null default now()
);

alter table public.user_feedback enable row level security;
-- No public select/insert/update/delete policies: written and moderated via Cloudflare Worker using SUPABASE_SERVICE_KEY.

create index if not exists idx_user_profiles_last_active on public.user_profiles (last_active_at);
create index if not exists idx_user_feedback_created on public.user_feedback (created_at desc);
