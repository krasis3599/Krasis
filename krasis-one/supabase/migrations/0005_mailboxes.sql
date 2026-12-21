-- Krasis One: brands link their own mailboxes (Gmail, Outlook, Titan Mail and others) to send
-- and receive from them, next to the built-in Krasis One email address, which stays the default.
--
-- Mailbox logins (OAuth tokens or an app password) are encrypted by the server with AES-256-GCM
-- before they are stored, kept in a table no browser can read, and deleted when the mailbox is
-- unlinked. Run after 0004_team.sql.

create table public.mailboxes (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  provider      text not null check (provider in ('gmail', 'outlook', 'imap')),
  address       text not null check (address ~* '^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$' and char_length(address) <= 254),
  label         text check (char_length(label) <= 60),
  status        text not null default 'active' check (status in ('active', 'error')),
  last_error    text check (char_length(last_error) <= 300),
  last_sync_at  timestamptz,
  sync_cursor   text check (char_length(sync_cursor) <= 200),
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);
create unique index mailboxes_address_uq on public.mailboxes (business_id, lower(address));
create index mailboxes_business_idx on public.mailboxes (business_id);

-- Server only: no policy, so signed-in users and the public key can never read it.
create table public.mailbox_secrets (
  mailbox_id  uuid primary key references public.mailboxes (id) on delete cascade,
  sealed      text not null check (char_length(sealed) <= 20000),
  updated_at  timestamptz not null default now()
);

-- Which address automations and new messages send from: null means the built-in address.
alter table public.businesses add column email_sender uuid references public.mailboxes (id) on delete set null;

-- Which linked mailbox a message went through (null: the built-in address).
alter table public.messages add column mailbox_id uuid references public.mailboxes (id) on delete set null;

alter table public.mailboxes enable row level security;
alter table public.mailbox_secrets enable row level security;
revoke all on public.mailbox_secrets from anon, authenticated;
revoke all on public.mailboxes from anon, authenticated;
grant select (id, business_id, provider, address, label, status, last_error, last_sync_at, created_at) on public.mailboxes to authenticated;

-- Owners, and staff the owner lets see Settings, see which mailboxes are linked (never the logins).
create policy "members with settings read mailboxes" on public.mailboxes
  for select to authenticated using (public.can_see(business_id, 'settings'));
