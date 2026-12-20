-- =============================================================================
-- Database role for the VentureLab API.
--
-- The API connects as `venturelab_api`, a role that owns nothing and has no
-- privileges of its own. For every request it opens a transaction and runs
--
--   set local role authenticated;
--   select set_config('request.jwt.claims', '<verified claims>', true);
--
-- so the query runs with exactly the rights of the signed-in user and RLS
-- applies. If the code ever forgets that step, the query fails instead of
-- seeing data (fail closed). NOINHERIT is what makes that true: membership in
-- `authenticated` gives the right to switch to it, not its privileges.
--
-- The role is created without LOGIN. Each environment enables login with a
-- password that never enters the repository (docs/development.md):
--   alter role venturelab_api with login password '...';
--
-- Privileged work that must bypass RLS (Milestone 3 worker) will get its own
-- role with narrowly granted privileges, not the service role key.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'venturelab_api') then
    create role venturelab_api nologin noinherit;
  end if;
end;
$$;

grant authenticated to venturelab_api;

comment on role venturelab_api is
  'VentureLab API connection role. No own privileges; switches to authenticated per request.';
