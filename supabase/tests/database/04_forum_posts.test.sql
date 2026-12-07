-- RLS tests: public.forum_posts
-- Students post in their own name and edit or delete only their own posts.
-- Admins can delete any post for moderation. Anonymous visitors cannot read.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(8);

-- Setup (as postgres)
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('11111111-1111-1111-1111-111111111111', 'alice@test.local', '{"full_name":"Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@test.local',   '{"full_name":"Bob"}'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

INSERT INTO public.modules (id, code, title, subject) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'TST1001', 'Test Module', 'Testing');
INSERT INTO public.forum_posts (id, module_id, author_id, content) VALUES
  ('ffffffff-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Alice post'),
  ('ffffffff-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Bob post');

-- Act as Bob
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

SELECT is(
  (SELECT count(*) FROM public.forum_posts)::int,
  2,
  'A student can read forum posts'
);

SELECT lives_ok(
  $$INSERT INTO public.forum_posts (module_id, author_id, content)
    VALUES ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Bob again')$$,
  'A student can post in their own name'
);

SELECT throws_ok(
  $$INSERT INTO public.forum_posts (module_id, author_id, content)
    VALUES ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Pretending to be Alice')$$,
  '42501', NULL,
  'A student cannot post in another student''s name'
);

UPDATE public.forum_posts SET content = 'Hacked'
  WHERE id = 'ffffffff-0000-0000-0000-000000000001';
SELECT is(
  (SELECT content FROM public.forum_posts WHERE id = 'ffffffff-0000-0000-0000-000000000001'),
  'Alice post',
  'A student cannot edit another student''s post'
);

DELETE FROM public.forum_posts WHERE id = 'ffffffff-0000-0000-0000-000000000001';
SELECT is(
  (SELECT count(*) FROM public.forum_posts WHERE id = 'ffffffff-0000-0000-0000-000000000001')::int,
  1,
  'A student cannot delete another student''s post'
);

UPDATE public.forum_posts SET content = 'Bob post (edited)'
  WHERE id = 'ffffffff-0000-0000-0000-000000000002';
SELECT is(
  (SELECT content FROM public.forum_posts WHERE id = 'ffffffff-0000-0000-0000-000000000002'),
  'Bob post (edited)',
  'A student can edit their own post'
);

-- Act as the admin
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

DELETE FROM public.forum_posts WHERE id = 'ffffffff-0000-0000-0000-000000000001';
SELECT is(
  (SELECT count(*) FROM public.forum_posts WHERE id = 'ffffffff-0000-0000-0000-000000000001')::int,
  0,
  'An admin can delete any post'
);

-- Act as an anonymous visitor
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is(
  (SELECT count(*) FROM public.forum_posts)::int,
  0,
  'Anonymous visitors cannot read forum posts'
);

SELECT * FROM finish();
ROLLBACK;
