-- =============================================================================
-- PPDK USM Digital Learning Platform — Module 1: User Management & Auth Schema
-- Target: Supabase (PostgreSQL)
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Tables (mirrors Assignment 1 Logical View: Teacher, Administrator, Student)
-- -----------------------------------------------------------------------------

-- Staff profiles linked to Supabase Auth (auth.users).
-- Covers both Teacher and Administrator accounts.
create table if not exists public.user_profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  staff_code   text unique,
  name         text not null,
  display_name text,
  email        text not null unique,
  role         text not null check (role in ('teacher', 'admin')),
  phone        text,
  unit         text,
  bio          text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Student accounts (children login with picture/avatar + 4-digit PIN).
-- PINs are ALWAYS stored hashed with bcrypt via pgcrypto (never plaintext).
create table if not exists public.students (
  id                     uuid primary key default gen_random_uuid(),
  student_code           text not null unique,
  name                   text not null,
  avatar_key             text not null default 'cat',
  pin_hash               text not null,
  special_need_type      text not null default 'General Learning Support',
  learning_preference    text not null default 'Visual & Audio',
  accessibility_settings jsonb not null default jsonb_build_object(
    'largeText', false,
    'highContrast', false,
    'audioCues', true,
    'reduceMotion', false
  ),
  failed_pin_attempts    integer not null default 0,
  pin_locked_until       timestamptz,
  is_active              boolean not null default true,
  created_by             uuid references auth.users (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- Server-verified student sessions (stores ONLY SHA-256 hash of session token).
create table if not exists public.student_sessions (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  token_hash  text not null unique,
  expires_at  timestamptz not null default (now() + interval '12 hours'),
  created_at  timestamptz not null default now()
);

-- Helpful indexes
create index if not exists idx_students_active on public.students (is_active);
create index if not exists idx_user_profiles_role on public.user_profiles (role);
create index if not exists idx_student_sessions_student on public.student_sessions (student_id);

-- Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. RBAC Helper Functions (AccessControl layer)
-- -----------------------------------------------------------------------------

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.user_profiles
  where id = (select auth.uid())
    and is_active = true
  limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('teacher', 'admin'), false);
$$;

-- -----------------------------------------------------------------------------
-- 3. Row Level Security (RLS) Policies
-- -----------------------------------------------------------------------------

alter table public.user_profiles enable row level security;
alter table public.students enable row level security;
alter table public.student_sessions enable row level security;

-- Explicit table privileges (safe with Supabase Data API settings)
revoke all on public.user_profiles from anon, public;
revoke all on public.students from anon, public;
revoke all on public.student_sessions from anon, authenticated, public;

grant select, insert, update, delete on public.user_profiles to authenticated;
-- Never grant SELECT on pin_hash to client roles
grant select (
  id, student_code, name, avatar_key, special_need_type,
  learning_preference, accessibility_settings, is_active, created_by,
  created_at, updated_at
) on public.students to authenticated;
grant update (
  student_code, name, avatar_key, special_need_type,
  learning_preference, accessibility_settings, is_active
) on public.students to authenticated;
grant delete on public.students to authenticated;

-- user_profiles: users can read their own profile; admins can manage all profiles.
drop policy if exists "user_profiles_select_own_or_admin" on public.user_profiles;
create policy "user_profiles_select_own_or_admin"
  on public.user_profiles for select
  to authenticated
  using (id = (select auth.uid()) or public.is_admin());

drop policy if exists "user_profiles_admin_insert" on public.user_profiles;
create policy "user_profiles_admin_insert"
  on public.user_profiles for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "user_profiles_admin_update" on public.user_profiles;
create policy "user_profiles_admin_update"
  on public.user_profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "user_profiles_admin_delete" on public.user_profiles;
create policy "user_profiles_admin_delete"
  on public.user_profiles for delete
  to authenticated
  using (public.is_admin());

-- students: staff can view student records (frontend never requests pin_hash).
-- Only admins can modify or delete via direct table access or RPCs.
drop policy if exists "students_select_staff" on public.students;
create policy "students_select_staff"
  on public.students for select
  to authenticated
  using (public.is_staff());

drop policy if exists "students_admin_update" on public.students;
create policy "students_admin_update"
  on public.students for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "students_admin_delete" on public.students;
create policy "students_admin_delete"
  on public.students for delete
  to authenticated
  using (public.is_admin());

-- student_sessions: no direct client access; managed strictly by SECURITY DEFINER RPCs.
drop policy if exists "student_sessions_deny_all" on public.student_sessions;
create policy "student_sessions_deny_all"
  on public.student_sessions for all
  using (false)
  with check (false);

-- -----------------------------------------------------------------------------
-- 4. Secure RPC Functions (AuthController & UserManagement layer)
-- -----------------------------------------------------------------------------

-- 4a. Safe public picker list for classroom tablet Picture Login screen.
--     Exposes ONLY display name, avatar, and non-sensitive ID (never pin_hash).
create or replace function public.list_student_avatars()
returns table (
  id uuid,
  name text,
  avatar_key text
)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.name, s.avatar_key
  from public.students s
  where s.is_active = true
  order by s.name asc;
$$;

-- 4b. Verifies a student's 4-digit PIN server-side and returns safe profile + session token.
create or replace function public.verify_student_login(
  p_student_id uuid,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students%rowtype;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz := now() + interval '12 hours';
  v_attempts integer;
  v_locked_until timestamptz;
  v_retry_seconds integer;
  v_left integer;
begin
  select *
  into v_student
  from public.students
  where id = p_student_id
    and is_active = true;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Student account not found.');
  end if;

  if v_student.pin_locked_until is not null and v_student.pin_locked_until > now() then
    v_retry_seconds := greatest(
      1,
      ceil(extract(epoch from (v_student.pin_locked_until - now())))::int
    );
    return jsonb_build_object(
      'ok', false,
      'locked', true,
      'retryAfterSeconds', v_retry_seconds,
      'lockedUntil', v_student.pin_locked_until,
      'attemptsLeft', 0,
      'error', 'Too many wrong tries. Please wait ' || v_retry_seconds || ' seconds.'
    );
  end if;

  if p_pin is null or crypt(p_pin, v_student.pin_hash) <> v_student.pin_hash then
    v_attempts := coalesce(v_student.failed_pin_attempts, 0) + 1;

    if v_attempts >= 3 then
      v_locked_until := now() + interval '30 seconds';
      update public.students
      set failed_pin_attempts = 0,
          pin_locked_until = v_locked_until
      where id = v_student.id;

      return jsonb_build_object(
        'ok', false,
        'locked', true,
        'retryAfterSeconds', 30,
        'lockedUntil', v_locked_until,
        'attemptsLeft', 0,
        'error', 'Too many wrong tries! Let''s take a 30-second break.'
      );
    end if;

    update public.students
    set failed_pin_attempts = v_attempts,
        pin_locked_until = null
    where id = v_student.id;

    v_left := 3 - v_attempts;
    return jsonb_build_object(
      'ok', false,
      'locked', false,
      'attemptsLeft', v_left,
      'error', 'Wrong PIN. ' || v_left || case when v_left = 1 then ' try' else ' tries' end || ' left.'
    );
  end if;

  update public.students
  set failed_pin_attempts = 0,
      pin_locked_until = null
  where id = v_student.id;

  -- Clean up expired sessions for this student
  delete from public.student_sessions
  where student_id = v_student.id and expires_at < now();

  -- Generate opaque random token and store only its SHA-256 hash
  v_raw_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  insert into public.student_sessions (student_id, token_hash, expires_at)
  values (v_student.id, v_token_hash, v_expires_at);

  return jsonb_build_object(
    'ok', true,
    'sessionToken', v_raw_token,
    'expiresAt', v_expires_at,
    'user', jsonb_build_object(
      'id', v_student.id,
      'studentCode', v_student.student_code,
      'name', v_student.name,
      'role', 'student',
      'avatarKey', v_student.avatar_key,
      'specialNeedType', v_student.special_need_type,
      'learningPreference', v_student.learning_preference,
      'accessibilitySettings', v_student.accessibility_settings
    )
  );
end;
$$;

-- 4c. Student updates their own accessibility settings using a verified session token.
create or replace function public.update_student_preferences(
  p_session_token text,
  p_accessibility_settings jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token_hash text;
  v_student_id uuid;
  v_updated jsonb;
begin
  if p_session_token is null or length(p_session_token) < 16 then
    return jsonb_build_object('ok', false, 'error', 'Invalid session.');
  end if;

  v_token_hash := encode(digest(p_session_token, 'sha256'), 'hex');

  select student_id
  into v_student_id
  from public.student_sessions
  where token_hash = v_token_hash
    and expires_at > now()
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Session expired. Please log in again.');
  end if;

  update public.students
  set accessibility_settings = coalesce(p_accessibility_settings, accessibility_settings)
  where id = v_student_id
  returning accessibility_settings into v_updated;

  return jsonb_build_object('ok', true, 'accessibilitySettings', v_updated);
end;
$$;

-- 4d. Revoke a student session on logout.
create or replace function public.revoke_student_session(p_session_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_session_token is not null then
    delete from public.student_sessions
    where token_hash = encode(digest(p_session_token, 'sha256'), 'hex');
  end if;
end;
$$;

-- 4e. Admin-only: create a student account with server-side bcrypt PIN hashing.
create or replace function public.admin_create_student(
  p_student_code text,
  p_name text,
  p_avatar_key text,
  p_pin text,
  p_special_need_type text,
  p_learning_preference text,
  p_accessibility_settings jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.students%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: admin role required.';
  end if;

  if p_pin is null or p_pin !~ '^\d{4}$' then
    raise exception 'PIN must be exactly 4 digits.';
  end if;

  if exists (
    select 1
    from public.students
    where pin_hash = crypt(p_pin, pin_hash)
  ) then
    raise exception 'This PIN is already used by another student. Please choose a different 4-digit PIN.';
  end if;

  insert into public.students (
    student_code,
    name,
    avatar_key,
    pin_hash,
    special_need_type,
    learning_preference,
    accessibility_settings,
    created_by
  )
  values (
    upper(trim(p_student_code)),
    trim(p_name),
    coalesce(nullif(trim(p_avatar_key), ''), 'cat'),
    crypt(p_pin, gen_salt('bf')),
    coalesce(nullif(trim(p_special_need_type), ''), 'General Learning Support'),
    coalesce(nullif(trim(p_learning_preference), ''), 'Visual & Audio'),
    coalesce(
      p_accessibility_settings,
      jsonb_build_object(
        'largeText', false,
        'highContrast', false,
        'audioCues', true,
        'reduceMotion', false
      )
    ),
    auth.uid()
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'studentCode', v_row.student_code,
    'name', v_row.name,
    'avatarKey', v_row.avatar_key,
    'specialNeedType', v_row.special_need_type,
    'learningPreference', v_row.learning_preference,
    'accessibilitySettings', v_row.accessibility_settings,
    'isActive', v_row.is_active
  );
end;
$$;

-- 4f. Admin-only: reset a student's 4-digit PIN (re-hashed server-side).
create or replace function public.admin_reset_student_pin(
  p_student_id uuid,
  p_new_pin text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: admin role required.';
  end if;

  if p_new_pin is null or p_new_pin !~ '^\d{4}$' then
    raise exception 'PIN must be exactly 4 digits.';
  end if;

  if exists (
    select 1
    from public.students
    where id <> p_student_id
      and pin_hash = crypt(p_new_pin, pin_hash)
  ) then
    raise exception 'This PIN is already used by another student. Please choose a different 4-digit PIN.';
  end if;

  update public.students
  set pin_hash = crypt(p_new_pin, gen_salt('bf')),
      failed_pin_attempts = 0,
      pin_locked_until = null
  where id = p_student_id;

  -- Invalidate old sessions when PIN changes
  delete from public.student_sessions where student_id = p_student_id;
end;
$$;

-- Revoke default PUBLIC execute on SECURITY DEFINER functions, then grant explicitly
revoke execute on function public.current_user_role() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.list_student_avatars() from public;
revoke execute on function public.verify_student_login(uuid, text) from public;
revoke execute on function public.update_student_preferences(text, jsonb) from public;
revoke execute on function public.revoke_student_session(text) from public;
revoke execute on function public.admin_create_student(text, text, text, text, text, text, jsonb) from public, anon;
revoke execute on function public.admin_reset_student_pin(uuid, text) from public, anon;

grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.list_student_avatars() to anon, authenticated;
grant execute on function public.verify_student_login(uuid, text) to anon, authenticated;
grant execute on function public.update_student_preferences(text, jsonb) to anon, authenticated;
grant execute on function public.revoke_student_session(text) to anon, authenticated;
grant execute on function public.admin_create_student(text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.admin_reset_student_pin(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Login Activity & Audit Log (Admin-only visibility)
-- -----------------------------------------------------------------------------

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
