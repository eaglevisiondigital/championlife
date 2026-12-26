-- Disposable PostgreSQL only. No payment transport or customer information.
do $$ begin
  if current_setting('giving.claim_fixture',true) is distinct from 'local'
    or current_setting('listen_addresses') <> '' or inet_server_addr() is not null
    or current_database() <> 'postgres' then raise exception 'Require local fixture'; end if;
end $$;
create schema claim_fixture;
revoke all on schema claim_fixture from public;
set search_path = claim_fixture, pg_catalog;

-- Each row reserves a single tokenization attempt before any external work.
create table orders (
  id uuid primary key, checkout uuid unique not null, digest text not null,
  claimed_at timestamptz not null default clock_timestamp(),
  reserved_in bigint not null default txid_current()
);
create table lines (
  ref uuid primary key, oid uuid not null references orders, pos int not null,
  code text not null, body jsonb not null, unique(oid,pos), unique(oid,code)
);
create table dispatches (
  ref uuid primary key references lines, nonce uuid unique not null default gen_random_uuid(),
  initial text, worker int not null default pg_backend_pid(),
  issued_in bigint not null default txid_current()
);
create table observations (
  ref uuid primary key references dispatches,
  tx text unique not null check(tx ~ '^fixture-[a-f0-9-]{36}$'),
  posting uuid unique not null, recovered boolean not null,
  observed_in bigint not null default txid_current()
);
create table reviews (
  ref uuid primary key references observations, approval uuid unique not null,
  approved_in bigint not null default txid_current()
);

-- A checkout, order, leg reference and posting cannot reuse one another's IDs.
create table identifiers (id uuid primary key);
create function fresh(value text) returns boolean language sql immutable as $$
  select coalesce(value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and value not in ('142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'),false)
$$;

create function reserve(c text, compact text) returns void language plpgsql security definer
set search_path=pg_catalog,claim_fixture,pg_temp as $$
declare
  p jsonb:=compact::jsonb;
  k uuid:=(p->>'order')::uuid;
begin
  if not fresh(c) or not fresh(p->>'order') or p is distinct from jsonb_build_object('order',k,'merchant','1370202','mode','test_only','legs',p->'legs')
    or jsonb_array_length(p->'legs') not between 4 and 8 or c=k::text
    or (select count(*) from json_each(compact::json))<>4
    or exists(select from json_array_elements(compact::json->'legs') e
      where (select count(*) from json_each(e))<>8)
    then raise exception 'Invalid plan'; end if;
  insert into orders(id,checkout,digest) values(k,c::uuid,encode(sha256(convert_to(compact,'UTF8')),'hex'));
  insert into lines(ref,oid,pos,code,body)
  select (v->>'reference')::uuid,k,n,v->>'code',v
  from jsonb_array_elements(p->'legs') with ordinality t(v,n)
  where v->>'order'=k::text and fresh(v->>'reference')
    and v->>'currency'='USD' and v->>'amount_minor' ~ '^[1-9][0-9]{2,5}$'
    and v->>'destination'=case
      when v->>'code' in ('1211','1212','1217') then 'Online'
      when v->>'code' in ('21132','21131','4144') then 'SowGo'
      when v->>'code'='1214' then 'Kids' when v->>'code'='1215' then 'Youth' end
    and v->>'mid' ~ '^[a-zA-Z0-9-]{1,32}$' and v->>'processor' ~ '^[a-zA-Z0-9-]{1,32}$'
    and v=jsonb_build_object('reference',v->>'reference','order',k,'code',v->>'code','amount_minor',v->>'amount_minor',
      'currency','USD','destination',v->>'destination','mid',v->>'mid','processor',v->>'processor');
  if not (select count(*)=jsonb_array_length(p->'legs') and count(distinct body->>'destination')=4
    and count(distinct body->>'processor')=4 and count(distinct body->>'mid')=4
    and count(distinct (body->>'destination',body->>'processor',body->>'mid'))=4 from lines where oid=k)
    then raise exception 'Invalid routes'; end if;
  insert into identifiers select k union all select c::uuid union all select ref from lines where oid=k;
end $$;

-- Only the next committed leg can proceed. A missing observation never expires.
create function claim(k uuid, leg jsonb) returns uuid language plpgsql security definer
set search_path=pg_catalog,claim_fixture,pg_temp as $$
declare
  target lines%rowtype;
  first_tx text;
  ticket uuid;
begin
  perform 1 from orders where id=k and reserved_in<>txid_current() for update;
  if not found then raise exception 'Uncommitted order'; end if;
  select * into strict target from lines where oid=k and body=leg;
  if exists(select from lines l left join observations o using(ref) left join reviews r using(ref)
      where l.oid=k and l.pos<target.pos and (o.tx is null or o.observed_in=txid_current()
      or (o.recovered and (r.approval is null or r.approved_in=txid_current()))))
    then raise exception 'Previous leg requires observation or approval'; end if;
  if target.pos>1 then
    select tx into strict first_tx from observations join lines using(ref) where oid=k and pos=1;
  end if;
  insert into dispatches(ref,initial) values(target.ref,first_tx) returning nonce into ticket;
  return ticket;
end $$;

-- Exact mock response only. A reconnect or lost reply must enter recovery.
-- The ticket permits one observation and never authorizes a second dispatch.
create function observe(ticket uuid, evidence jsonb, recovery boolean) returns void
language plpgsql security definer set search_path=pg_catalog,claim_fixture,pg_temp as $$
declare
  d dispatches%rowtype;
  expected jsonb;
begin
  select * into strict d from dispatches where nonce=ticket and issued_in<>txid_current();
  if not recovery and d.worker<>pg_backend_pid() then raise exception 'Require recovery'; end if;
  select jsonb_build_object('leg',body,'merchant','1370202','testMode',true,'status','settled',
    'initial',d.initial,'transaction',evidence->>'transaction','posting',(evidence->>'posting')::uuid)
    into strict expected from lines where ref=d.ref;
  if not fresh(evidence->>'posting') or evidence is distinct from expected then raise exception 'Evidence mismatch'; end if;
  insert into identifiers values((evidence->>'posting')::uuid);
  insert into observations(ref,tx,posting,recovered)
    values(d.ref,evidence->>'transaction',(evidence->>'posting')::uuid,recovery);
end $$;

create function approve(r uuid, a uuid) returns void language plpgsql security definer
set search_path=pg_catalog,claim_fixture,pg_temp as $$
begin
  insert into reviews(ref,approval) select ref,a from observations
    where ref=r and recovered and observed_in<>txid_current();
  if not found then raise exception 'Require committed recovery'; end if;
end $$;

-- Export only a complete, reviewed claim. No payment or permission is inferred.
create view completed as
select o.id,jsonb_build_object('merchant','1370202','mode','synthetic_fixture','order',o.id,
  'orderSha256',o.digest,'claimedAt',to_char(o.claimed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'legs',jsonb_agg(jsonb_build_object('reference',l.ref,'transaction',v.tx,'posting',v.posting) order by l.pos)) packet
from orders o join lines l on l.oid=o.id left join observations v using(ref) left join reviews r using(ref)
group by o.id having bool_and(v.tx is not null and (not v.recovered or r.approval is not null));

create role mock_worker;
create role mock_reviewer;
revoke execute on all functions in schema claim_fixture from public;
grant usage on schema claim_fixture to mock_worker,mock_reviewer;
grant execute on function reserve(text,text),claim(uuid,jsonb),observe(uuid,jsonb,boolean) to mock_worker;
grant execute on function approve(uuid,uuid) to mock_reviewer;
reset search_path;
