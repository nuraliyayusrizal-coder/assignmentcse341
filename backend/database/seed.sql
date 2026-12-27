-- =============================================================================
-- PPDK USM Digital Learning Platform — Optional Seed Data for Demo/Testing
-- Run AFTER schema.sql in Supabase SQL Editor.
-- =============================================================================

-- Make sure pgcrypto functions are found whether installed in 'extensions' or 'public'
set search_path = public, extensions;

-- Sample students (PINs are hashed with bcrypt via pgcrypto)
insert into public.students (
  student_code, name, avatar_key, pin_hash, special_need_type, learning_preference
)
values
  ('STU-001', 'Amina',   'cat',   crypt('1234', gen_salt('bf')), 'Mild Intellectual Difficulty', 'Visual & Audio'),
  ('STU-002', 'Daniel',  'dino',  crypt('2580', gen_salt('bf')), 'Autism Spectrum',              'Visual & Interactive'),
  ('STU-003', 'Haziq',   'bear',  crypt('1122', gen_salt('bf')), 'Speech & Communication',       'Audio Guided'),
  ('STU-004', 'Siti',    'bunny', crypt('4321', gen_salt('bf')), 'Mild Intellectual Difficulty', 'Repetitive Practice')
on conflict (student_code) do nothing;

-- =============================================================================
-- Creating Teacher & Administrator Accounts in Supabase Auth:
-- 1. Go to Supabase Dashboard -> Authentication -> Users -> "Add user"
--    Create:
--      - teacher@ppdk-usm.edu.my  (role: teacher)
--      - admin@ppdk-usm.edu.my    (role: admin)
-- 2. Copy each user's UUID from Authentication -> Users, then run:
--
-- insert into public.user_profiles (id, staff_code, name, email, role)
-- values
--   ('<TEACHER_AUTH_UUID>', 'TCH-001', 'Cikgu Nurul',   'teacher@ppdk-usm.edu.my', 'teacher'),
--   ('<ADMIN_AUTH_UUID>',   'ADM-001', 'PPDK Admin',    'admin@ppdk-usm.edu.my',   'admin')
-- on conflict (id) do nothing;
-- =============================================================================
