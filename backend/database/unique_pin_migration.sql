-- =============================================================================
-- PPDK USM — Module 1 Upgrade: Unique 4-digit Student PIN Check
-- Rejects duplicate PINs when Admin adds a student or resets a student's PIN.
-- =============================================================================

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

  delete from public.student_sessions where student_id = p_student_id;
end;
$$;

revoke execute on function public.admin_create_student(text, text, text, text, text, text, jsonb) from public, anon;
revoke execute on function public.admin_reset_student_pin(uuid, text) from public, anon;
grant execute on function public.admin_create_student(text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.admin_reset_student_pin(uuid, text) to authenticated;
