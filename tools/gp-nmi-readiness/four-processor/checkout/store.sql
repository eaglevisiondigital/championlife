-- Review separately from the 1376550 schema. No install or grants are automatic.
-- Dedicated private database schema for gateway 1370202 in Test Mode only.
-- Grant USAGE and EXECUTE on the named operations to approved backend roles only.
-- Keep recover() separate from the checkout worker. Never grant table writes.
begin;
create schema gp_split_test;
revoke all on schema gp_split_test from public;
set local search_path = pg_catalog, gp_split_test, pg_temp;

-- Append-only records. Each committed dispatch consumes its leg permanently.
-- Save the exact compact plan before tokenization to preserve its digest.
create table gp_split_test.orders (
  id uuid primary key, checkout uuid unique not null, plan text not null,
  digest text not null,
  claimed_at timestamptz not null default clock_timestamp(),
  reserved_in bigint not null default txid_current()
);
create table gp_split_test.lines (
  ref uuid primary key, oid uuid not null references gp_split_test.orders,
  pos smallint not null, code text not null, body jsonb not null,
  unique(oid, pos), unique(oid, code)
);
create table gp_split_test.identifiers (id uuid primary key);
create table gp_split_test.starts (
  oid uuid primary key references gp_split_test.orders,
  token_digest text unique not null check(token_digest ~ '^[0-9a-f]{64}$'),
  started_in bigint not null default txid_current()
);
create table gp_split_test.dispatches (
  ref uuid primary key references gp_split_test.lines, nonce uuid unique not null default gen_random_uuid(),
  initial text, claimed_at timestamptz not null default clock_timestamp(),
  issued_in bigint not null default txid_current()
);
create table gp_split_test.responses (
  ref uuid primary key references gp_split_test.dispatches,
  status text not null check(status in ('declined','review','captured','settled')),
  observed_at timestamptz not null default clock_timestamp()
);
-- A review with a known transaction also reserves its ID across all orders.
create table gp_split_test.transactions (
  ref uuid primary key references gp_split_test.dispatches,
  tx text unique not null check(tx ~ '^[1-9][0-9]{0,31}$')
);
create table gp_split_test.captures (
  ref uuid primary key references gp_split_test.transactions,
  recovered boolean not null, observed_in bigint not null default txid_current(),
  observed_at timestamptz not null default clock_timestamp()
);
create table gp_split_test.postings (
  ref uuid primary key references gp_split_test.captures, posting uuid unique not null default gen_random_uuid(),
  posted_at timestamptz not null default clock_timestamp()
);

create function gp_split_test.fresh(v text) returns boolean language sql immutable set search_path=pg_catalog,gp_split_test,pg_temp as $$
  select coalesce(v ~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' and v not in ('142b386e-c88e-4e16-b0b5-cc6da822824a',
      '960c7207-aea4-4036-990f-de78fcd47573'),false)
$$;

-- The server verifies the private route-map fingerprint. Do not accept any
-- routes, amounts or fund choices from a caller after this reservation.
create function gp_split_test.reserve(c text, compact text) returns boolean
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
declare
  p jsonb:=compact::jsonb;
  k uuid:=(p->>'order')::uuid;
begin
  if not fresh(c) or not fresh(p->>'order') or octet_length(compact)>8192
     or p is distinct from jsonb_build_object('order',k,'merchant','1370202','mode','test_only','legs',p->'legs')
     or jsonb_array_length(p->'legs') not between 1 and 8
     or (select count(*) from json_each(compact::json))<>4
     or exists(select from json_array_elements(compact::json->'legs') e where (select count(*) from json_each(e))<>8)
  then raise exception 'Invalid plan'; end if;
  insert into orders(id,checkout,plan,digest) values(k,c::uuid,compact,encode(sha256(convert_to(compact,'UTF8')),'hex'));
  insert into lines(ref,oid,pos,code,body)
    select (v->>'reference')::uuid,k,n,v->>'code',v
    from jsonb_array_elements(p->'legs') with ordinality t(v,n)
    where fresh(v->>'reference') and v->>'currency' in ('USD','CAD')
      and v->>'amount_minor' ~ '^[1-9][0-9]{2,5}$'
      and v->>'destination'=case
        when v->>'code' in ('1211','1212','1217') then 'Online'
        when v->>'code' in ('21132','21131','4144') then 'SowGo'
        when v->>'code'='1214' then 'Kids' when v->>'code'='1215' then 'Youth' end
      and v->>'processor' ~ '^[1-9][0-9]{6}$' and v->>'mid' ~ '^[1-9][0-9]{12}$'
      and v=jsonb_build_object('order',k,'reference',v->>'reference','code',v->>'code',
        'amount_minor',v->>'amount_minor','currency',v->>'currency','destination',v->>'destination',
        'processor',v->>'processor','mid',v->>'mid');
  if not (select count(*)=jsonb_array_length(p->'legs') and count(distinct body->>'currency')=1
    and count(distinct body->>'destination')=count(distinct body->>'processor')
    and count(distinct body->>'destination')=count(distinct body->>'mid')
    and count(distinct body->>'destination')=count(distinct (body->>'destination',body->>'processor',body->>'mid'))
    from lines where oid=k)
  then raise exception 'Invalid line or route'; end if;
  insert into identifiers select k union all select c::uuid union all select ref from lines where oid=k;
  return true;
end $$;

