-- =============================================================================
-- Vote Daily (/vd) — isolated collaboration board
-- Migration 043
--
-- New tables only. This migration does not alter Nathan's personal
-- Wild Success tables, policies, or routes.
--
-- Apply this file to the Supabase project. It also creates the private
-- storage bucket `vd-resources`.
-- =============================================================================

-- Who may open /vd. Pending rows are email invitations (user_id is null
-- until the person accepts). vd_only marks an invitation that should not
-- grant the rest of the app; the app still lets full and admin accounts
-- through, and anyone who already belongs to a mission.
create table public.vd_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users on delete cascade,
  email text not null check (email = lower(email)),
  display_name text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  vd_only boolean not null default true,
  invite_token uuid unique default gen_random_uuid(),
  invited_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (email)
);

-- One shared goal for the workspace. id is fixed at 1.
create table public.vd_goal (
  id integer primary key default 1 check (id = 1),
  line1 text not null default '',
  line2 text not null default '',
  mission_name text not null default 'Vote Daily',
  mission_description text not null default '',
  baseline_set boolean not null default false,
  baseline_set_at timestamptz,
  next_milestone text not null default '',
  version integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now()
);

create table public.vd_factors (
  id uuid primary key default gen_random_uuid(),
  factor_type text not null check (factor_type in ('wild_success', 'driver', 'constraint', 'fact', 'assumption')),
  title text not null,
  detail text not null default '',
  status text not null default 'active' check (status in ('active', 'resolved')),
  assumption_state text check (assumption_state is null or assumption_state in ('untested', 'confirmed', 'disproven')),
  version integer not null default 1 check (version >= 1),
  sort_order integer not null default 0,
  created_by uuid references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vd_coas (
  id uuid primary key default gen_random_uuid(),
  do_text text not null,
  in_order_to text not null,
  placement text not null default 'next' check (placement in ('now', 'next', 'later')),
  status text not null default 'active' check (status in ('active', 'shelved')),
  close_out_why text not null default '',
  close_out_learned text not null default '',
  resource_needs text not null default '',
  version integer not null default 1 check (version >= 1),
  sort_order integer not null default 0,
  created_by uuid references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vd_coa_factor_links (
  coa_id uuid not null references public.vd_coas on delete cascade,
  factor_id uuid not null references public.vd_factors on delete cascade,
  primary key (coa_id, factor_id)
);

create table public.vd_commitments (
  id uuid primary key default gen_random_uuid(),
  coa_id uuid not null references public.vd_coas on delete cascade,
  person_id uuid references auth.users on delete set null,
  week_start date not null,
  title text not null,
  status text not null default 'open' check (status in ('open', 'claimed', 'done', 'missed')),
  note text not null default '',
  version integer not null default 1 check (version >= 1),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  claimed_at timestamptz,
  completed_at timestamptz
);

create table public.vd_call_prep (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references auth.users on delete cascade,
  week_start date not null,
  read_text text not null default '',
  consider_text text not null default '',
  give_input_text text not null default '',
  do_text text not null default '',
  version integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now(),
  unique (person_id, week_start)
);

create table public.vd_decisions (
  id uuid primary key default gen_random_uuid(),
  body text not null,
  status text not null default 'open' check (status in ('open', 'made')),
  note text not null default '',
  version integer not null default 1 check (version >= 1),
  created_by uuid references auth.users on delete set null,
  decided_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vd_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  note text not null default '',
  kind text not null check (kind in ('file', 'link', 'note')),
  url text not null default '',
  storage_path text not null default '',
  content_type text not null default '',
  version integer not null default 1 check (version >= 1),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

-- Append-only history. The trigger below rejects update and delete.
create table public.vd_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users on delete set null,
  actor_label text not null,
  via_agent boolean not null default false,
  action text not null,
  summary text not null,
  entity_type text,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create table public.vd_agent_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  label text not null default 'Agent',
  token_hash text not null unique,
  token_prefix text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_used_at timestamptz
);

create index vd_factors_type_idx on public.vd_factors (factor_type, sort_order);
create index vd_coas_placement_idx on public.vd_coas (placement, status, sort_order);
create index vd_links_factor_idx on public.vd_coa_factor_links (factor_id);
create index vd_commitments_week_idx on public.vd_commitments (week_start, person_id, status);
create index vd_log_created_idx on public.vd_log (created_at desc);
create index vd_tokens_user_idx on public.vd_agent_tokens (user_id);

create trigger set_vd_goal_updated_at
  before update on public.vd_goal
  for each row execute function set_updated_at();
create trigger set_vd_factors_updated_at
  before update on public.vd_factors
  for each row execute function set_updated_at();
create trigger set_vd_coas_updated_at
  before update on public.vd_coas
  for each row execute function set_updated_at();
create trigger set_vd_commitments_updated_at
  before update on public.vd_commitments
  for each row execute function set_updated_at();
create trigger set_vd_call_prep_updated_at
  before update on public.vd_call_prep
  for each row execute function set_updated_at();
create trigger set_vd_decisions_updated_at
  before update on public.vd_decisions
  for each row execute function set_updated_at();

create or replace function public.vd_log_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'vd_log is append-only';
end;
$$;

create trigger vd_log_no_mutate
  before update or delete on public.vd_log
  for each row execute function public.vd_log_immutable();

-- Membership check used by row level security. Security definer so the
-- policy on vd_members can call it without recursing through that policy.
create or replace function public.vd_is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.vd_members
    where user_id = auth.uid() and status = 'active'
  );
$$;

revoke all on function public.vd_is_member() from public;
grant execute on function public.vd_is_member() to authenticated;

alter table public.vd_members enable row level security;
alter table public.vd_goal enable row level security;
alter table public.vd_factors enable row level security;
alter table public.vd_coas enable row level security;
alter table public.vd_coa_factor_links enable row level security;
alter table public.vd_commitments enable row level security;
alter table public.vd_call_prep enable row level security;
alter table public.vd_decisions enable row level security;
alter table public.vd_resources enable row level security;
alter table public.vd_log enable row level security;
alter table public.vd_agent_tokens enable row level security;

create policy vd_members_select on public.vd_members
  for select to authenticated
  using (user_id = auth.uid() or public.vd_is_member());

create policy vd_goal_select on public.vd_goal
  for select to authenticated using (public.vd_is_member());
create policy vd_factors_select on public.vd_factors
  for select to authenticated using (public.vd_is_member());
create policy vd_coas_select on public.vd_coas
  for select to authenticated using (public.vd_is_member());
create policy vd_links_select on public.vd_coa_factor_links
  for select to authenticated using (public.vd_is_member());
create policy vd_commitments_select on public.vd_commitments
  for select to authenticated using (public.vd_is_member());
create policy vd_call_prep_select on public.vd_call_prep
  for select to authenticated using (public.vd_is_member());
create policy vd_decisions_select on public.vd_decisions
  for select to authenticated using (public.vd_is_member());
create policy vd_resources_select on public.vd_resources
  for select to authenticated using (public.vd_is_member());
create policy vd_log_select on public.vd_log
  for select to authenticated using (public.vd_is_member());

-- Tokens are readable only by their owner, and only the columns that
-- are safe to show. Writes go through the server (service role).
create policy vd_tokens_select_own on public.vd_agent_tokens
  for select to authenticated
  using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array[
    'vd_members', 'vd_goal', 'vd_factors', 'vd_coas', 'vd_coa_factor_links',
    'vd_commitments', 'vd_call_prep', 'vd_decisions', 'vd_resources', 'vd_log'
  ]
  loop
    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on table public.%I from authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
  end loop;
end $$;

revoke all on table public.vd_agent_tokens from anon, authenticated;
grant select (id, user_id, label, token_prefix, created_at, revoked_at, last_used_at)
  on table public.vd_agent_tokens to authenticated;

-- Private bucket. The API uploads and downloads with the service role.
insert into storage.buckets (id, name, public)
values ('vd-resources', 'vd-resources', false)
on conflict (id) do nothing;

create policy vd_resources_storage_read on storage.objects
  for select to authenticated
  using (bucket_id = 'vd-resources' and public.vd_is_member());

-- Seed the shared goal and Nathan, when that auth user exists.
insert into public.vd_goal (id, line1, line2, mission_name, mission_description)
values (1, '', '', 'Vote Daily', '')
on conflict (id) do nothing;

insert into public.vd_members (user_id, email, display_name, status, vd_only, accepted_at)
select u.id, lower(coalesce(u.email, 'nathan@nathanotto.com')), 'Nathan', 'active', false, now()
from auth.users u
where u.id = '6a066109-a638-44ff-a811-cccd16cb0935'
on conflict (user_id) do nothing;
