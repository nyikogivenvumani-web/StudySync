-- RLS tests: public.modules, public.student_modules, public.module_requests
-- Only admins manage the module catalogue. Students manage and see only their
-- own enrolments and module requests, and cannot approve their own requests.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(12);

-- Setup (as postgres)
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('11111111-1111-1111-1111-111111111111', 'alice@test.local', '{"full_name":"Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@test.local',   '{"full_name":"Bob"}'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

INSERT INTO public.modules (id, code, title, subject) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'TST1001', 'Test Module', 'Testing');
INSERT INTO public.student_modules (user_id, module_id) VALUES
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001');
INSERT INTO public.module_requests (id, user_id, code, title) VALUES
  ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'REQ1001', 'Alice request'),
  ('cccccccc-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'REQ2001', 'Bob request');

-- Act as Alice
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

-- Modules catalogue
SELECT is(
  (SELECT count(*) FROM public.modules WHERE code = 'TST1001')::int,
  1,
  'A student can read the module catalogue'
);

SELECT throws_ok(
  $$INSERT INTO public.modules (code, title, subject) VALUES ('HACK101', 'Hack', 'Hack')$$,
  '42501', NULL,
  'A student cannot add a module'
);

UPDATE public.modules SET title = 'Hacked' WHERE code = 'TST1001';
SELECT is(
  (SELECT title FROM public.modules WHERE code = 'TST1001'),
  'Test Module',
  'A student cannot edit a module'
);

-- Enrolments
SELECT lives_ok(
  $$INSERT INTO public.student_modules (user_id, module_id)
    VALUES ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
  'A student can enrol themselves in a module'
);

SELECT throws_ok(
  $$INSERT INTO public.student_modules (user_id, module_id)
    VALUES ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
  '42501', NULL,
  'A student cannot enrol another student'
);

SELECT is(
  (SELECT count(*) FROM public.student_modules WHERE user_id = '22222222-2222-2222-2222-222222222222')::int,
  0,
  'A student cannot see another student''s enrolments'
);

-- Module requests
SELECT is(
  (SELECT count(*) FROM public.module_requests)::int,
  1,
  'A student sees only their own module requests'
);

SELECT throws_ok(
  $$INSERT INTO public.module_requests (user_id, code) VALUES ('22222222-2222-2222-2222-222222222222', 'FAKE101')$$,
  '42501', NULL,
  'A student cannot create a module request for someone else'
);

UPDATE public.module_requests SET status = 'approved'
  WHERE id = 'cccccccc-0000-0000-0000-000000000001';
SELECT is(
  (SELECT status FROM public.module_requests WHERE id = 'cccccccc-0000-0000-0000-000000000001')::text,
  'pending',
  'A student cannot approve their own module request'
);

-- Act as the admin
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

SELECT lives_ok(
  $$INSERT INTO public.modules (code, title, subject) VALUES ('ADM1001', 'Admin Module', 'Admin')$$,
  'An admin can add a module'
);

SELECT is(
  (SELECT count(*) FROM public.student_modules WHERE user_id = '22222222-2222-2222-2222-222222222222')::int,
  1,
  'An admin can see any student''s enrolments'
);

UPDATE public.module_requests SET status = 'approved'
  WHERE id = 'cccccccc-0000-0000-0000-000000000002';
SELECT is(
  (SELECT status FROM public.module_requests WHERE id = 'cccccccc-0000-0000-0000-000000000002')::text,
  'approved',
  'An admin can approve a module request'
);

SELECT * FROM finish();
ROLLBACK;
