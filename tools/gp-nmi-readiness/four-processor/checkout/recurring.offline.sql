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
  root_id uuid not null,
  revision integer not null check (revision>0),
  previous_id uuid unique,
  cancellations_seen integer not null,
  reviewed_at timestamptz not null default clock_timestamp(),
  unique (owner_id,id),
  unique (root_id,revision),
  foreign key (owner_id,previous_id) references gp_recurring_rehearsal.reviews(owner_id,id),
  check (previous_id is distinct from id and terms->>'replaces' is not distinct from previous_id::text),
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
  root_id uuid not null,
  code text not null,
  cancelled_at timestamptz not null default clock_timestamp(),
  unique(root_id,code),
  foreign key (owner_id,review_id) references gp_recurring_rehearsal.reviews(owner_id,id),
  foreign key (review_id,code,schedule_id) references gp_recurring_rehearsal.schedules(review_id,code,id)
);

-- Every edit, decision and cancellation takes the same original review lock.
-- Read committed gives the checks after a wait a fresh view of the winner.
create function gp_recurring_rehearsal.lock_review(actor uuid, target uuid) returns uuid
language plpgsql volatile set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
declare root uuid;
begin
  if current_setting('transaction_isolation')<>'read committed'
  then raise exception 'Recurring rehearsal held'; end if;
  select r.root_id into root from reviews r where r.id=target and r.owner_id=actor;
  if not found then raise exception 'Recurring rehearsal held'; end if;
  perform 1 from reviews where id=root for update;
  return root;
end $$;

create function gp_recurring_rehearsal.sequence_review() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
declare parent reviews%rowtype; baseline jsonb; target text; idx integer; prior_line jsonb; edited_line jsonb;
begin
  if new.previous_id is null then
    if new.terms ? 'editCode' then raise exception 'Recurring rehearsal held'; end if;
    new.root_id:=new.id;
    new.revision:=1;
  else
    new.root_id:=lock_review(new.owner_id,new.previous_id);
    if exists(select from reviews where previous_id=new.previous_id and id<>new.id)
    then raise exception 'Recurring rehearsal held'; end if;
    select * into strict parent from reviews where id=new.previous_id;
    new.revision:=parent.revision+1;
    if new.terms->>'currency' is distinct from parent.terms->>'currency'
    then raise exception 'Recurring rehearsal held'; end if;
    if new.terms ? 'editCode' then
      -- Compare against the last accepted gift. An abandoned draft for a
      -- cancelled fund may be discarded, never carried into sibling terms.
      target:=new.terms->>'editCode';
      select r.terms into baseline from reviews r join acceptances a on a.review_id=r.id
        where r.root_id=new.root_id and r.revision<=parent.revision order by r.revision desc limit 1;
      if baseline is null or jsonb_typeof(new.terms->'editCode') is distinct from 'string'
        or (parent.terms->>'editCode' is distinct from target
            and not exists(select from cancellations where root_id=new.root_id and code=parent.terms->>'editCode')
            and not exists(select from acceptances where review_id=parent.id))
        or new.terms->'cancelledCodes' is distinct from
           (select coalesce(jsonb_agg(c.code order by c.code),'[]'::jsonb)
              from cancellations c where c.root_id=new.root_id)
        or new.terms->'cancelledCodes' ? target
        or (new.terms - array['review','replaces','editCode','lines','cancelledCodes','disclosure']) is distinct from
           (baseline - array['review','replaces','editCode','lines','cancelledCodes','disclosure'])
      then raise exception 'Recurring rehearsal held'; end if;
      select (n-1)::integer,l into idx,prior_line
        from jsonb_array_elements(baseline->'lines') with ordinality q(l,n)
        where l->>'code'=target;
      edited_line:=new.terms->'lines'->idx;
      if idx is null or prior_line->>'frequency'='once'
        or coalesce(edited_line->>'frequency','') not in ('weekly','biweekly','monthly')
        or (edited_line - array['amount_minor','frequency','next']) is distinct from
           (prior_line - array['amount_minor','frequency','next'])
        or (edited_line - 'next') is not distinct from (prior_line - 'next')
        or ((new.terms->'lines') - idx) is distinct from ((baseline->'lines') - idx)
      then raise exception 'Recurring rehearsal held'; end if;
    end if;
  end if;
  select count(*) into new.cancellations_seen from cancellations where root_id=new.root_id;
  new.reviewed_at:=clock_timestamp();
  return new;
end $$;
create trigger sequence_review before insert on gp_recurring_rehearsal.reviews
  for each row execute function gp_recurring_rehearsal.sequence_review();

