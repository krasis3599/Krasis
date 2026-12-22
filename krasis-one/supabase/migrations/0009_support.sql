-- Krasis One: support tickets. Run after 0008_private_helpers.sql.
--
-- Anyone signed in to a brand can raise a ticket from the app's Support tab. A Krasis admin
-- accepts it in the admin panel, and the two then write back and forth on the ticket until
-- one of them closes it. Tickets are read and written only through the server (which checks
-- who may see what), so no browser can read these tables directly.

create table public.support_tickets (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses (id) on delete cascade,
  opened_by       uuid references auth.users (id) on delete set null,
  subject         text not null check (char_length(subject) between 1 and 120),
  status          text not null default 'open' check (status in ('open', 'accepted', 'closed')),
  accepted_by     uuid references auth.users (id) on delete set null,
  accepted_at     timestamptz,
  closed_at       timestamptz,
  -- Who wrote last, so each side sees "waiting for you".
  last_from       text not null default 'customer' check (last_from in ('customer', 'krasis')),
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now()
);
create index support_tickets_business_idx on public.support_tickets (business_id, last_message_at desc);
create index support_tickets_status_idx on public.support_tickets (status, last_message_at desc);
create index support_tickets_opened_by_idx on public.support_tickets (opened_by);
create index support_tickets_accepted_by_idx on public.support_tickets (accepted_by);

create table public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.support_tickets (id) on delete cascade,
  author_id   uuid references auth.users (id) on delete set null,
  from_krasis boolean not null default false,
  body        text not null check (char_length(body) between 1 and 4000),
  created_at  timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);
create index support_messages_author_idx on public.support_messages (author_id);

-- Server only: RLS on with no policies, and no grants to the public or signed-in roles.
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets from anon, authenticated;
revoke all on public.support_messages from anon, authenticated;
