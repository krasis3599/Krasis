-- Krasis One: close the database warnings Supabase's advisor reported. Run after 0007_orders.sql.
--
--  1. rls_auto_enable() is the event-trigger function behind Supabase's "turn on RLS for new
--     tables" setting. It was callable by anyone through the API (/rest/v1/rpc/rls_auto_enable).
--     It's only ever meant to run as the trigger, which doesn't need anyone's EXECUTE right.
--  2. The permission helpers is_member, is_owner and can_see run with the owner's rights so the
--     read policies can check membership. In the public schema a signed-in user could also call
--     them directly through the API and probe which brands someone belongs to. They now live in
--     a "private" schema the API doesn't serve; the policies keep using them (policies point at
--     the function itself, not its name, so they follow the move).
--     From here on, new policies must call private.is_member / private.is_owner / private.can_see.
--  3. Every link between tables (foreign key) gets an index, so lookups and deletes stay fast
--     as data grows.
-- Nothing here changes who can read what.


-- ── 1. The RLS event trigger ───────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;


-- ── 2. Permission helpers out of the API ──────────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

alter function public.is_member(uuid) set schema private;
alter function public.is_owner(uuid) set schema private;
alter function public.can_see(uuid, text) set schema private;

-- These two call is_member by name, so point them at its new home (same logic as 0004).
create or replace function private.can_see(bid uuid, area text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(bid) and exists (
    select 1
      from public.members m
      join public.businesses b on b.id = m.business_id
     where m.business_id = bid
       and m.user_id = (select auth.uid())
       and (area <> 'automations' or 'automations' = any (b.features))
       and (m.role = 'owner' or coalesce(m.access ->> area, 'none') in ('view', 'edit'))
  );
$$;

create or replace function private.is_owner(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(bid) and exists (
    select 1 from public.members m where m.business_id = bid and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Only signed-in users (whose read policies call them) and the server may run them.
revoke all on function private.is_member(uuid), private.is_owner(uuid), private.can_see(uuid, text) from public, anon;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.can_see(uuid, text) to authenticated, service_role;


-- ── 3. Indexes for every foreign key ───────────────────────────────────────────────────
create index if not exists audit_log_user_idx            on public.audit_log (user_id);
create index if not exists automation_runs_contact_idx   on public.automation_runs (contact_id);
create index if not exists automation_runs_decided_idx   on public.automation_runs (decided_by);
create index if not exists automation_runs_message_idx   on public.automation_runs (message_id);
create index if not exists automations_created_by_idx    on public.automations (created_by);
create index if not exists businesses_email_sender_idx   on public.businesses (email_sender);
create index if not exists contacts_created_by_idx       on public.contacts (created_by);
create index if not exists conversations_contact_idx     on public.conversations (contact_id);
create index if not exists mailboxes_created_by_idx      on public.mailboxes (created_by);
create index if not exists messages_business_idx         on public.messages (business_id, created_at desc);
create index if not exists messages_mailbox_idx          on public.messages (mailbox_id);
create index if not exists messages_sent_by_idx          on public.messages (sent_by);
create index if not exists orders_message_idx            on public.orders (message_id);
create index if not exists staff_invites_created_by_idx  on public.staff_invites (created_by);
create index if not exists staff_invites_used_by_idx     on public.staff_invites (used_by);
