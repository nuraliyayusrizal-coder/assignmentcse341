-- =============================================================================
-- PPDK USM — Module 1 Upgrade: Staff Display Name (Nama Panggilan)
-- =============================================================================

alter table public.user_profiles
  add column if not exists display_name text;
