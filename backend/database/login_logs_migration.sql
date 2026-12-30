-- =============================================================================
-- PPDK USM — Module 1 Upgrade: Login Activity & Audit Log (login_logs)
-- Never stores passwords or PINs.
-- =============================================================================

create table if not exists public.login_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid,
  user_name   text,
  user_email  text,
  role        text not null default 'unknown'
                check (role in ('student', 'teacher', 'admin', 'unknown')),
  event_type  text not null
                check (event_type in (
                  'LOGIN_SUCCESS',
                  'LOGIN_FAILED',
                  'PIN_LOCKED',
                  'LOGOUT',
                  'IDLE_LOGOUT'
                )),
  details     text,
  created_at  timestamptz not null default now()
);

create index if not exists idx_login_logs_created_at
  on public.login_logs (created_at desc);

alter table public.login_logs enable row level security;

revoke all on public.login_logs from anon, public;
grant select on public.login_logs to authenticated;

drop policy if exists "login_logs_admin_select" on public.login_logs;
create policy "login_logs_admin_select"
  on public.login_logs for select
  to authenticated
  using (public.is_admin());
