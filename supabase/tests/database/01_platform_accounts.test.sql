-- Security tests for shared accounts: profiles, organizations, memberships.
-- Run with `supabase test db` (or scripts/db/test-without-docker.sh).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

-- Act as a signed-in user, the same way the API does.
create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
end $$;
create or replace function pg_temp.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'alice@example.test', '{"full_name":"Alice Moyo"}'),
  ('b0000000-0000-0000-0000-000000000002', 'bob@example.test',   '{}');

-- ---------------------------------------------------------------- sign-up
select is((select full_name from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'),
          'Alice Moyo', 'sign-up creates a profile with the given name');
select is((select count(*)::int from public.organizations
           where created_by = 'a0000000-0000-0000-0000-000000000001' and is_personal),
          1, 'sign-up creates exactly one personal organization');
select is((select m.role::text from public.organization_members m
           join public.organizations o on o.id = m.organization_id
           where o.created_by = 'a0000000-0000-0000-0000-000000000001'),
          'owner', 'the new user owns their personal organization');
select is((select name from public.organizations where created_by = 'b0000000-0000-0000-0000-000000000002'),
          'bob''s workspace', 'without a name, the workspace is named from the email');

-- ---------------------------------------------------------- structure
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname in ('public', 'venturelab') and c.relkind = 'r' and not c.relrowsecurity),
          0, 'every table in public and venturelab has RLS enabled');
select is((select count(*)::int from information_schema.role_table_grants
           where grantee = 'anon' and table_schema in ('public', 'venturelab', 'private')),
          0, 'anon has no table privileges');
select is((select count(*)::int from information_schema.role_table_grants
           where grantee = 'authenticated' and table_schema in ('public', 'venturelab')
             and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')),
          0, 'authenticated has no truncate, references or trigger privileges');
select ok(not has_schema_privilege('anon', 'private', 'usage'), 'anon cannot use the private schema');

-- -------------------------------------------------------------- isolation
select pg_temp.act_as('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.profiles), 1, 'Alice sees only her own profile');
select is((select count(*)::int from public.organizations), 1, 'Alice sees only her own organization');
select is((select count(*)::int from public.organization_members), 1, 'Alice sees only her own membership');

update public.profiles set full_name = 'Alice M.' where id = 'a0000000-0000-0000-0000-000000000001';
update public.profiles set full_name = 'hacked'   where id = 'b0000000-0000-0000-0000-000000000002';
reset role;
select is((select full_name from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'),
          'Alice M.', 'a user can update their own profile');
select is((select full_name from public.profiles where id = 'b0000000-0000-0000-0000-000000000002'),
          null, 'a user cannot update another user''s profile');

select pg_temp.act_as('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ insert into public.organizations (name, slug) values ('Team', 'team') $$,
                 '42501', null, 'users cannot create organizations in Milestone 1');
select throws_ok($$ insert into public.organization_members (organization_id, user_id, role)
                    select id, 'b0000000-0000-0000-0000-000000000002', 'member' from public.organizations $$,
                 '42501', null, 'users cannot add members in Milestone 1');
select throws_ok($$ update public.organizations set is_personal = false $$,
                 '42501', null, 'users cannot change is_personal');
select throws_ok($$ update public.organization_members set role = 'admin' $$,
                 '42501', null, 'users cannot change roles');
select throws_ok($$ delete from public.organizations $$,
                 '42501', null, 'users cannot delete organizations');
select throws_ok($$ select private.handle_new_user() $$,
                 '42501', null, 'users cannot call the sign-up trigger function');

update public.organizations set name = 'Alice Ventures';
reset role;
select is((select name from public.organizations where created_by = 'a0000000-0000-0000-0000-000000000001'),
          'Alice Ventures', 'an owner can rename their organization');

-- ------------------------------------------------------------------- anon
select pg_temp.act_as_anon();
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select private.is_org_member(gen_random_uuid()) $$, '42501', null,
                 'anon cannot call membership helpers');
reset role;

-- ------------------------------------------------------- account deletion
delete from auth.users where id = 'b0000000-0000-0000-0000-000000000002';
select is((select count(*)::int from public.organizations where slug = 'u-b0000000000000000000000000000002'),
          0, 'deleting an account deletes its personal organization');
select is((select count(*)::int from public.profiles where id = 'b0000000-0000-0000-0000-000000000002'),
          0, 'deleting an account deletes its profile');

select * from finish();
rollback;
