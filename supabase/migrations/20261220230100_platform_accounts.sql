-- =============================================================================
-- Platform accounts: profiles, organizations, memberships.
--
-- Shared by every product (VentureLab now, MarketMind and StoryCraft AI later).
-- Nothing in this file may reference a product schema.
--
-- Security model (docs/security-model.md):
--   * RLS is enabled on every table, and every privilege is granted explicitly.
--   * `anon` gets nothing. `authenticated` gets only what Milestone 1 needs.
--   * Membership checks live in the `private` schema, which the Data API
--     never exposes, so they cannot be called over HTTP.
--   * Organizations and memberships are created only by the sign-up trigger in
--     Milestone 1. Team creation and invitations come in a later milestone,
--     with their own policies and tests.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- private schema: helpers used by RLS policies
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Roles inside an organization.
--   owner  : everything, including deleting the organization (later milestone)
--   admin  : manage members and settings (later milestone), delete any venture
--   member : create and edit product content
--   viewer : read only (consultant sharing work with a client)
-- ---------------------------------------------------------------------------
create type public.org_role as enum ('owner', 'admin', 'member', 'viewer');

-- ---------------------------------------------------------------------------
-- profiles: one row per Supabase Auth user
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  full_name         text check (char_length(full_name) <= 200),
  avatar_url        text check (char_length(avatar_url) <= 2000),
  country_code      char(2) check (country_code ~ '^[A-Z]{2}$'),     -- ISO 3166-1 alpha-2
  default_currency  char(3) not null default 'USD'
                    check (default_currency ~ '^[A-Z]{3}$'),         -- ISO 4217
  locale            text not null default 'en' check (char_length(locale) <= 35),
  timezone          text not null default 'UTC' check (char_length(timezone) <= 64),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- organizations: the workspace that owns product data.
-- Every user gets a personal organization at sign-up.
-- ---------------------------------------------------------------------------
create table public.organizations (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(name) between 1 and 200),
  slug              text not null unique
                    check (slug ~ '^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$'),
  is_personal       boolean not null default false,
  country_code      char(2) check (country_code ~ '^[A-Z]{2}$'),
  default_currency  char(3) not null default 'USD'
                    check (default_currency ~ '^[A-Z]{3}$'),
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- At most one personal organization per user.
create unique index organizations_one_personal_per_user
  on public.organizations (created_by) where is_personal;

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- organization_members
-- ---------------------------------------------------------------------------
create table public.organization_members (
  organization_id   uuid not null references public.organizations (id) on delete cascade,
  user_id           uuid not null references auth.users (id) on delete cascade,
  role              public.org_role not null default 'member',
  created_at        timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index organization_members_user_id_idx on public.organization_members (user_id);

-- ---------------------------------------------------------------------------
-- Membership helpers. security definer so they can read organization_members
-- without triggering that table's own RLS (prevents policy recursion).
-- They only ever answer for the calling user (auth.uid()).
-- ---------------------------------------------------------------------------
create or replace function private.org_role_of(p_org_id uuid)
returns public.org_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.organization_members m
  where m.organization_id = p_org_id
    and m.user_id = (select auth.uid());
$$;

create or replace function private.is_org_member(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select private.org_role_of(p_org_id) is not null; $$;

create or replace function private.is_org_editor(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.org_role_of(p_org_id) in ('owner', 'admin', 'member'), false); $$;

create or replace function private.is_org_admin(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.org_role_of(p_org_id) in ('owner', 'admin'), false); $$;

-- Do the two users share any organization? Used to show teammates' names.
create or replace function private.shares_org_with(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members mine
    join public.organization_members theirs
      on theirs.organization_id = mine.organization_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user_id
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.org_role_of(uuid),
  private.is_org_member(uuid),
  private.is_org_editor(uuid),
  private.is_org_admin(uuid),
  private.shares_org_with(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Sign-up: create profile, personal organization and owner membership.
-- security definer because it runs inside Supabase Auth's insert.
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id    uuid;
  v_full_name text := nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '');
  v_label     text := coalesce(v_full_name, split_part(new.email, '@', 1), 'My');
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(v_full_name, 200));

  insert into public.organizations (name, slug, is_personal, created_by)
  values (left(v_label, 185) || '''s workspace',
          'u-' || replace(new.id::text, '-', ''),
          true,
          new.id)
  returning id into v_org_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org_id, new.id, 'owner');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Account deletion removes the personal organization and, through cascades,
-- everything it owns in every product. Team organizations (later) are kept.
create or replace function private.handle_deleted_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.organizations
  where created_by = old.id and is_personal;
  return old;
end;
$$;

create trigger on_auth_user_deleted
  before delete on auth.users
  for each row execute function private.handle_deleted_user();

revoke all on function private.handle_new_user(), private.handle_deleted_user()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Privileges: explicit and minimal
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.organizations, public.organization_members
  from public, anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, country_code, default_currency, locale, timezone)
  on public.profiles to authenticated;

grant select on public.organizations to authenticated;
grant update (name, country_code, default_currency)
  on public.organizations to authenticated;

grant select on public.organization_members to authenticated;
-- No insert, update or delete on organizations or memberships for users in
-- Milestone 1: they are created by the sign-up trigger only.

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles             enable row level security;
alter table public.organizations        enable row level security;
alter table public.organization_members enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_org_with(id));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy organizations_select on public.organizations
  for select to authenticated
  using (private.is_org_member(id));

create policy organizations_update on public.organizations
  for update to authenticated
  using (private.is_org_admin(id))
  with check (private.is_org_admin(id));

create policy organization_members_select on public.organization_members
  for select to authenticated
  using (private.is_org_member(organization_id));
