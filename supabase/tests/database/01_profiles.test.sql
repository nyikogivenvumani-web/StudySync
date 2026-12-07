-- RLS tests: public.profiles
-- Students can read profiles and edit only their own, and cannot make
-- themselves admin. Anonymous visitors cannot read profiles.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(8);

-- Setup (as postgres): two students and one admin. The auth trigger
-- creates a profile for each new auth user.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('11111111-1111-1111-1111-111111111111', 'alice@test.local', '{"full_name":"Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@test.local',   '{"full_name":"Bob"}'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

SELECT is(
  (SELECT role FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111')::text,
  'student',
  'Sign-up trigger creates a student profile'
);

-- Act as Alice
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*) FROM public.profiles WHERE id IN (
    '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'))::int,
  2,
  'A student can read other students'' profiles'
);

UPDATE public.profiles SET full_name = 'Alice Updated'
  WHERE id = '11111111-1111-1111-1111-111111111111';
SELECT is(
  (SELECT full_name FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111'),
  'Alice Updated',
  'A student can update their own profile'
);

UPDATE public.profiles SET full_name = 'Hacked'
  WHERE id = '22222222-2222-2222-2222-222222222222';
SELECT is(
  (SELECT full_name FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222'),
  'Bob',
  'A student cannot update another student''s profile'
);

SELECT throws_ok(
  $$UPDATE public.profiles SET role = 'admin' WHERE id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  'Only admins can change a user role',
  'A student cannot promote themselves to admin'
);

SELECT ok(
  NOT public.is_admin(),
  'is_admin() is false for a student'
);

-- Act as the admin
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
SELECT ok(public.is_admin(), 'is_admin() is true for an admin');

-- Act as an anonymous visitor
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is(
  (SELECT count(*) FROM public.profiles)::int,
  0,
  'Anonymous visitors cannot read profiles'
);

SELECT * FROM finish();
ROLLBACK;
