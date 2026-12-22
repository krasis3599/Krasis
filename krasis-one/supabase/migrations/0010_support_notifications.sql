-- Krasis One: tell clients when Krasis replies to their ticket. Run after 0009_support.sql.
--
--  1. support_tickets.customer_seen_at: when someone on the brand last opened the ticket, so the
--     app can show unread replies (a badge on Support and a pop-up).
--  2. push_subscriptions: the browser/phone notification addresses a person turned on, so a reply
--     reaches them even when the app is closed. Only the server reads or writes them.

alter table public.support_tickets add column if not exists customer_seen_at timestamptz;

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  endpoint    text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh      text not null check (char_length(p256dh) <= 200),
  auth        text not null check (char_length(auth) <= 100),
  device      text check (char_length(device) <= 120),
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
