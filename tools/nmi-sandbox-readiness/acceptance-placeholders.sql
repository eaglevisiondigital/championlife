-- Held fixture for the dedicated acceptance project rypmibgtfdynbxcrdtvc.
-- Apply through a project-scoped connection after verifying that exact project ID.
-- The effective live merchant account is never represented in this fixture.
do $seed$
declare
  fixture_org constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369100';
  fixture_gateway constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369101';
  fixture_form constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369102';
  online_destination constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369121';
  route record;
begin
  perform pg_advisory_xact_lock(hashtextextended('gp-giving-item2-acceptance-placeholders', 0));

  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20261019012735')
    or not exists (select 1 from information_schema.columns where table_schema = 'private'
      and table_name = 'gp_giving_legs' and column_name = 'charge_leg_id') then
    raise exception 'Expected dedicated NMI acceptance ancestry and GP grouped-sales schema';
  end if;

  if exists (select 1 from public.organizations where id = fixture_org and slug = 'gp-giving-item2-acceptance') then
    -- Never overwrite an owner-verified replacement on rerun.
    return;
  end if;

  if exists (select 1 from public.giving_gateway_accounts)
    or exists (select 1 from public.giving_processor_routes)
    or exists (select 1 from public.giving_funds)
    or exists (select 1 from public.organization_people)
    or exists (select 1 from auth.users where email is distinct from 'gp-item2-audit@example.invalid') then
    raise exception 'Expected the unprovisioned dedicated acceptance database';
  end if;

  insert into public.organizations (id, slug, name, kind)
  values (fixture_org, 'gp-giving-item2-acceptance', 'SYNTHETIC GP Giving item 2', 'church');

  insert into public.giving_organization_config (organization_id, timezone)
  values (fixture_org, 'America/Chicago');

  insert into public.giving_gateway_accounts
    (id, organization_id, provider, label, environment, configuration_status, nonsecret_account_reference)
  values (fixture_gateway, fixture_org, 'nmi', 'SYNTHETIC NMI sandbox (held)', 'sandbox', 'held',
    'PENDING_NMI_SANDBOX_ACCOUNT_REFERENCE');

  insert into private.payments_nmi_accounts (organization_id, gateway_id, merchant_reference)
  values (fixture_org, fixture_gateway, 'PENDING_NMI_SANDBOX_MERCHANT_REFERENCE');

  insert into private.nmi_giving_control (organization_id, fallback_path, receipt_identity)
  values (fixture_org, '/give.html', 'SYNTHETIC GP Giving acceptance receipt (held)');

  insert into private.nmi_giving_forms (id, organization_id, slug, label, min_minor)
  values (fixture_form, fixture_org, 'gp-giving-item2', 'SYNTHETIC GP Giving acceptance', 75);

  for route in select * from (values
    ('4e248565-53a4-4d16-a63a-bbbb88369111'::uuid, online_destination, 'Online', 'online', '8494014', 'ONLINE', 1),
    ('4e248565-53a4-4d16-a63a-bbbb88369112'::uuid, '4e248565-53a4-4d16-a63a-bbbb88369122'::uuid,
      'Youth', 'youth', '8494076', 'YOUTH', 2),
    ('4e248565-53a4-4d16-a63a-bbbb88369113'::uuid, '4e248565-53a4-4d16-a63a-bbbb88369123'::uuid,
      'Kids', 'kids', '8494077', 'KIDS', 3),
    ('4e248565-53a4-4d16-a63a-bbbb88369114'::uuid, '4e248565-53a4-4d16-a63a-bbbb88369124'::uuid,
      'SowGo Outreach', 'sowgo-outreach', '8494089', 'SOWGO_OUTREACH', 4)
  ) as routes (id, destination_id, label, code, expected_mid, placeholder_suffix, priority) loop
    insert into public.giving_processor_routes
      (id, organization_id, gateway_id, label, processor_reference, mid_reference, descriptor,
        priority, is_default, active, provider_route_key)
    values (route.id, fixture_org, fixture_gateway, route.label,
      'PENDING_NMI_PROCESSOR_ID_' || route.placeholder_suffix, route.expected_mid,
      'PENDING_NMI_STATEMENT_DESCRIPTOR_' || route.placeholder_suffix,
      route.priority, route.code = 'online', false, route.code);

    insert into private.payments_nmi_routes (organization_id, gateway_id, route_id, processor_id)
    values (fixture_org, fixture_gateway, route.id, 'PENDING_NMI_PROCESSOR_ID_' || route.placeholder_suffix);

    insert into private.nmi_giving_route_proofs
      (organization_id, gateway_id, route_id, mid_reference, settlement_reference,
        merchant_reference, public_tokenization_key)
    values (fixture_org, fixture_gateway, route.id, 'PENDING_NMI_SANDBOX_MID_' || route.placeholder_suffix,
      'PENDING_NMI_SETTLEMENT_REFERENCE_' || route.placeholder_suffix,
      'PENDING_NMI_SANDBOX_MERCHANT_REFERENCE', 'PENDING_NMI_PUBLIC_TOKENIZATION_KEY');

    insert into public.giving_destinations
      (id, organization_id, purpose, provider, checkout_label, merchant_label, gateway_id, processor_route_id, active)
    values (route.destination_id, fixture_org, route.code, 'nmi', route.label,
      'SYNTHETIC ' || route.label, fixture_gateway, route.id, false);
  end loop;
end;
$seed$;
