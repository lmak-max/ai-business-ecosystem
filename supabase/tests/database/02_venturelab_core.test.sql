-- Security and integrity tests for VentureLab ventures, briefs and tasks.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(29);

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- Alice owns a workspace; Carol is a viewer in it and Dan a member.
-- Bob is an outsider. (Team membership is inserted directly here, since
-- invitations are a later milestone.)
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@example.test'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@example.test'),
  ('c0000000-0000-0000-0000-000000000003', 'carol@example.test'),
  ('d0000000-0000-0000-0000-000000000004', 'dan@example.test');

create temp table ids as
  select (select id from public.organizations where created_by = 'a0000000-0000-0000-0000-000000000001') as alice_org,
         (select id from public.organizations where created_by = 'b0000000-0000-0000-0000-000000000002') as bob_org,
         null::uuid as venture_a,
         null::uuid as venture_d;
grant select on ids to authenticated;

insert into public.organization_members (organization_id, user_id, role)
select alice_org, 'c0000000-0000-0000-0000-000000000003'::uuid, 'viewer'::public.org_role from ids
union all
select alice_org, 'd0000000-0000-0000-0000-000000000004'::uuid, 'member'::public.org_role from ids;

-- ----------------------------------------------------------- ventures
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001');
select lives_ok($$ insert into venturelab.ventures (organization_id, name, currency_code)
                   select alice_org, 'Solar kiosks', 'ZWG' from ids $$,
                'an owner can create a venture in their organization');
select throws_ok($$ insert into venturelab.ventures (organization_id, name) select bob_org, 'Sneaky' from ids $$,
                 '42501', null, 'a user cannot create a venture in someone else''s organization');
select throws_ok($$ insert into venturelab.ventures (organization_id, name, created_by)
                    select alice_org, 'Spoof', 'b0000000-0000-0000-0000-000000000002' from ids $$,
                 '42501', null, 'created_by cannot be supplied by the caller');
select throws_ok($$ update venturelab.ventures set organization_id = (select bob_org from ids) $$,
                 '42501', null, 'a venture cannot be moved to another organization');
select throws_ok($$ insert into venturelab.ventures (organization_id, name) select alice_org, '   ' from ids $$,
                 '23514', null, 'a blank venture name is rejected');
reset role;
update ids set venture_a = (select id from venturelab.ventures where name = 'Solar kiosks');
select is((select created_by from venturelab.ventures where id = (select venture_a from ids)),
          'a0000000-0000-0000-0000-000000000001'::uuid, 'created_by is set from the signed-in user');

-- Outsider
select pg_temp.act_as('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from venturelab.ventures), 0, 'an outsider sees no ventures');
update venturelab.ventures set name = 'hacked';
delete from venturelab.ventures;
reset role;
select is((select name from venturelab.ventures where id = (select venture_a from ids)),
          'Solar kiosks', 'an outsider cannot update or delete a venture');

-- --------------------------------------------------------------- briefs
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001');
insert into venturelab.venture_briefs (venture_id, problem) values ((select venture_a from ids), 'Unreliable power');
insert into venturelab.venture_briefs (venture_id, problem) values ((select venture_a from ids), 'Unreliable power for shops');
select results_eq($$ select version from venturelab.venture_briefs order by version $$,
                  array[1, 2], 'brief versions are numbered automatically');
select throws_ok($$ insert into venturelab.venture_briefs (venture_id, version, problem)
                    values ((select venture_a from ids), 99, 'x') $$,
                 '42501', null, 'the version number cannot be supplied by the caller');
select throws_ok($$ update venturelab.venture_briefs set problem = 'rewritten' $$,
                 '42501', null, 'briefs cannot be edited after saving');
select throws_ok($$ delete from venturelab.venture_briefs $$,
                 '42501', null, 'briefs cannot be deleted by users');
select is((select created_by from venturelab.venture_briefs where version = 2),
          'a0000000-0000-0000-0000-000000000001'::uuid, 'brief author is set from the signed-in user');
reset role;

select pg_temp.act_as('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from venturelab.venture_briefs), 0, 'an outsider sees no briefs');
select throws_ok($$ insert into venturelab.venture_briefs (venture_id, problem)
                    values ((select venture_a from ids), 'x') $$,
                 '42501', null, 'an outsider cannot add a brief');
reset role;

-- ---------------------------------------------------------------- tasks
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001');
insert into venturelab.venture_tasks (venture_id, title, status)
values ((select venture_a from ids), 'Interview ten shop owners', 'done');
select isnt((select completed_at from venturelab.venture_tasks), null, 'a done task gets completed_at');
update venturelab.venture_tasks set status = 'todo';
select is((select completed_at from venturelab.venture_tasks), null, 'reopening a task clears completed_at');
select throws_ok($$ insert into venturelab.venture_tasks (venture_id, title, assignee_id)
                    values ((select venture_a from ids), 'x', 'b0000000-0000-0000-0000-000000000002') $$,
                 '23514', null, 'a task cannot be assigned to a non-member');
select lives_ok($$ insert into venturelab.venture_tasks (venture_id, title, assignee_id)
                   values ((select venture_a from ids), 'Pricing survey', 'd0000000-0000-0000-0000-000000000004') $$,
                'a task can be assigned to a member');
reset role;

select pg_temp.act_as('b0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from venturelab.venture_tasks), 0, 'an outsider sees no tasks');
reset role;

-- --------------------------------------------------------------- viewer
select pg_temp.act_as('c0000000-0000-0000-0000-000000000003');
select is((select count(*)::int from venturelab.ventures), 1, 'a viewer can read the organization''s ventures');
select is((select count(*)::int from venturelab.venture_briefs), 2, 'a viewer can read briefs');
select throws_ok($$ insert into venturelab.venture_tasks (venture_id, title)
                    values ((select venture_a from ids), 'viewer task') $$,
                 '42501', null, 'a viewer cannot add tasks');
select throws_ok($$ insert into venturelab.ventures (organization_id, name) select alice_org, 'viewer venture' from ids $$,
                 '42501', null, 'a viewer cannot create ventures');
update venturelab.ventures set name = 'viewer edit';
reset role;
select is((select name from venturelab.ventures where id = (select venture_a from ids)),
          'Solar kiosks', 'a viewer cannot edit a venture');

-- ------------------------------------------------- member delete rules
select pg_temp.act_as('d0000000-0000-0000-0000-000000000004');
insert into venturelab.ventures (organization_id, name)
select alice_org, 'Dan''s idea' from ids;
reset role;
update ids set venture_d = (select id from venturelab.ventures where name = 'Dan''s idea');
select pg_temp.act_as('d0000000-0000-0000-0000-000000000004');
delete from venturelab.ventures where id = (select venture_a from ids);
delete from venturelab.ventures where id = (select venture_d from ids);
reset role;
select is((select count(*)::int from venturelab.ventures where id = (select venture_a from ids)),
          1, 'a member cannot delete someone else''s venture');
select is((select count(*)::int from venturelab.ventures where id = (select venture_d from ids)),
          0, 'a member can delete their own venture');

-- ------------------------------------------------------- API database role
select ok(not has_schema_privilege('venturelab_api', 'venturelab', 'usage'),
          'the API role has no access of its own to venturelab');
select ok(pg_has_role('venturelab_api', 'authenticated', 'member')
          and not pg_has_role('venturelab_api', 'authenticated', 'usage'),
          'the API role can switch to authenticated but does not inherit its rights');

select * from finish();
rollback;
