-- Draft only. No scheduler, browser privileges, checkout change or collection authority.
-- A schedule is one previously consented and settled instruction, never a donor-wide card.
create schema gp_care_1376550;
revoke all on schema gp_care_1376550 from public;
create table gp_care_1376550.schedule (
  id uuid primary key,
  person uuid not null,
  data jsonb not null,
  check (data->>'id'=id::text and data->>'merchant'='1376550'
    and data->>'currency' in ('USD','CAD')
    and data->>'status' in ('active','at_risk','lapsed','review','cancelled'))
);
create table gp_care_1376550.operation (
  id uuid primary key,
  gift uuid not null references gp_care_1376550.schedule,
  cycle int not null,
  slot text not null,
  actor uuid,
  state text not null check(state in ('claimed','review','paid','declined','replaced','refused')),
  reference text unique,
  at_time timestamptz not null,
  unique (gift,cycle,slot)
);
create unique index care_paid on gp_care_1376550.operation(gift,cycle) where state='paid';
create unique index care_busy on gp_care_1376550.operation(gift) where state in ('claimed','review');
create table gp_care_1376550.task (
  gift uuid not null references gp_care_1376550.schedule, cycle int not null,
  opened date not null, closed date, closed_by uuid, primary key(gift,cycle)
);
create table gp_care_1376550.notice (
  id uuid primary key default gen_random_uuid(),
  gift uuid not null references gp_care_1376550.schedule,
  dedupe text not null, payload jsonb not null, created timestamptz not null,
  state text not null default 'queued' check(state in ('queued','sending','accepted','review','suppressed','inbox')),
  transport_id text unique, inbox_at timestamptz, requested_by uuid,
  unique(gift,dedupe)
);
create table gp_care_1376550.history (
  id bigint generated always as identity primary key, gift uuid not null references gp_care_1376550.schedule,
  version int not null, event text not null, actor uuid, at_time timestamptz not null, unique(gift,version)
);
revoke all on all tables in schema gp_care_1376550 from public;
alter table gp_care_1376550.schedule enable row level security;
alter table gp_care_1376550.operation enable row level security;
alter table gp_care_1376550.task enable row level security;
alter table gp_care_1376550.notice enable row level security;
alter table gp_care_1376550.history enable row level security;

-- An unobserved result remains discoverable across worker restarts. No lease
-- timeout, retry authorization or additional payment queue is created.
create index care_unobserved on gp_care_1376550.operation(at_time,id)
  where state in ('claimed','review') and slot not like 'method-%' and reference is null;
