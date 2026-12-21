-- Krasis One: plans (features per brand), staff accounts, devices and terms acceptance.
--
-- Security model (adds to 0001–0003)
--  * Krasis chooses which features each brand has (businesses.features). A feature that is
--    off is off for the owner and every staff member, here in the database as well as on
--    the server.
--  * Each brand has one owner. The owner can invite staff with a single-use, expiring code
--    and give each staff member view / edit / no access per area. Staff only ever get areas
--    their brand's plan includes. Suspended staff open nothing.
--  * Data is readable only after the account holder has accepted the current terms and
--    privacy policy, and only through a session that still exists (removing a device ends
--    it in the database at once, not only when its token runs out).


-- ── Plans ───────────────────────────────────────────────────────────────────────────

alter table public.businesses add column if not exists features text[] not null
  default array['email', 'whatsapp', 'automations', 'mailboxes', 'team']
  check (features <@ array['email', 'whatsapp', 'automations', 'mailboxes', 'team']);


-- ── Staff ───────────────────────────────────────────────────────────────────────────

-- access: {"inbox": "edit", "customers": "view", "automations": "none", "settings": "view"}
alter table public.members add column if not exists access jsonb not null default '{}'::jsonb;
alter table public.members add column if not exists status text not null default 'active'
  check (status in ('active', 'suspended'));
create unique index if not exists members_one_owner on public.members (business_id) where role = 'owner';

create table public.staff_invites (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  code_hash   text not null unique check (char_length(code_hash) = 64),
  access      jsonb not null default '{}'::jsonb,
  note        text check (char_length(note) <= 120),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  used_by     uuid references auth.users (id) on delete set null,
  revoked_at  timestamptz
);
create index staff_invites_business_idx on public.staff_invites (business_id, created_at desc);


-- ── Terms and privacy ───────────────────────────────────────────────────────────────

-- The versions in force. Raising one makes everyone accept again before they see data.
create table public.legal_versions (
  doc     text primary key check (doc in ('terms', 'privacy')),
  version text not null check (char_length(version) between 1 and 20)
);
insert into public.legal_versions (doc, version) values ('terms', '2026-12-21'), ('privacy', '2026-12-21')
  on conflict (doc) do update set version = excluded.version;

create table public.legal_acceptances (
  user_id     uuid not null references auth.users (id) on delete cascade,
  doc         text not null check (doc in ('terms', 'privacy')),
  version     text not null check (char_length(version) between 1 and 20),
  accepted_at timestamptz not null default now(),
  primary key (user_id, doc, version)
);


-- ── Helpers ─────────────────────────────────────────────────────────────────────────

-- Has this user accepted the terms and privacy policy now in force?
create or replace function public.accepted_legal(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.legal_versions v
     where not exists (select 1 from public.legal_acceptances a where a.user_id = p_user and a.doc = v.doc and a.version = v.version)
  );
$$;

-- A member may read a business only while: their account is active with their own password
-- set; their membership isn't suspended; they've accepted the current terms; the session in
-- their token still exists; and, with two-step on, this session used it.
create or replace function public.is_member(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.members m
      join public.accounts a on a.user_id = m.user_id
     where m.business_id = bid
       and m.user_id = (select auth.uid())
       and m.status = 'active'
       and a.status = 'active'
       and not a.must_change_password
       and public.accepted_legal(m.user_id)
       and exists (select 1 from auth.sessions s where s.user_id = m.user_id and s.id::text = (select auth.jwt() ->> 'session_id'))
       and (
         coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified')
       )
  );
$$;

-- May the signed-in user see this area of the business? Owners see every area their plan
-- has; staff see the areas the owner gave them (view or edit). Areas tied to a feature
-- need that feature on the plan.
create or replace function public.can_see(bid uuid, area text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(bid) and exists (
    select 1
      from public.members m
      join public.businesses b on b.id = m.business_id
     where m.business_id = bid
       and m.user_id = (select auth.uid())
       and (area <> 'automations' or 'automations' = any (b.features))
       and (m.role = 'owner' or coalesce(m.access ->> area, 'none') in ('view', 'edit'))
  );
$$;

create or replace function public.is_owner(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(bid) and exists (
    select 1 from public.members m where m.business_id = bid and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Devices = sign-in sessions. Server only.
create or replace function public.list_sessions(p_user uuid)
returns table (id uuid, created_at timestamptz, last_used_at timestamptz, user_agent text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at), s.user_agent
    from auth.sessions s
   where s.user_id = p_user and (s.not_after is null or s.not_after > now())
   order by coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at) desc;
$$;

create or replace function public.end_session(p_user uuid, p_session uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.sessions where user_id = p_user and id = p_session;
  return found;
end;
$$;

revoke all on function public.accepted_legal(uuid) from public, anon, authenticated;
revoke all on function public.list_sessions(uuid) from public, anon, authenticated;
revoke all on function public.end_session(uuid, uuid) from public, anon, authenticated;
revoke all on function public.can_see(uuid, text) from public, anon;
revoke all on function public.is_owner(uuid) from public, anon;
grant execute on function public.can_see(uuid, text), public.is_owner(uuid) to authenticated;


-- ── Row-level security: per area ────────────────────────────────────────────────────

alter table public.staff_invites     enable row level security;
alter table public.legal_versions    enable row level security;
alter table public.legal_acceptances enable row level security;
-- No policies on these: only the server reads and writes them.
revoke all on public.staff_invites, public.legal_versions, public.legal_acceptances from anon, authenticated;

drop policy if exists "members read their team" on public.members;
create policy "members read own row, owners the team" on public.members
  for select to authenticated using ((user_id = (select auth.uid()) and public.is_member(business_id)) or public.is_owner(business_id));

drop policy if exists "members read contacts" on public.contacts;
create policy "inbox or customers read contacts" on public.contacts
  for select to authenticated using (public.can_see(business_id, 'customers') or public.can_see(business_id, 'inbox'));

drop policy if exists "members read conversations" on public.conversations;
create policy "inbox reads conversations" on public.conversations
  for select to authenticated using (public.can_see(business_id, 'inbox'));

drop policy if exists "members read messages" on public.messages;
create policy "inbox reads messages" on public.messages
  for select to authenticated using (public.can_see(business_id, 'inbox'));

drop policy if exists "members read audit log" on public.audit_log;
create policy "owners read audit log" on public.audit_log
  for select to authenticated using (public.is_owner(business_id));

drop policy if exists "members read automations" on public.automations;
drop policy if exists "members read automation runs" on public.automation_runs;
create policy "automations area reads automations" on public.automations
  for select to authenticated using (public.can_see(business_id, 'automations'));
create policy "automations area reads runs" on public.automation_runs
  for select to authenticated using (public.can_see(business_id, 'automations'));
