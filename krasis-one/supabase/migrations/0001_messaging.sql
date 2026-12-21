-- Krasis One: businesses, customers and their email / WhatsApp conversations.
--
-- Security model
--  * Every table has row-level security on. Signed-in users can only READ rows of a
--    business they are a member of. There are no insert/update/delete policies for
--    users: every write goes through the Krasis One server, which checks membership,
--    validates input, rate-limits and keeps an audit log, using the service role.
--  * The anonymous role gets nothing at all.
--  * No secrets are stored here (provider keys live only in the server's environment).


-- ── Tables ──────────────────────────────────────────────────────────────────────────

create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  created_at  timestamptz not null default now()
);

create table public.members (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null default 'owner' check (role in ('owner', 'staff')),
  created_at  timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index members_user_idx on public.members (user_id);

-- How a business sends: its WhatsApp number (Meta phone number id) and email reply-to.
create table public.channels (
  business_id              uuid not null references public.businesses (id) on delete cascade,
  kind                     text not null check (kind in ('email', 'whatsapp')),
  whatsapp_phone_number_id text unique check (whatsapp_phone_number_id ~ '^[0-9]{5,30}$'),
  display_phone            text check (char_length(display_phone) <= 40),
  email_reply_to           text check (email_reply_to ~* '^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$' and char_length(email_reply_to) <= 254),
  email_inbound            text unique check (email_inbound ~* '^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$' and char_length(email_inbound) <= 254),
  active                   boolean not null default true,
  updated_at               timestamptz not null default now(),
  primary key (business_id, kind)
);

create table public.contacts (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses (id) on delete cascade,
  name             text check (char_length(name) <= 120),
  email            text check (email ~* '^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$' and char_length(email) <= 254),
  phone            text check (phone ~ '^[1-9][0-9]{7,14}$'), -- E.164 digits, no "+"
  whatsapp_opt_in  boolean not null default false,
  opt_in_at        timestamptz,
  created_at       timestamptz not null default now(),
  check (email is not null or phone is not null)
);
create unique index contacts_email_uq on public.contacts (business_id, lower(email)) where email is not null;
create unique index contacts_phone_uq on public.contacts (business_id, phone) where phone is not null;

create table public.conversations (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses (id) on delete cascade,
  contact_id       uuid not null references public.contacts (id) on delete cascade,
  channel          text not null check (channel in ('email', 'whatsapp')),
  subject          text check (char_length(subject) <= 300),
  last_message_at  timestamptz not null default now(),
  last_inbound_at  timestamptz,
  unread           integer not null default 0 check (unread >= 0),
  created_at       timestamptz not null default now(),
  unique (business_id, contact_id, channel)
);
create index conversations_recent_idx on public.conversations (business_id, last_message_at desc);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses (id) on delete cascade,
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  channel          text not null check (channel in ('email', 'whatsapp')),
  direction        text not null check (direction in ('in', 'out')),
  subject          text check (char_length(subject) <= 300),
  body             text not null check (char_length(body) <= 20000),
  template         text check (char_length(template) <= 120),
  provider_id      text check (char_length(provider_id) <= 200),
  status           text not null default 'queued' check (status in ('queued', 'sent', 'delivered', 'read', 'failed', 'received')),
  error            text check (char_length(error) <= 300),
  sent_by          uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now()
);
-- Webhook retries can deliver the same event twice; this makes them no-ops.
create unique index messages_provider_uq on public.messages (channel, provider_id) where provider_id is not null;
create index messages_thread_idx on public.messages (conversation_id, created_at);

create table public.audit_log (
  id          bigint generated always as identity primary key,
  business_id uuid references public.businesses (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete set null,
  action      text not null check (char_length(action) <= 60),
  detail      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_business_idx on public.audit_log (business_id, created_at desc);

create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

-- ── Helpers ─────────────────────────────────────────────────────────────────────────

-- Is the signed-in user a member of this business? SECURITY DEFINER so policies can
-- check membership without recursing into members' own policy.
create or replace function public.is_member(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.members m where m.business_id = bid and m.user_id = (select auth.uid()));
$$;

-- Atomic fixed-window rate limit. Returns true when the call is allowed.
create or replace function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_limit;
end;
$$;

-- Record a new message on its conversation (atomic, so concurrent webhooks can't lose a count).
create or replace function public.bump_conversation(p_conversation uuid, p_inbound boolean, p_at timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversations
     set last_message_at = greatest(last_message_at, p_at),
         last_inbound_at = case when p_inbound then greatest(coalesce(last_inbound_at, p_at), p_at) else last_inbound_at end,
         unread          = case when p_inbound then unread + 1 else unread end
   where id = p_conversation;
$$;

-- ── Row-level security ──────────────────────────────────────────────────────────────

alter table public.businesses    enable row level security;
alter table public.members       enable row level security;
alter table public.channels      enable row level security;
alter table public.contacts      enable row level security;
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.audit_log     enable row level security;
alter table public.rate_limits   enable row level security;

create policy "members read their businesses" on public.businesses
  for select to authenticated using (public.is_member(id));
create policy "members read their team" on public.members
  for select to authenticated using (public.is_member(business_id));
create policy "members read channels" on public.channels
  for select to authenticated using (public.is_member(business_id));
create policy "members read contacts" on public.contacts
  for select to authenticated using (public.is_member(business_id));
create policy "members read conversations" on public.conversations
  for select to authenticated using (public.is_member(business_id));
create policy "members read messages" on public.messages
  for select to authenticated using (public.is_member(business_id));
create policy "members read audit log" on public.audit_log
  for select to authenticated using (public.is_member(business_id));
-- rate_limits: no policies → nobody but the server can touch it.

-- Table privileges: read-only for signed-in users, nothing for anonymous visitors.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.businesses, public.members, public.channels, public.contacts,
  public.conversations, public.messages, public.audit_log to authenticated;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.bump_conversation(uuid, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.is_member(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
-- New tables added later must not inherit access by accident.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- Live updates in the app (Realtime honours the policies above).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.conversations, public.messages;
  end if;
end $$;
