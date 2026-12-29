-- Test Mode 1370202 only. Separate from the 1376550 checkout.
-- No pre-authorized checkout, credential, role grant or window-opening command.
-- An independent operator supplies time-limited evidence. The checkout worker
-- can read the decision but cannot grant itself authority or refresh evidence.
begin;
create table gp_split_test.authorizations (
  checkout uuid primary key check (gp_split_test.fresh(checkout::text)),
  session_sha256 text unique not null check (session_sha256 ~ '^[0-9a-f]{64}$'),
  approval uuid unique not null,
  api_fingerprint text not null check (api_fingerprint ~ '^[0-9a-f]{64}$'),
  widget_fingerprint text not null check (widget_fingerprint ~ '^[0-9a-f]{64}$'),
  currency text not null check (currency in ('USD','CAD')),
  lines jsonb not null check (jsonb_array_length(lines) between 1 and 8),
  valid_from timestamptz not null,
  valid_until timestamptz not null,
  status_until timestamptz not null,
  check (valid_until > valid_from and valid_until <= valid_from + interval '10 minutes'
     and status_until >= valid_until and status_until <= valid_from + interval '48 hours')
);
-- One ticket identifies exactly one immutable approval, including the version
-- of both bindings. Revoke by inserting a separate revocation, never reassign.
create function gp_split_test.immutable() returns trigger language plpgsql
set search_path=pg_catalog,pg_temp as $$
begin raise exception 'Immutable TEST authority'; end $$;
revoke all on function gp_split_test.immutable() from public;
create trigger fixed_approval before update or delete on gp_split_test.authorizations
  for each row execute function gp_split_test.immutable();

-- The source must independently observe mode, account, processor rights, route
-- proofs and the permitted directions of reuse. No application default row.
create table gp_split_test.controls (
  merchant text primary key check (merchant='1370202'),
  observed_at timestamptz not null,
  test_mode boolean not null default false,
  step_zero boolean not null default false,
  query_access boolean not null default false,
  webhook_verified boolean not null default false,
  vault_create boolean not null default false,
  dispatch_enabled boolean not null default false,
  recovery_enabled boolean not null default false,
  processors jsonb not null,
  evidence_id uuid not null
);
create table gp_split_test.revocations (
  checkout uuid primary key references gp_split_test.authorizations
);

create trigger fixed_revocation before update or delete on gp_split_test.revocations
  for each row execute function gp_split_test.immutable();

-- Reading an expired or revoked permission cannot start or resume dispatch.
create function gp_split_test.permission(ticket text) returns jsonb
language sql volatile security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
  with moment as materialized (select clock_timestamp() as t)
  select jsonb_build_object(
    'checkout', a.checkout, 'privatePin', a.api_fingerprint, 'publicPin', a.widget_fingerprint,
    'lines', a.lines, 'currency', a.currency,
    'merchant', c.merchant, 'processors', c.processors,
    'current', coalesce(c.test_mode and c.step_zero and c.query_access and c.webhook_verified
      and c.vault_create and c.observed_at between t - interval '60 seconds' and t, false),
    'dispatch', coalesce(c.dispatch_enabled and t < a.valid_until, false),
    'recovery', coalesce(c.recovery_enabled, false))
  from moment cross join authorizations a left join controls c on c.merchant='1370202'
  where a.session_sha256=ticket and t>=a.valid_from and t<a.status_until
    and not exists(select from revocations r where r.checkout=a.checkout)
$$;

-- Record affirmative Vault consent against the immutable order before the
-- browser is ever given tokenization configuration. Only this entry point
-- should be granted to reserve, not the internal reserve primitive.
create table gp_split_test.consents (
  oid uuid primary key references gp_split_test.orders,
  checkout uuid unique not null references gp_split_test.authorizations,
  accepted_at timestamptz not null default clock_timestamp(),
  consent_version text not null check (consent_version='checkout-reuse-v1')
);
create function gp_split_test.prepare(ticket text, expected uuid, compact text) returns boolean
language plpgsql security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
declare
  permit jsonb := permission(ticket);
  payload jsonb := compact::jsonb;
begin
  if permit->>'checkout' is distinct from expected::text
    or (permit->'current') is distinct from 'true'::jsonb
    or (permit->'dispatch') is distinct from 'true'::jsonb
    or (select jsonb_agg(jsonb_build_object('code',v->>'code','amount_minor',v->>'amount_minor') order by n)
        from jsonb_array_elements(payload->'legs') with ordinality t(v,n)) is distinct from permit->'lines'
    or exists(select from jsonb_array_elements(payload->'legs') v
        where v->>'currency' is distinct from permit->>'currency')
  then raise exception 'No approved checkout'; end if;
  if exists(select from jsonb_array_elements(payload->'legs') v
    where permit->'processors'->(v->>'destination')->>'processor' is distinct from v->>'processor'
       or permit->'processors'->(v->>'destination')->>'mid' is distinct from v->>'mid')
  then raise exception 'Inventory mismatch'; end if;
  perform reserve(permit->>'checkout', compact);
  insert into consents(oid,checkout,consent_version)
    values((payload->>'order')::uuid,(permit->>'checkout')::uuid,'checkout-reuse-v1');
  return true;
end $$;
revoke all on gp_split_test.authorizations,gp_split_test.controls,
  gp_split_test.revocations,gp_split_test.consents from public;
revoke all on function gp_split_test.permission(text),gp_split_test.prepare(text,uuid,text) from public;
-- This operation belongs only to the internal observer. It never exposes a
-- session credential and is not exposed by the browser API.
create function gp_split_test.review_permission(k uuid) returns jsonb
language sql volatile security definer set search_path=pg_catalog,gp_split_test,pg_temp as $$
  select permission(a.session_sha256) from authorizations a
  join consents c on c.checkout=a.checkout where c.oid=k
$$;
revoke all on function gp_split_test.review_permission(uuid) from public;

alter table gp_split_test.authorizations enable row level security;
alter table gp_split_test.revocations enable row level security;
alter table gp_split_test.controls enable row level security;
alter table gp_split_test.consents enable row level security;
commit;
