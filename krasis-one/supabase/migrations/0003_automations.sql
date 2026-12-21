-- Krasis One: live automations.
--
-- An automation is "when X happens, send this message", per brand:
--   * new_contact      a new customer writes for the first time (or is added by hand)
--   * inbound_message  any message from a customer (with a cool-down, so it isn't spammy)
--   * quiet_days       a customer hasn't been in touch for N days (checked by the scheduler)
-- With "ask first" on, each send waits in Approvals until someone at the brand says yes.
-- Every send obeys the same rules as a hand-written one: email only to customers who
-- haven't said stop, WhatsApp only with permission, and outside WhatsApp's 24-hour reply
-- window only with an approved template.
-- Browsers read these through RLS; every change goes through the server.

alter table public.contacts add column if not exists email_opt_out boolean not null default false;
alter table public.contacts add column if not exists created_by uuid references auth.users (id) on delete set null;

create table public.automations (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 80),
  trigger           text not null check (trigger in ('new_contact', 'inbound_message', 'quiet_days')),
  quiet_days        integer check (quiet_days between 7 and 365),
  channel           text not null check (channel in ('email', 'whatsapp')),
  subject           text check (char_length(subject) <= 200),
  body              text not null default '' check (char_length(body) <= 2000),
  -- WhatsApp outside the 24-hour window: an approved template (name + language), filled with the customer's first name.
  template_name     text check (template_name ~ '^[a-z0-9_]{1,120}$'),
  template_language text check (template_language ~ '^[a-z]{2,3}(_[A-Z]{2})?$'),
  ask_first         boolean not null default true,
  active            boolean not null default false,
  cooldown_days     integer not null default 30 check (cooldown_days between 1 and 365),
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (trigger <> 'quiet_days' or quiet_days is not null)
);
create index automations_business_idx on public.automations (business_id);

create table public.automation_runs (
  id            uuid primary key default gen_random_uuid(),
  automation_id uuid not null references public.automations (id) on delete cascade,
  business_id   uuid not null references public.businesses (id) on delete cascade,
  contact_id    uuid not null references public.contacts (id) on delete cascade,
  -- waiting: in Approvals · sent · skipped (rules said no, with reason) · declined (someone said no) · failed
  status        text not null check (status in ('waiting', 'sent', 'skipped', 'declined', 'failed')),
  reason        text check (char_length(reason) <= 200),
  message_id    uuid references public.messages (id) on delete set null,
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    uuid references auth.users (id) on delete set null
);
create index automation_runs_business_idx on public.automation_runs (business_id, created_at desc);
create index automation_runs_cooldown_idx on public.automation_runs (automation_id, contact_id, created_at desc);
-- At most one waiting approval per automation and customer.
create unique index automation_runs_one_waiting on public.automation_runs (automation_id, contact_id) where status = 'waiting';

alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
create policy "members read automations" on public.automations for select to authenticated using (public.is_member(business_id));
create policy "members read automation runs" on public.automation_runs for select to authenticated using (public.is_member(business_id));
grant select on public.automations, public.automation_runs to authenticated;
revoke insert, update, delete on public.automations, public.automation_runs from anon, authenticated;

-- Customers with no message in or out for `p_days` (and added at least that long ago), oldest first.
create or replace function public.quiet_contacts(p_business uuid, p_days integer, p_limit integer)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
    from public.contacts c
    left join public.conversations v on v.contact_id = c.id
   where c.business_id = p_business
     and c.created_at < now() - make_interval(days => p_days)
   group by c.id
  having coalesce(max(v.last_message_at), c.created_at) < now() - make_interval(days => p_days)
   order by coalesce(max(v.last_message_at), c.created_at)
   limit least(p_limit, 200);
$$;
revoke execute on function public.quiet_contacts(uuid, integer, integer) from public, anon, authenticated;

-- For the admin panel: which accounts have two-step sign-in switched on.
create or replace function public.two_step_users()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct user_id from auth.mfa_factors where status = 'verified';
$$;
revoke execute on function public.two_step_users() from public, anon, authenticated;

-- Live updates in the app (still RLS-checked per row).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.contacts, public.automations, public.automation_runs;
  end if;
end $$;
