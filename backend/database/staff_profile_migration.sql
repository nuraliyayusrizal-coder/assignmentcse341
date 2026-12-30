-- =============================================================================
-- PPDK USM — Module 1 Upgrade: Staff Contact Details & Bio
-- Safe to run on your existing Supabase database (does NOT delete any data).
-- =============================================================================

alter table public.user_profiles
  add column if not exists phone text,
  add column if not exists unit  text,
  add column if not exists bio   text;
