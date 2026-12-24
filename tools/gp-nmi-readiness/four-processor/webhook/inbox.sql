-- Offline candidate after checkout/store.sql. No automatic migration or grants.
-- Evidence is append-only. The ingress identity cannot call checkout operations.
begin;
create table gp_split_test.webhook_actions (
  kind text not null check (kind in ('sale','refund','void')),
  tx text not null check (tx ~ '^[1-9][0-9]{0,31}$' and tx !~ '^[0-9]{13,19}$'),
  details jsonb not null,
  primary key (kind,tx)
);
create table gp_split_test.webhook_deliveries (
  event_id text primary key check (event_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  kind text not null,
  tx text not null,
  received_at timestamptz not null default clock_timestamp(),
  foreign key(kind,tx) references gp_split_test.webhook_actions
);
alter table gp_split_test.webhook_actions enable row level security;
alter table gp_split_test.webhook_deliveries enable row level security;

-- Resolve against the committed dispatch and transaction every time. A webhook
-- arriving before observe() needs no second delivery. Never match on amount.
create view gp_split_test.webhook_matches with (security_invoker=true) as
with incoming as (
  select kind,tx,details as e, (details->>'reference')::uuid as hint,
         coalesce(details->>'original',tx) as original
  from gp_split_test.webhook_actions
)
select a.kind,a.tx,a.original,l.oid,l.ref,l.code,
  case
    when (a.hint is not null and (d.ref is null or l.ref<>a.hint))
      or (t.ref is not null and d.ref is null)
      or (own.ref is not null and own.ref is distinct from t.ref)
      or (l.ref is not null and (
          l.body->>'processor' is distinct from a.e->>'processor'
       or l.body->>'destination' is distinct from a.e->>'destination'
       or l.body->>'mid' is distinct from a.e->>'mid'
       or (a.e->>'currency' is not null and l.body->>'currency' is distinct from a.e->>'currency')
       or (a.e->>'amount_minor' is not null and l.body->>'amount_minor' is distinct from a.e->>'amount_minor')
       or (bound.tx is not null and bound.tx<>a.original
           and (a.kind='sale' or a.e->>'original' is not null))))
      then 'conflict'
    when t.ref is null then 'unmatched'
    else 'linked'
  end as link,
  p.ref is not null as posted
from incoming a
left join gp_split_test.transactions t on t.tx=a.original
left join gp_split_test.transactions own on own.tx=a.tx
left join gp_split_test.lines l on l.ref=coalesce(t.ref,a.hint)
left join gp_split_test.dispatches d on d.ref=l.ref
left join gp_split_test.transactions bound on bound.ref=l.ref
left join gp_split_test.postings p on p.ref=l.ref;

-- Private reviewer view only. A late sale cannot remove an adjustment hold.
-- A sale on its own cannot insert a capture or a settlement posting.
create view gp_split_test.webhook_evidence with (security_invoker=true) as
select m.kind,m.tx,m.original,m.link,
  case when m.link='linked' then m.oid end as order_id,
  case when m.link='linked' then m.ref end as reference,
  case when m.link='linked' then m.code end as code,
  case
    when m.link<>'linked' then m.link
    when m.kind<>'sale' or exists (
      select from gp_split_test.webhook_matches a
       where a.kind in ('refund','void') and (a.original=m.tx or a.ref=m.ref)
    ) then 'adjustment_review'
    when m.posted then 'posting_matched'
    else 'query_required'
  end as disposition
from gp_split_test.webhook_matches m;

create function gp_split_test.receive_webhook(
  delivery text, fingerprint text, action_kind text, provider_tx text, e jsonb
) returns text language plpgsql security definer
set search_path=pg_catalog,gp_split_test,pg_temp as $$
declare
  first_observation boolean;
begin
  -- Accept only a fixed safe projection from the signature-verifying receiver.
  if (jsonb_typeof(e)='object' and
      e = jsonb_build_object('merchant','1370202','test',true,
        'processor',e->>'processor','destination',e->>'destination','mid',e->>'mid',
        'original',e->>'original','currency',e->>'currency','reference',e->>'reference',
        'amount_minor',e->>'amount_minor')
      and e->>'processor' ~ '^[1-9][0-9]{6}$'
      and e->>'destination' in ('Online','SowGo','Kids','Youth')
      and e->>'mid' ~ '^[1-9][0-9]{12}$'
      and (e->>'original' is null or (action_kind<>'sale' and e->>'original' ~ '^[1-9][0-9]{0,31}$'
          and e->>'original' !~ '^[0-9]{13,19}$'))
      and (e->>'currency' is null or e->>'currency' in ('USD','CAD'))
      and (e->>'reference' is null or gp_split_test.fresh(e->>'reference'))
      and (e->>'amount_minor' is null or e->>'amount_minor' ~ '^[1-9][0-9]{2,5}$')
      and delivery !~ '^[0-9]{13,19}$') is not true
  then raise exception 'Invalid TEST projection' using errcode='GP409'; end if;

  -- The two unique keys serialize identical events and redelivery under a
  -- different event ID. Any conflicting insert aborts this whole statement.
  insert into webhook_actions(kind,tx,details) values(action_kind,provider_tx,e)
    on conflict(kind,tx) do nothing;
  first_observation := found;
  if not first_observation and not exists (
     select from webhook_actions where kind=action_kind and tx=provider_tx and details=e)
  then raise exception 'Conflicting TEST action' using errcode='GP409'; end if;

  insert into webhook_deliveries(event_id,digest,kind,tx)
    values(delivery,fingerprint,action_kind,provider_tx) on conflict(event_id) do nothing;
  if not found and not exists (
     select from webhook_deliveries where event_id=delivery and digest=fingerprint
       and kind=action_kind and tx=provider_tx)
  then raise exception 'Conflicting TEST delivery' using errcode='GP409'; end if;

  if exists(select from webhook_matches where kind=action_kind and tx=provider_tx and link='conflict')
  then raise exception 'Conflicting TEST leg' using errcode='GP409'; end if;
  return case when first_observation then 'recorded' else 'duplicate' end;
end $$;

revoke all on gp_split_test.webhook_actions, gp_split_test.webhook_deliveries,
  gp_split_test.webhook_matches, gp_split_test.webhook_evidence from public;
revoke all on function gp_split_test.receive_webhook(text,text,text,text,jsonb) from public;
commit;
