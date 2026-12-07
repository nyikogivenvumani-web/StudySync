-- RLS tests: public.rooms, room_participants, study_statuses, room_timers,
-- checklist_items
-- Students join rooms and set statuses only for themselves. The shared room
-- checklist can be edited only by an item's creator (or an admin), and only
-- while the room is open.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(14);

-- Setup (as postgres)
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('11111111-1111-1111-1111-111111111111', 'alice@test.local', '{"full_name":"Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@test.local',   '{"full_name":"Bob"}'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

INSERT INTO public.modules (id, code, title, subject) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'TST1001', 'Test Module', 'Testing');
INSERT INTO public.rooms (id, module_id, created_by, status) VALUES
  ('dddddddd-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'open'),
  ('dddddddd-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'closed');
INSERT INTO public.checklist_items (id, room_id, created_by, title) VALUES
  ('eeeeeeee-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Alice task'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Alice task in closed room'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Bob task');

-- Act as Alice
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

-- Rooms, participants, statuses and timers
SELECT throws_ok(
  $$INSERT INTO public.rooms (module_id, created_by)
    VALUES ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111')$$,
  '42501', NULL,
  'A student cannot create a room directly'
);

SELECT lives_ok(
  $$INSERT INTO public.room_participants (room_id, user_id)
    VALUES ('dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111')$$,
  'A student can join a room themselves'
);

SELECT throws_ok(
  $$INSERT INTO public.room_participants (room_id, user_id)
    VALUES ('dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222')$$,
  '42501', NULL,
  'A student cannot add another student to a room'
);

SELECT throws_ok(
  $$INSERT INTO public.study_statuses (room_id, user_id, status)
    VALUES ('dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Sleeping')$$,
  '42501', NULL,
  'A student cannot set another student''s study status'
);

SELECT throws_ok(
  $$INSERT INTO public.room_timers (room_id, is_running)
    VALUES ('dddddddd-0000-0000-0000-000000000001', true)$$,
  '42501', NULL,
  'A student cannot control the room timer'
);

-- Checklist
SELECT is(
  (SELECT count(*) FROM public.checklist_items WHERE room_id = 'dddddddd-0000-0000-0000-000000000001')::int,
  2,
  'A student can read the shared checklist of a room'
);

SELECT lives_ok(
  $$INSERT INTO public.checklist_items (room_id, created_by, title)
    VALUES ('dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'New task')$$,
  'A student can add a checklist item to an open room'
);

SELECT throws_ok(
  $$INSERT INTO public.checklist_items (room_id, created_by, title)
    VALUES ('dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Fake Bob task')$$,
  '42501', NULL,
  'A student cannot add a checklist item in another student''s name'
);

SELECT throws_ok(
  $$INSERT INTO public.checklist_items (room_id, created_by, title)
    VALUES ('dddddddd-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Late task')$$,
  '42501', NULL,
  'A student cannot add a checklist item to a closed room'
);

UPDATE public.checklist_items SET is_completed = true
  WHERE id = 'eeeeeeee-0000-0000-0000-000000000003';
SELECT is(
  (SELECT is_completed FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000003'),
  false,
  'A student cannot tick off another student''s checklist item'
);

DELETE FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000003';
SELECT is(
  (SELECT count(*) FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000003')::int,
  1,
  'A student cannot delete another student''s checklist item'
);

UPDATE public.checklist_items SET is_completed = true
  WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
SELECT is(
  (SELECT is_completed FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000001'),
  true,
  'A student can tick off their own checklist item in an open room'
);

UPDATE public.checklist_items SET title = 'Edited after close'
  WHERE id = 'eeeeeeee-0000-0000-0000-000000000002';
SELECT is(
  (SELECT title FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000002'),
  'Alice task in closed room',
  'A student cannot edit their checklist item after the room is closed'
);

-- Act as the admin
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

DELETE FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000003';
SELECT is(
  (SELECT count(*) FROM public.checklist_items WHERE id = 'eeeeeeee-0000-0000-0000-000000000003')::int,
  0,
  'An admin can delete any checklist item in an open room'
);

SELECT * FROM finish();
ROLLBACK;
