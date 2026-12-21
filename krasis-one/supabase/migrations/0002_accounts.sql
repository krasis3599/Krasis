-- Krasis One: invite-only accounts.
--
-- Nobody signs up. Krasis registers each client in the admin panel with a username, a
-- one-time password and their brand. The account only works once it is activated, and
-- the first sign-in must replace the one-time password before anything else opens.
--
-- Security model (adds to 0001)
--  * Accounts are written only by the server (service role) after it checks the admin's
--    session, admin flag and two-step verification. Signed-in users may read their own row.
--  * A business's data is readable only by members whose account is active and who have
--    already set their own password (is_member below), so a leaked one-time password or a
--    disabled account opens nothing even if a session still exists.
--  * Sign-in attempts are counted per username (whether or not it exists) and lock out
--    with growing waits, so guessing passwords is slow.


-- ── Tables ──────────────────────────────────────────────────────────────────────────

create table public.accounts (
  user_id               uuid primary key references auth.users (id) on delete cascade,
  username              text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
  display_name          text check (char_length(display_name) <= 120),
  business_id           uuid references public.businesses (id) on delete set null,
  is_admin              boolean not null default false,
  -- inactive: registered, can't sign in yet · active: can sign in · disabled: switched off
  status                text not null default 'inactive' check (status in ('inactive', 'active', 'disabled')),
  must_change_password  boolean not null default true,
  password_changed_at   timestamptz,
  last_sign_in_at       timestamptz,
  note                  text check (char_length(note) <= 500),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (is_admin or business_id is not null or status <> 'active')
);
create index accounts_business_idx on public.accounts (business_id);

-- Failed sign-ins per username typed, existing or not (so it never reveals which exist).
create table public.sign_in_attempts (
  username      text primary key check (char_length(username) <= 64),
  failures      integer not null default 0,
  locked_until  timestamptz,
  last_failure  timestamptz
);

-- Brand details shown in the app.
alter table public.businesses add column if not exists contact_email text check (contact_email ~* '^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$' and char_length(contact_email) <= 254);
alter table public.businesses add column if not exists contact_phone text check (char_length(contact_phone) <= 24);
alter table public.businesses add column if not exists city text check (char_length(city) <= 80);
alter table public.businesses add column if not exists plan text not null default 'standard' check (plan in ('standard', 'premium'));


-- ── Helpers ─────────────────────────────────────────────────────────────────────────

-- A member may read a business only while their account is active and their own password is set.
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
       and a.status = 'active'
       and not a.must_change_password
       -- Someone who switched on two-step sign-in must have used it for this session.
       and (
         coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified')
       )
  );
$$;

-- Record one failed sign-in and return the lock (if any). Waits grow: 5 fails → 15 min,
-- 10 → 1 h, 15 or more → 24 h. The counter forgets after a day without failures.
create or replace function public.note_sign_in_failure(p_username text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
  lock timestamptz;
begin
  insert into public.sign_in_attempts as s (username, failures, last_failure)
  values (p_username, 1, now())
  on conflict (username) do update
    set failures = case when s.last_failure < now() - interval '1 day' then 1 else s.failures + 1 end,
        last_failure = now()
  returning failures into n;
  lock := case
    when n >= 15 then now() + interval '24 hours'
    when n >= 10 then now() + interval '1 hour'
    when n % 5 = 0 then now() + interval '15 minutes'
    else null end;
  if lock is not null then
    update public.sign_in_attempts set locked_until = lock where username = p_username;
  end if;
  return lock;
end;
$$;


-- ── Row-level security ──────────────────────────────────────────────────────────────

alter table public.accounts         enable row level security;
alter table public.sign_in_attempts enable row level security;

create policy "read own account" on public.accounts
  for select to authenticated using (user_id = (select auth.uid()));
-- sign_in_attempts: no policies → only the server.

revoke all on public.accounts, public.sign_in_attempts from anon, authenticated;
grant select on public.accounts to authenticated;
revoke all on function public.note_sign_in_failure(text) from public, anon, authenticated;

-- End every session of a user at once (after a password reset, disable or delete).
-- Server only: auth's own tables aren't reachable through the API.
create or replace function public.revoke_sessions(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.sessions where user_id = p_user;
end;
$$;
revoke all on function public.revoke_sessions(uuid) from public, anon, authenticated;
