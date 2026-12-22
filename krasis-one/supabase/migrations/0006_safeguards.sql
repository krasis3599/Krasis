-- Krasis One: safeguards found in the audit. Run after 0005_mailboxes.sql.
--
--  * An automation can't message the same customer twice in one cool-down, even when two
--    webhooks (or two schedule runs) arrive at the same moment: the check and the record
--    happen together, under a lock for that automation and customer.
--  * The "quiet customers" list leaves out customers that automation already handled (or
--    skipped) in its cool-down, so the same few aren't picked every day while the rest wait.
--  * An owner's 9-device limit holds even for a session made straight against Supabase Auth
--    (skipping the Krasis One server): only the owner's 9 newest sessions can read data.
--  * Account holders can read their own account row, but not Krasis's private note on it.


-- ── Automations: check the cool-down and record the run in one step ────────────────

create or replace function public.claim_automation_run(p_automation uuid, p_business uuid, p_contact uuid, p_status text, p_cooldown_days integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  rid uuid;
begin
  if p_status not in ('waiting', 'sent') then
    raise exception 'bad status';
  end if;
  -- One at a time per automation and customer, until this transaction ends.
  perform pg_advisory_xact_lock(hashtextextended(p_automation::text || ':' || p_contact::text, 7412));
  if exists (
    select 1 from public.automation_runs r
     where r.automation_id = p_automation
       and r.contact_id = p_contact
       and r.status in ('waiting', 'sent', 'declined')
       and r.created_at >= now() - make_interval(days => p_cooldown_days)
  ) then
    return null;
  end if;
  insert into public.automation_runs (automation_id, business_id, contact_id, status)
  values (p_automation, p_business, p_contact, p_status)
  returning id into rid;
  return rid;
end;
$$;
revoke all on function public.claim_automation_run(uuid, uuid, uuid, text, integer) from public, anon, authenticated;

-- Quiet customers for one automation: no message in or out for `p_days`, and no run of this
-- automation (of any outcome) within its cool-down. Oldest first.
create or replace function public.quiet_contacts_for(p_automation uuid, p_days integer, p_cooldown_days integer, p_limit integer)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
    from public.contacts c
    join public.automations a on a.id = p_automation and a.business_id = c.business_id
    left join public.conversations v on v.contact_id = c.id
   where c.created_at < now() - make_interval(days => p_days)
     and not exists (
       select 1 from public.automation_runs r
        where r.automation_id = p_automation
          and r.contact_id = c.id
          and r.created_at >= now() - make_interval(days => p_cooldown_days)
     )
   group by c.id
  having coalesce(max(v.last_message_at), c.created_at) < now() - make_interval(days => p_days)
   order by coalesce(max(v.last_message_at), c.created_at)
   limit least(p_limit, 200);
$$;
revoke all on function public.quiet_contacts_for(uuid, integer, integer, integer) from public, anon, authenticated;


-- ── Devices: an owner's 9 newest sessions only ─────────────────────────────────────

-- Is this session one the user may use? It must still exist; for a brand owner it must also be
-- one of their 9 newest (OWNER_DEVICE_LIMIT in lib/plans.ts). Server only.
create or replace function public.session_allowed(p_user uuid, p_session uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions s
     where s.user_id = p_user
       and s.id = p_session
       and (
         not exists (select 1 from public.members m where m.user_id = p_user and m.role = 'owner')
         or (select count(*) from auth.sessions o where o.user_id = p_user and o.created_at > s.created_at) < 9
       )
  );
$$;
revoke all on function public.session_allowed(uuid, uuid) from public, anon, authenticated;

-- The same rule for what browsers read: is_member from 0004, plus the device limit.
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
       and public.session_allowed(m.user_id, nullif((select auth.jwt() ->> 'session_id'), '')::uuid)
       and (
         coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified')
       )
  );
$$;


-- ── Accounts: no reading Krasis's private note ─────────────────────────────────────

revoke select on public.accounts from authenticated;
grant select (user_id, username, display_name, business_id, is_admin, status, must_change_password, password_changed_at, last_sign_in_at, created_at, updated_at)
  on public.accounts to authenticated;


-- ── Sign-in lockout: per username and address, plus a high per-username backstop ──
-- 0002 locks a username for everyone after a few wrong tries, so a stranger could lock an owner
-- out for a day just by typing their username. The server now counts wrong tries per username
-- *and* the address they come from (note_sign_in_failure with "name#address-hash"), and uses
-- this backstop per username alone: only 50 wrong tries in a day, from any mix of addresses,
-- lock the username itself, for one hour.
create or replace function public.note_sign_in_failure_backstop(p_username text)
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
  lock := case when n >= 50 and n % 10 = 0 then now() + interval '1 hour' else null end;
  if lock is not null then
    update public.sign_in_attempts set locked_until = lock where username = p_username;
  end if;
  return lock;
end;
$$;
revoke all on function public.note_sign_in_failure_backstop(text) from public, anon, authenticated;
