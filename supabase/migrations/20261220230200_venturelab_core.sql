-- =============================================================================
-- VentureLab core: ventures, versioned briefs, tasks.
--
-- Everything VentureLab owns lives in the `venturelab` schema. The schema is
-- not exposed through the Supabase Data API; the VentureLab API reaches it as
-- the `authenticated` role with the caller's JWT claims, so RLS applies to
-- every query (docs/security-model.md). The schema boundary is organisation,
-- not security: RLS and explicit grants are what enforce access.
--
-- Agent, research, financial and report tables arrive in the milestones that
-- first use them.
-- =============================================================================

create schema if not exists venturelab;
revoke all on schema venturelab from public;
grant usage on schema venturelab to authenticated;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type venturelab.venture_stage as enum (
  'idea', 'research', 'validation', 'planning', 'launch', 'growth'
);
create type venturelab.venture_status as enum ('active', 'paused', 'archived');
create type venturelab.task_status   as enum ('todo', 'in_progress', 'blocked', 'done', 'cancelled');
create type venturelab.task_priority as enum ('low', 'medium', 'high', 'urgent');

-- ---------------------------------------------------------------------------
-- ventures
-- ---------------------------------------------------------------------------
create table venturelab.ventures (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations (id) on delete cascade,
  created_by        uuid references auth.users (id) on delete set null,
  name              text not null check (char_length(btrim(name)) between 1 and 200),
  tagline           text check (char_length(tagline) <= 300),
  description       text check (char_length(description) <= 10000),
  industry          text check (char_length(industry) <= 200),       -- free text for now
  country_code      char(2) check (country_code ~ '^[A-Z]{2}$'),      -- primary market, ISO 3166-1
  target_markets    char(2)[] not null default '{}'
                    check (cardinality(target_markets) <= 50),
  currency_code     char(3) not null default 'USD'
                    check (currency_code ~ '^[A-Z]{3}$'),             -- ISO 4217
  startup_capital   numeric(18, 2) check (startup_capital >= 0),      -- in currency_code
  stage             venturelab.venture_stage  not null default 'idea',
  status            venturelab.venture_status not null default 'active',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index ventures_organization_idx on venturelab.ventures (organization_id, updated_at desc);
create index ventures_created_by_idx   on venturelab.ventures (created_by);

create trigger ventures_set_updated_at
  before update on venturelab.ventures
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- venture_briefs: an append-only history of the venture's description.
-- Each save adds a new version; the current brief is the highest version.
-- Rows are never updated or deleted by users, so past AI assessments can
-- always point at exactly what they read.
-- ---------------------------------------------------------------------------
create table venturelab.venture_briefs (
  id                  uuid primary key default gen_random_uuid(),
  venture_id          uuid not null references venturelab.ventures (id) on delete cascade,
  version             integer not null check (version > 0),
  problem             text check (char_length(problem) <= 10000),
  solution            text check (char_length(solution) <= 10000),
  target_customers    text check (char_length(target_customers) <= 10000),
  value_proposition   text check (char_length(value_proposition) <= 10000),
  revenue_model       text check (char_length(revenue_model) <= 10000),
  competitors_known   text check (char_length(competitors_known) <= 10000),
  founder_context     text check (char_length(founder_context) <= 10000),
  key_assumptions     jsonb not null default '[]'::jsonb
                      check (jsonb_typeof(key_assumptions) = 'array'),
  change_note         text check (char_length(change_note) <= 500),
  created_by          uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  unique (venture_id, version)
);

-- Assign the next version number. Locks the venture row so two saves at the
-- same moment get consecutive numbers instead of failing.
create or replace function private.venture_briefs_assign_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from venturelab.ventures where id = new.venture_id for update;
  select coalesce(max(b.version), 0) + 1
    into new.version
    from venturelab.venture_briefs b
   where b.venture_id = new.venture_id;
  new.created_by := (select auth.uid());
  new.created_at := now();
  return new;
end;
$$;

create trigger venture_briefs_assign_version
  before insert on venturelab.venture_briefs
  for each row execute function private.venture_briefs_assign_version();

-- Touch the venture so "recently updated" lists reflect brief edits.
create or replace function private.venture_briefs_touch_venture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update venturelab.ventures set updated_at = now() where id = new.venture_id;
  return null;
end;
$$;

create trigger venture_briefs_touch_venture
  after insert on venturelab.venture_briefs
  for each row execute function private.venture_briefs_touch_venture();

-- ---------------------------------------------------------------------------
-- venture_tasks: next steps for a venture
-- ---------------------------------------------------------------------------
create table venturelab.venture_tasks (
  id                  uuid primary key default gen_random_uuid(),
  venture_id          uuid not null references venturelab.ventures (id) on delete cascade,
  title               text not null check (char_length(btrim(title)) between 1 and 300),
  description         text check (char_length(description) <= 5000),
  status              venturelab.task_status   not null default 'todo',
  priority            venturelab.task_priority not null default 'medium',
  assignee_id         uuid references auth.users (id) on delete set null,
  due_date            date,
  completed_at        timestamptz,
  sort_order          integer not null default 0,
  created_by          uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index venture_tasks_venture_idx  on venturelab.venture_tasks (venture_id, status, sort_order);
create index venture_tasks_assignee_idx on venturelab.venture_tasks (assignee_id) where assignee_id is not null;

create trigger venture_tasks_set_updated_at
  before update on venturelab.venture_tasks
  for each row execute function private.set_updated_at();

create or replace function private.venture_tasks_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- completed_at follows status
  if new.status = 'done' and new.completed_at is null then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;

  -- an assignee must belong to the venture's organization
  if new.assignee_id is not null and not exists (
    select 1
    from venturelab.ventures v
    join public.organization_members m on m.organization_id = v.organization_id
    where v.id = new.venture_id and m.user_id = new.assignee_id
  ) then
    raise exception 'Task assignee must be a member of the venture''s organization'
      using errcode = 'check_violation';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
  end if;
  return new;
end;
$$;

create trigger venture_tasks_before_write
  before insert or update on venturelab.venture_tasks
  for each row execute function private.venture_tasks_before_write();

-- ---------------------------------------------------------------------------
-- Access helpers keyed on a venture
-- ---------------------------------------------------------------------------
create or replace function private.can_read_venture(p_venture_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from venturelab.ventures v
    where v.id = p_venture_id and private.is_org_member(v.organization_id)
  );
$$;

create or replace function private.can_edit_venture(p_venture_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from venturelab.ventures v
    where v.id = p_venture_id and private.is_org_editor(v.organization_id)
  );
$$;

revoke all on function
  private.can_read_venture(uuid),
  private.can_edit_venture(uuid),
  private.venture_briefs_assign_version(),
  private.venture_briefs_touch_venture(),
  private.venture_tasks_before_write()
from public, anon, authenticated;
grant execute on function private.can_read_venture(uuid), private.can_edit_venture(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges: explicit and minimal
-- ---------------------------------------------------------------------------
revoke all on all tables in schema venturelab from public, anon, authenticated;

grant select, delete on venturelab.ventures to authenticated;
grant insert (organization_id, name, tagline, description, industry, country_code,
              target_markets, currency_code, startup_capital, stage, status)
  on venturelab.ventures to authenticated;
grant update (name, tagline, description, industry, country_code,
              target_markets, currency_code, startup_capital, stage, status)
  on venturelab.ventures to authenticated;

-- Briefs are append-only for users.
grant select on venturelab.venture_briefs to authenticated;
grant insert (venture_id, problem, solution, target_customers, value_proposition,
              revenue_model, competitors_known, founder_context, key_assumptions, change_note)
  on venturelab.venture_briefs to authenticated;

grant select, delete on venturelab.venture_tasks to authenticated;
grant insert (venture_id, title, description, status, priority, assignee_id, due_date, sort_order)
  on venturelab.venture_tasks to authenticated;
grant update (title, description, status, priority, assignee_id, due_date, sort_order)
  on venturelab.venture_tasks to authenticated;

-- ventures.created_by is set from the caller, never from input.
create or replace function private.ventures_set_creator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_by := (select auth.uid());
  return new;
end;
$$;
revoke all on function private.ventures_set_creator() from public, anon, authenticated;

create trigger ventures_set_creator
  before insert on venturelab.ventures
  for each row execute function private.ventures_set_creator();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table venturelab.ventures       enable row level security;
alter table venturelab.venture_briefs enable row level security;
alter table venturelab.venture_tasks  enable row level security;

create policy ventures_select on venturelab.ventures
  for select to authenticated
  using (private.is_org_member(organization_id));

create policy ventures_insert on venturelab.ventures
  for insert to authenticated
  with check (private.is_org_editor(organization_id));

create policy ventures_update on venturelab.ventures
  for update to authenticated
  using (private.is_org_editor(organization_id))
  with check (private.is_org_editor(organization_id));

-- Admins and owners delete any venture; members delete only their own.
create policy ventures_delete on venturelab.ventures
  for delete to authenticated
  using (
    private.is_org_admin(organization_id)
    or (created_by = (select auth.uid()) and private.is_org_editor(organization_id))
  );

create policy venture_briefs_select on venturelab.venture_briefs
  for select to authenticated
  using (private.can_read_venture(venture_id));

create policy venture_briefs_insert on venturelab.venture_briefs
  for insert to authenticated
  with check (private.can_edit_venture(venture_id));

create policy venture_tasks_select on venturelab.venture_tasks
  for select to authenticated
  using (private.can_read_venture(venture_id));

create policy venture_tasks_insert on venturelab.venture_tasks
  for insert to authenticated
  with check (private.can_edit_venture(venture_id));

create policy venture_tasks_update on venturelab.venture_tasks
  for update to authenticated
  using (private.can_edit_venture(venture_id))
  with check (private.can_edit_venture(venture_id));

create policy venture_tasks_delete on venturelab.venture_tasks
  for delete to authenticated
  using (private.can_edit_venture(venture_id));
