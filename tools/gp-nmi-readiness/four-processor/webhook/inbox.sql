-- Offline Phase C candidate. Requires the exact, empty checkout/store.sql (A)
-- and checkout/authority.sql (B) installation. No automatic migration or grants.
-- Evidence is append-only. The ingress identity cannot call checkout operations.
begin;
set local search_path = pg_catalog, pg_temp;
set local row_security = off;
set local lock_timeout = '2s';

-- Run inside the receiver transaction. Never install a guard function or grant.
-- Keep the locks until commit. The operator must also exclude concurrent DDL.
do $require_ab$
declare
  v_schema oid := to_regnamespace('gp_split_test');
  v_owner oid := current_user::regrole;
  v_table text;
  v_nonempty boolean;
  v_mismatch text;
begin
  if not exists (select from pg_namespace where oid = v_schema and nspowner = v_owner
                 and nspacl = acldefault('n', v_owner)) then
    raise exception 'Phase C refused: missing AB schema or unexpected schema access' using errcode = 'P0AB1';
  end if;

  lock table gp_split_test.orders, gp_split_test.lines, gp_split_test.identifiers,
    gp_split_test.starts, gp_split_test.dispatches, gp_split_test.responses,
    gp_split_test.transactions, gp_split_test.captures, gp_split_test.postings,
    gp_split_test.authorizations, gp_split_test.controls, gp_split_test.revocations,
    gp_split_test.consents in access exclusive mode nowait;

  -- Check ownership and privileges separately so the approved owner's name and
  -- local OIDs need not be baked into the reviewed definitions.
  if exists (select from pg_class where relnamespace = v_schema and
        (relowner <> v_owner or (relkind in ('r','v') and relacl is distinct from acldefault('r', v_owner))))
    or exists (select from pg_proc where pronamespace = v_schema and
        (prokind <> 'f' or proowner <> v_owner or
         proacl is distinct from array[makeaclitem(v_owner, v_owner, 'EXECUTE', false)]))
    or exists (select from pg_attribute a join pg_class r on r.oid = a.attrelid
        where r.relnamespace = v_schema and a.attacl is not null)
    or exists (select from pg_policy p join pg_class r on r.oid = p.polrelid
        where r.relnamespace = v_schema)
    or exists (select from pg_trigger t join pg_class r on r.oid = t.tgrelid
        where r.relnamespace = v_schema and t.tgenabled <> 'O') then
    raise exception 'Phase C refused: AB ownership, access, policy or trigger drift' using errcode = 'P0AB1';
  end if;

  -- Reviewed AB definitions, grouped for diagnostics. Compare sorted, qualified
  -- catalog entries without cluster-local OIDs. NOT NULL is covered by attnotnull
  -- on both PG17 and PG18. Ignore generated TOAST names and PG18's extra NOT NULL
  -- constraint rows. See README for the independent baseline and review procedure.
  with relations as (
    select * from pg_class where relnamespace = v_schema
  ), targets as (
    select 'pg_namespace'::regclass as cat, v_schema as oid
    union all select 'pg_class'::regclass, oid from relations
    union all select 'pg_proc'::regclass, oid from pg_proc where pronamespace = v_schema
    union all select 'pg_type'::regclass, oid from pg_type where typnamespace = v_schema
  ), entries(category, item) as (
    select 'relations', jsonb_build_array(relname, relkind, relpersistence, relrowsecurity,
      relforcerowsecurity, reloptions, relispartition, relreplident)::text
    from relations
    union all
    select 'columns', jsonb_build_array(r.relname, a.attnum, a.attname,
      format_type(a.atttypid,a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated,
      a.attcollation::regcollation::text, pg_get_expr(d.adbin,d.adrelid))::text
    from relations r join pg_attribute a on a.attrelid = r.oid
    left join pg_attrdef d on d.adrelid = r.oid and d.adnum = a.attnum
    where r.relkind in ('r','v') and a.attnum > 0
    union all
    select 'functions', jsonb_build_array(pg_get_functiondef(p.oid), p.proconfig, p.prosecdef)::text
    from pg_proc p where p.pronamespace = v_schema
    union all
    select 'views', jsonb_build_array(relname, pg_get_viewdef(oid, false))::text
    from relations where relkind = 'v'
    union all
    select 'triggers', jsonb_build_array(t.tgenabled, pg_get_triggerdef(t.oid))::text
    from pg_trigger t join relations r on r.oid = t.tgrelid where not t.tgisinternal
    union all
    select 'constraints', jsonb_build_array(conrelid::regclass::text, conname,
      convalidated, pg_get_constraintdef(oid))::text
    from pg_constraint where connamespace = v_schema and contype <> 'n'
    union all
    select 'indexes', jsonb_build_array(i.indisready, i.indisvalid, pg_get_indexdef(r.oid))::text
    from relations r join pg_index i on i.indexrelid = r.oid
    union all
    select 'dependencies', jsonb_build_array(d.deptype,
      (pg_identify_object(d.refclassid, d.refobjid, d.refobjsubid)).identity,
      (pg_identify_object(d.classid, d.objid, d.objsubid)).identity)::text
    from pg_depend d join targets t on d.refclassid = t.cat and d.refobjid = t.oid
    where not (d.classid = 'pg_class'::regclass and d.deptype = 'i' and
      exists (select from pg_class where oid = d.objid and relkind = 't'))
      and not (d.classid = 'pg_constraint'::regclass and
        exists (select from pg_constraint where oid = d.objid and contype = 'n'))
  ), observed as (
    select category, count(*) as n,
      encode(sha256(convert_to(string_agg(item, chr(10) order by item collate "C"), 'UTF8')), 'hex') as digest
    from entries group by category
  ), expected(category, n, digest) as (values
    ('columns', 70, '314d263ce3accb55eabf15b4b0d5a97520200695034ea5934813f166d3a2829a'),
    ('constraints', 45, '016090fa3c3d851155ddbe32d1919ef0f5d75a4c0a5d7b11349358b0481f0902'),
    ('dependencies', 187, '131f1a981d9472393460f2bbd2c1bfc111c8ac572c55953c51ef4b6e2b205f0b'),
    ('functions', 13, '12e87f24b73d328aed15f6419af41957d42fc2f7a09105d20e16ed77fc4a4d83'),
    ('indexes', 23, '4e5ecbacc9411827d0b61b2a0af89e2ea8a1ee79651d37107ca6667f90016a00'),
    ('relations', 38, 'be596ddaa199ad2fef12210b649ef4908a7dfb5f260053f7bd07187691c2987b'),
    ('triggers', 2, '7b000d97bdff914912b2e22f71b2d51ca225255b060bfe13031402f9574ea44d'),
    ('views', 2, 'da451c00df69e5f0e0c38319c02382ba172f2abdb0a085eaa9a5189ea15c06c1')
  )
  select string_agg(category, ', ' order by category) into v_mismatch
  from expected e full join observed o using (category)
  where e.n is distinct from o.n or e.digest is distinct from o.digest;

  if v_mismatch is not null then
    raise exception 'Phase C refused: AB inventory mismatch in %', v_mismatch using errcode = 'P0AB1';
  end if;

  -- Only the verified 13 ordinary tables can reach this loop. No application
  -- functions are invoked. A filtered read or an unreadable table must abort.
  for v_table in select relname from pg_class where relnamespace = v_schema and relkind = 'r' loop
    execute format('select exists (select from only gp_split_test.%I)', v_table) into v_nonempty;
    if v_nonempty then
      raise exception 'Phase C refused: AB table % is populated', v_table using errcode = 'P0AB1';
    end if;
  end loop;
exception
  when undefined_table or invalid_schema_name or wrong_object_type or insufficient_privilege or lock_not_available then
    raise exception 'Phase C refused: AB tables missing, inaccessible or busy (%)', sqlstate using errcode = 'P0AB1';
end
$require_ab$;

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