create function gp_recurring_rehearsal.check_decision() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
declare root uuid; reviewed reviews%rowtype;
begin
  root:=lock_review(new.owner_id,new.review_id);
  if exists(select from reviews where previous_id=new.review_id)
  then raise exception 'Recurring rehearsal held'; end if;
  -- An exact replay of a committed decision is a read-only acknowledgement.
  if exists(select from acceptances where review_id=new.review_id) then return new; end if;
  select * into strict reviewed from reviews where id=new.review_id;
  if reviewed.cancellations_seen<>(select count(*) from cancellations where root_id=root)
    or exists(select from cancellations c, jsonb_array_elements(reviewed.terms->'lines') l
              where c.root_id=root and c.code=l->>'code' and l->>'frequency'<>'once'
                and (not (reviewed.terms ? 'editCode') or reviewed.terms->>'editCode'=c.code))
  then raise exception 'Recurring rehearsal held'; end if;
  new.accepted_at:=clock_timestamp();
  return new;
end $$;
create trigger check_decision before insert on gp_recurring_rehearsal.acceptances
  for each row execute function gp_recurring_rehearsal.check_decision();

-- A cancellation targets the reviewed fund across this revision chain only.
-- Keep the original, fully scoped schedule ID as evidence of the request.
create function gp_recurring_rehearsal.scope_cancel() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
begin
  new.root_id:=lock_review(new.owner_id,new.review_id);
  new.cancelled_at:=clock_timestamp();
  return new;
end $$;
create trigger scope_cancel before insert on gp_recurring_rehearsal.cancellations
  for each row execute function gp_recurring_rehearsal.scope_cancel();

-- Even a direct insert must match an accepted recurring line. In particular
-- an immutable review containing a one-time gift cannot authorize it to recur.
create function gp_recurring_rehearsal.match_terms() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
begin
  if not exists (
    select from reviews r join acceptances a on a.review_id=r.id
    cross join lateral jsonb_array_elements(r.terms->'lines') l
    where r.id=new.review_id and new.code=l->>'code' and new.frequency=l->>'frequency'
      and (not (r.terms ? 'editCode') or r.terms->>'editCode'=new.code)
      and new.frequency<>'once' and new.amount_minor::text=l->>'amount_minor'
      and new.currency=r.terms->>'currency' and new.anchor=(r.terms->>'anchor')::date
      and new.projected_next=(l->>'next')::date
  ) then raise exception 'Missing matching recurring consent'; end if;
  return new;
end $$;
create trigger verify_line before insert on gp_recurring_rehearsal.schedules
  for each row execute function gp_recurring_rehearsal.match_terms();

-- A complete review records every recurring line. An explicit fund edit
-- records just its target and keeps each sibling's existing consent and ID.
create function gp_recurring_rehearsal.record_schedules() returns trigger
language plpgsql set search_path=pg_catalog,gp_recurring_rehearsal,pg_temp as $$
begin
  insert into schedules(review_id,code,currency,amount_minor,frequency,anchor,projected_next)
    select r.id,l->>'code',r.terms->>'currency',(l->>'amount_minor')::integer,
      l->>'frequency',(r.terms->>'anchor')::date,(l->>'next')::date
    from reviews r cross join lateral jsonb_array_elements(r.terms->'lines') l
    where r.id=new.review_id and r.owner_id=new.owner_id and l->>'frequency' is distinct from 'once'
      and (not (r.terms ? 'editCode') or r.terms->>'editCode'=l->>'code');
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
    case when c.schedule_id is not null then 'cancelled'
         when r.revision<latest.rev then 'superseded' else 'held' end as state,
    case when c.schedule_id is null and r.revision=latest.rev then s.projected_next end as next_projection,
    false as active, null::timestamptz as next_run_at
  from gp_recurring_rehearsal.schedules s
  join gp_recurring_rehearsal.acceptances a using (review_id)
  join gp_recurring_rehearsal.reviews r on r.id=s.review_id
  cross join lateral (
    select max(v.revision) as rev from gp_recurring_rehearsal.reviews v
    join gp_recurring_rehearsal.acceptances d on d.review_id=v.id
    where v.root_id=r.root_id
      and (not (v.terms ? 'editCode') or v.terms->>'editCode'=s.code)
  ) latest
  left join gp_recurring_rehearsal.cancellations c on c.root_id=r.root_id and c.code=s.code;
revoke all on all tables in schema gp_recurring_rehearsal from public;
revoke all on all functions in schema gp_recurring_rehearsal from public;
commit;
