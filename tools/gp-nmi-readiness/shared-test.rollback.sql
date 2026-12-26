-- Run as a single batch, before owner entry. No external request, credential,
-- payment session or persistent state. A deliberate subtransaction rollback
-- discards the one-use, format-only marker and every window change.
do $verify$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  routes constant jsonb := $routes$
{
  "online": {
    "processor_id": "ccprocessora",
    "proof_reference": "DT-20261217-NMI-1376550-8548094"
  },
  "youth": {
    "processor_id": "ccprocessora",
    "proof_reference": "DT-20261217-NMI-1376550-8548094"
  },
  "kids": {
    "processor_id": "ccprocessora",
    "proof_reference": "DT-20261217-NMI-1376550-8548094"
  },
  "sowgo-outreach": {
    "processor_id": "ccprocessorb",
    "proof_reference": "DT-20261217-NMI-1376550-8548095"
  }
}
$routes$::jsonb;
  marker text := regexp_replace(replace(gen_random_uuid()::text,'-',''),'^(.{6})(.{6})(.{6})(.{6}).*$',E'\\1-\\2-\\3-\\4');
  staged text;
  opened text;
  closed text;
  counts jsonb;
  recovered int;
begin
  perform private.giving_lock(org);
  if not private.gp_test_bindings_ok('1376550',routes,false)
     or private.gp_test_bindings_ok('1376550',routes,true)
     or private.gp_test_bindings_ok('1376550',jsonb_set(routes,'{kids}',routes->'sowgo-outreach'),false)
    then raise exception 'Invalid held preflight'; end if;
  begin
    staged:=private.gp_stage_test_merchant('1376550',routes,marker);
    if staged is distinct from 'STAGED_HELD' or not private.gp_test_bindings_ok('1376550',routes,true)
      or private.gp_test_bindings_ok('1376550',routes,false)
      or (select count(*) from private.nmi_giving_route_proofs where gateway_id=gw
        and public_tokenization_key=marker and mid_reference is null and settlement_reference is null
        and not enabled and verified_at is null)<>2
      then raise exception 'Held key pass failed'; end if;
    opened:=private.gp_test_window('1376550',true);
    select jsonb_build_array(
      (select count(*) from public.giving_funds where organization_id=org and is_public),
      (select count(*) from public.giving_destinations where gateway_id=gw and active),
      (select count(*) from public.giving_processor_routes where gateway_id=gw and active and private.nmi_giving_route_ok(org,id))
    ) into counts;
    if opened is distinct from 'TEST_OPEN' or counts is distinct from '[6,4,2]'::jsonb then
      raise exception 'Wrong window scope'; end if;
    closed:=private.gp_test_window('1376550',false);
    select count(*) into recovered from public.giving_processor_routes where gateway_id=gw
      and private.nmi_giving_recovery_route_ok(org,id) and not private.nmi_giving_route_ok(org,id);
    if closed is distinct from 'HELD' or not private.gp_test_layout_ok(false,true) or recovered<>2 then
      raise exception 'Close or recovery failed'; end if;
    raise exception 'Discard marker and window changes' using errcode='ZGP02';
  exception when sqlstate 'ZGP02' then null;
  end;
  if not private.gp_test_bindings_ok('1376550',routes,false) or exists
    (select from private.nmi_giving_attempts where organization_id=org) or exists
    (select from public.giving_ledger where organization_id=org)
  then raise exception 'Failed rollback'; end if;
  perform set_config('gp.rollback_check',jsonb_build_object(
    'stage',staged,'rollback_window',opened,'funds_destinations_processors',counts,
    'closed',closed,'recovery_routes',recovered,'rolled_back',true)::text,true);
end
$verify$;
select current_setting('gp.rollback_check')::jsonb as result;
