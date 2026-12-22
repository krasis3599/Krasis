-- Krasis One: earnings. Orders and payments a brand receives, gathered from
--   * order and payment emails (the built-in address and linked mailboxes),
--   * the brand's website: sites Krasis builds, Shopify stores and Razorpay payments, each
--     through a signed webhook,
--   * orders the owner adds by hand.
-- Only the brand's owner sees them. All writes go through the server. Run after 0006_safeguards.sql.

-- ── Plan feature ────────────────────────────────────────────────────────────────────
alter table public.businesses drop constraint if exists businesses_features_check;
alter table public.businesses add constraint businesses_features_check
  check (features <@ array['email', 'whatsapp', 'automations', 'mailboxes', 'team', 'earnings']);
alter table public.businesses alter column features
  set default array['email', 'whatsapp', 'automations', 'mailboxes', 'team', 'earnings'];
update public.businesses set features = features || array['earnings'] where not ('earnings' = any (features));

-- ── Orders ──────────────────────────────────────────────────────────────────────────
create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses (id) on delete cascade,
  source          text not null check (source in ('website', 'shopify', 'razorpay', 'email', 'manual')),
  -- Where it came from, in words the owner knows ("Swiggy", "Razorpay", "Your website").
  channel         text not null check (char_length(channel) between 1 and 40),
  -- The order or payment number at the source; the same order is only ever counted once.
  external_id     text not null check (char_length(external_id) between 1 and 200),
  amount_paise    bigint not null check (amount_paise >= 0 and amount_paise < 10000000000000),
  currency        text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  status          text not null default 'paid' check (status in ('paid', 'pending', 'refunded', 'cancelled')),
  -- Read from an email that only looked like an order: counted only once the owner confirms it.
  needs_check     boolean not null default false,
  customer_name   text check (char_length(customer_name) <= 120),
  customer_email  text check (char_length(customer_email) <= 254),
  customer_phone  text check (char_length(customer_phone) <= 24),
  summary         text check (char_length(summary) <= 300),
  message_id      uuid references public.messages (id) on delete set null,
  placed_at       timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  unique (business_id, source, external_id)
);
create index orders_business_placed_idx on public.orders (business_id, placed_at desc);

-- ── Webhooks that send orders in (server only) ──────────────────────────────────────
-- website: the site sends a secret token (only its SHA-256 is kept).
-- shopify / razorpay: they sign each call with a secret the owner pastes in (kept encrypted).
create table public.order_hooks (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses (id) on delete cascade,
  kind           text not null check (kind in ('website', 'shopify', 'razorpay')),
  token_hash     text check (token_hash ~ '^[0-9a-f]{64}$'),
  sealed_secret  text check (char_length(sealed_secret) <= 2000),
  last_used_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (business_id, kind),
  check ((kind = 'website') = (token_hash is not null)),
  check ((kind <> 'website') = (sealed_secret is not null))
);

alter table public.orders enable row level security;
alter table public.order_hooks enable row level security;
revoke all on public.orders from anon, authenticated;
revoke all on public.order_hooks from anon, authenticated;
grant select (id, business_id, source, channel, external_id, amount_paise, currency, status, needs_check,
              customer_name, customer_email, customer_phone, summary, placed_at, created_at)
  on public.orders to authenticated;

-- Money is the owner's: staff don't see earnings.
create policy "owners read orders" on public.orders
  for select to authenticated using (public.is_owner(business_id));
