-- Three corrections to what the database keeps and to who may write in it.
--
-- 1. The plan of an event is a row of `audit_logs`, and the nightly purge deletes audit
--    rows after a year. An event paid for more than a year ahead went back to the trial
--    before it took place. The rows that record a plan now stay for as long as the event
--    itself is kept, and go with everything else once it is past the retention window.
--
-- 2. A seating restore point holds a copy of the guest list, and the purge did not reach
--    it. It is now deleted together with the guests it was taken from.
--
-- 3. The queue of WhatsApp messages is written by the server alone. Hosts keep reading the
--    messages of their own events.
--
-- The signature, the defaults and the other statements of the purge are unchanged from
-- 20260726001450. Safe to run more than once.

create or replace function public.purge_expired_guest_data(
  p_retention_days integer default 365,
  p_audit_retention_days integer default 365,
  p_dry_run boolean default true
)
returns table (
  events_processed integer,
  rsvps_anonymised integer,
  guests_deleted integer,
  invite_sessions_deleted integer,
  idempotency_keys_deleted integer,
  audit_logs_deleted integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cutoff date := (now() at time zone 'Asia/Jerusalem')::date - p_retention_days;
  v_expired uuid[];
  v_rsvps integer := 0;
  v_guests integer := 0;
  v_sessions integer := 0;
  v_keys integer := 0;
  v_audit integer := 0;
begin
  select coalesce(array_agg(e.id), '{}') into v_expired
    from public.events e where e.event_date < v_cutoff;

  if p_dry_run then
    return query select
      cardinality(v_expired),
      (select count(*)::integer from public.rsvps r
        where r.event_id = any(v_expired) and r.full_name <> ''),
      (select count(*)::integer from public.guests g where g.event_id = any(v_expired)),
      (select count(*)::integer from public.invite_sessions s where s.event_id = any(v_expired)),
      (select count(*)::integer from public.idempotency_keys k
        where k.rsvp_id in (select r.id from public.rsvps r where r.event_id = any(v_expired))),
      (select count(*)::integer from public.audit_logs a
        where a.created_at < now() - make_interval(days => p_audit_retention_days)
          and not (
            a.entity_type = 'event_license'
            and exists (
              select 1 from public.events e
               where e.id = a.entity_id and not (e.id = any(v_expired))
            )
          ));
    return;
  end if;

  delete from public.idempotency_keys k
   where k.rsvp_id in (select r.id from public.rsvps r where r.event_id = any(v_expired));
  get diagnostics v_keys = row_count;

  delete from public.invite_sessions s where s.event_id = any(v_expired);
  get diagnostics v_sessions = row_count;

  delete from public.event_seating_snapshots n where n.event_id = any(v_expired);

  delete from public.guests g where g.event_id = any(v_expired);
  get diagnostics v_guests = row_count;

  update public.rsvps r
     set full_name = '',
         phone = '',
         phone_normalized = 'purged:' || r.id::text,
         dietary_requirements = null,
         notes = null,
         update_token_hash = null,
         update_token_expires_at = null
   where r.event_id = any(v_expired)
     and r.full_name <> '';
  get diagnostics v_rsvps = row_count;

  delete from public.audit_logs a
   where a.created_at < now() - make_interval(days => p_audit_retention_days)
     and not (
       a.entity_type = 'event_license'
       and exists (
         select 1 from public.events e
          where e.id = a.entity_id and not (e.id = any(v_expired))
       )
     );
  get diagnostics v_audit = row_count;

  return query select
    cardinality(v_expired), v_rsvps, v_guests, v_sessions, v_keys, v_audit;
end;
$$;

revoke all on function public.purge_expired_guest_data(integer, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.purge_expired_guest_data(integer, integer, boolean)
  to service_role;

drop policy if exists event_messages_owner_insert on public.event_messages;
drop policy if exists event_messages_owner_update on public.event_messages;
revoke insert, update, delete, truncate on public.event_messages from authenticated;
revoke all on public.event_messages from anon;
