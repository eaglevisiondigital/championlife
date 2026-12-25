-- Disposable 1370202 rehearsal only. This is outside all installation phases.
-- No reference or permission to the checkout, gateway, outbox, or ledger.
begin;
do $$
begin
  if inet_server_addr() is not null or current_setting('listen_addresses') <> ''
    or current_setting('gp.rehearsal',true) is distinct from '1370202-recurring'
  then raise exception 'Disposable socket-only rehearsal required'; end if;
end $$;
create schema gp_recurring_rehearsal;
revoke all on schema gp_recurring_rehearsal from public;
set local search_path=pg_catalog,gp_recurring_rehearsal,pg_temp;

-- The trusted planner supplies the exact review. Once accepted, the reference
-- preserves the whole statement, including one-time lines and line order.
create table gp_recurring_rehearsal.reviews (
  id uuid primary key,
  owner_id uuid not null,
  terms jsonb not null,
  reviewed_at timestamptz not null default clock_timestamp(),
  unique (owner_id,id),
  check (terms->>'merchant' is not distinct from '1370202'
    and terms->>'version' is not distinct from 'recurring-rehearsal-v1'
    and terms->>'review' is not distinct from id::text
    and coalesce(terms->>'currency','') in ('USD','CAD')
    and jsonb_typeof(terms->'lines') is not distinct from 'array'
    and jsonb_array_length(terms->'lines') between 1 and 8)
);
create table gp_recurring_rehearsal.acceptances (
  review_id uuid primary key,
  owner_id uuid not null,
  store_method boolean not null check (store_method),
  repeat_until_cancelled boolean not null check (repeat_until_cancelled),
  accepted_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id,review_id) references gp_recurring_rehearsal.reviews(owner_id,id)
);
create table gp_recurring_rehearsal.schedules (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references gp_recurring_rehearsal.acceptances(review_id),
  code text not null,
  currency text not null check (currency in ('USD','CAD')),
  amount_minor integer not null check (amount_minor between 100 and 999999),
  frequency text not null check (frequency in ('weekly','biweekly','monthly')),
  anchor date not null,
  projected_next date not null,
  unique (review_id,code),
  unique (review_id,code,id),
  check (projected_next=case frequency
    when 'weekly' then anchor+7 when 'biweekly' then anchor+14
    when 'monthly' then (anchor+interval '1 month')::date end)
);
create table gp_recurring_rehearsal.cancellations (
  schedule_id uuid primary key,
  owner_id uuid not null,
  review_id uuid not null,
  code text not null,
  cancelled_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id,review_id) references gp_recurring_rehearsal.reviews(owner_id,id),
  foreign key (review_id,code,schedule_id) references gp_recurring_rehearsal.schedules(review_id,code,id)
);

-- Even a direct insert must match an accepted recurring line. In particular
-- an immutable review containing a one-time gift cannot authorize it to recur.
create function gp_recurring_rehearsal.match_terms() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
begin
  if not exists (
    select from reviews r join acceptances a on a.review_id=r.id
    cross join lateral jsonb_array_elements(r.terms->'lines') l
    where r.id=new.review_id and new.code=l->>'code' and new.frequency=l->>'frequency'
      and new.frequency<>'once' and new.amount_minor::text=l->>'amount_minor'
      and new.currency=r.terms->>'currency' and new.anchor=(r.terms->>'anchor')::date
      and new.projected_next=(l->>'next')::date
  ) then raise exception 'Missing matching recurring consent'; end if;
  return new;
end $$;
create trigger verify_line before insert on gp_recurring_rehearsal.schedules
  for each row execute function gp_recurring_rehearsal.match_terms();

-- One statement persists the decision and all its recurring lines. A failed
-- insert rolls back the entire decision. A repeated decision cannot fire again.
create function gp_recurring_rehearsal.record_schedules() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
begin
  insert into schedules(review_id,code,currency,amount_minor,frequency,anchor,projected_next)
    select r.id,l->>'code',r.terms->>'currency',(l->>'amount_minor')::integer,
      l->>'frequency',(r.terms->>'anchor')::date,(l->>'next')::date
    from reviews r cross join lateral jsonb_array_elements(r.terms->'lines') l
    where r.id=new.review_id and r.owner_id=new.owner_id and l->>'frequency' is distinct from 'once';
  if not found then raise exception 'A recurring line is required'; end if;
  return new;
end $$;
create trigger on_accept after insert on gp_recurring_rehearsal.acceptances
  for each row execute function gp_recurring_rehearsal.record_schedules();

create function gp_recurring_rehearsal.keep_history() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin raise exception 'Immutable rehearsal history'; end $$;
do $$
declare t text;
begin
  foreach t in array array['reviews','acceptances','schedules','cancellations'] loop
    execute format('create trigger keep_history before update or delete or truncate on %I
      for each statement execute function gp_recurring_rehearsal.keep_history()',t);
  end loop;
end $$;

-- Even a held projection has no executable run time. Cancellation removes
-- its next projection without overwriting the original date or consent.
create view gp_recurring_rehearsal.instructions with (security_invoker=true) as
  select r.owner_id,s.review_id,s.id,s.code,s.currency,s.amount_minor,s.frequency,s.anchor,
    a.accepted_at,c.cancelled_at,
    case when c.schedule_id is null then 'held' else 'cancelled' end as state,
    case when c.schedule_id is null then s.projected_next end as next_projection,
    false as active, null::timestamptz as next_run_at
  from gp_recurring_rehearsal.schedules s
  join gp_recurring_rehearsal.acceptances a using (review_id)
  join gp_recurring_rehearsal.reviews r on r.id=s.review_id
  left join gp_recurring_rehearsal.cancellations c on c.schedule_id=s.id;
revoke all on all tables in schema gp_recurring_rehearsal from public;
revoke all on all functions in schema gp_recurring_rehearsal from public;
commit;
