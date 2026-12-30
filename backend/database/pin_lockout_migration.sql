-- =============================================================================
-- PPDK USM — Module 1 Upgrade: Wrong PIN Lockout (3 attempts -> 30s cooldown)
-- =============================================================================

alter table public.students
  add column if not exists failed_pin_attempts integer not null default 0,
  add column if not exists pin_locked_until timestamptz;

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

  -- Check if account is temporarily locked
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

  -- Check PIN against bcrypt hash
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

  -- Correct PIN: clear any previous failed attempts / lock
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

  update public.students
  set pin_hash = crypt(p_new_pin, gen_salt('bf')),
      failed_pin_attempts = 0,
      pin_locked_until = null
  where id = p_student_id;

  -- Invalidate old sessions when PIN changes
  delete from public.student_sessions where student_id = p_student_id;
end;
$$;

revoke execute on function public.verify_student_login(uuid, text) from public;
revoke execute on function public.admin_reset_student_pin(uuid, text) from public, anon;
grant execute on function public.verify_student_login(uuid, text) to anon, authenticated;
grant execute on function public.admin_reset_student_pin(uuid, text) to authenticated;