create function gp_split_test.start_checkout(k uuid, digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
begin
  insert into starts(oid,token_digest)
    select id,$2 from orders where id=k and reserved_in<>txid_current();
  if not found then raise exception 'Expected committed reservation'; end if;
  return true;
end $$;

create function gp_split_test.claim(k uuid, r uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
declare
  n int;
  first_tx text;
  ticket uuid;
begin
  perform 1 from orders o join starts s on s.oid=o.id
    where o.id=k and s.started_in<>txid_current() for update of o;
  if not found then raise exception 'Expected committed token claim'; end if;
  select pos into strict n from lines where oid=k and ref=r;
  -- A restart never gets a reusable Vault method. Recovery only establishes
  -- the accounting result and cannot authorize any subsequent dispatch.
  if exists(select from lines l left join captures c using(ref) where l.oid=k and l.pos<n
    and (c.ref is null or c.recovered or c.observed_in=txid_current()))
  then raise exception 'Previous capture missing or held'; end if;
  if n>1 then
    select t.tx into strict first_tx from transactions t join lines l using(ref) where l.oid=k and l.pos=1;
  end if;
  insert into dispatches(ref,initial) values(r,first_tx) returning nonce into ticket;
  return ticket;
end $$;

create function gp_split_test.observe(k uuid,r uuid,ticket uuid,state text,provider_id text) returns boolean
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
begin
  perform 1 from orders where id=k for update;
  if not exists(select from lines join dispatches using(ref)
     where oid=k and ref=r and nonce=ticket and issued_in<>txid_current())
     or exists(select from captures where ref=r)
     or (state='declined' and provider_id is not null)
  then raise exception 'Invalid response'; end if;
  insert into responses(ref,status) values(r,state);
  if provider_id is not null then insert into transactions values(r,provider_id); end if;
  if state in ('captured','settled') then
    insert into captures(ref,recovered) values(r,false);
    if state='settled' then insert into postings(ref) values(r); end if;
  end if;
  return true;
end $$;

-- Separate trusted Query recovery. Does not return the nonce or reopen a sale.
create function gp_split_test.recover(k uuid,r uuid,provider_id text,state text) returns boolean
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
begin
  perform 1 from orders where id=k for update;
  if state is null or state not in ('captured','settled')
     or not exists(select from lines join dispatches using(ref)
       left join responses using(ref) where oid=k and ref=r and issued_in<>txid_current()
       and (status is null or status='review'))
  then raise exception 'Invalid recovery'; end if;
  insert into transactions values(r,provider_id) on conflict(ref) do nothing;
  if not exists(select from transactions where ref=r and tx=provider_id)
  then raise exception 'Recovery transaction mismatch'; end if;
  insert into captures(ref,recovered) values(r,true);
  if state='settled' then insert into postings(ref) values(r); end if;
  return true;
end $$;

create function gp_split_test.settle(k uuid,r uuid,provider_id text) returns boolean
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
begin
  perform 1 from orders where id=k for update;
  if not exists(select from lines join captures using(ref) join transactions using(ref)
    where oid=k and ref=r and tx=provider_id and observed_in<>txid_current())
  then raise exception 'Expected matching capture'; end if;
  insert into postings(ref) values(r) on conflict(ref) do nothing;
  return true;
end $$;

create function gp_split_test.snapshot(k uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
  select jsonb_build_object('checkout',o.checkout,'plan',o.plan,'started',s.oid is not null,
    'lines',jsonb_agg(jsonb_build_object('reference',l.ref,'transaction',t.tx,'status',
      case when p.ref is not null then 'settled' when c.ref is not null then 'captured'
        when b.ref is not null then b.status when d.ref is not null then 'dispatching' else 'ready' end)
      order by l.pos))
  from orders o join lines l on l.oid=o.id left join starts s on s.oid=o.id
  left join dispatches d using(ref) left join responses b using(ref)
  left join transactions t using(ref) left join captures c using(ref) left join postings p using(ref)
  where o.id=k group by o.id,s.oid
$$;

create function gp_split_test.snapshot_by_checkout(k uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
  select snapshot(id) from orders where checkout=k
$$;

-- Private reviewer evidence. A posting always derives its amount and route
-- from the immutable reserved leg. No revenue is recognized at capture.
create view gp_split_test.ledger with (security_invoker=true) as
  select o.id as order_id,l.ref as reference,l.code,l.body->>'processor' as processor,
    l.body->>'mid' as mid,l.body->>'amount_minor' as amount_minor,l.body->>'currency' as currency,
    t.tx as transaction_id,p.posting,p.posted_at
  from orders o join lines l on l.oid=o.id join transactions t using(ref) join postings p using(ref);
-- A reviewer adds the independent_test mode only after checking provenance.
-- Local PostgreSQL runs can never assert an independent hosted observation.
create view gp_split_test.completed with (security_invoker=true) as
  select o.id,jsonb_build_object('merchant','1370202','order',o.id,
    'orderSha256',o.digest,'claimedAt',to_char(o.claimed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'legs',jsonb_agg(jsonb_build_object('reference',l.ref,'transaction',t.tx,'posting',p.posting) order by l.pos)) packet
  from orders o join lines l on l.oid=o.id left join transactions t using(ref) left join postings p using(ref)
  group by o.id having bool_and(p.ref is not null);

-- No row policies. Only the owner-backed operations can read or append.
alter table gp_split_test.orders enable row level security;
alter table gp_split_test.lines enable row level security;
alter table gp_split_test.identifiers enable row level security;
alter table gp_split_test.starts enable row level security;
alter table gp_split_test.dispatches enable row level security;
alter table gp_split_test.responses enable row level security;
alter table gp_split_test.transactions enable row level security;
alter table gp_split_test.captures enable row level security;
alter table gp_split_test.postings enable row level security;
revoke all on all tables in schema gp_split_test from public;
revoke execute on all functions in schema gp_split_test from public;
commit;
