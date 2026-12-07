-- Run after acceptance-placeholders.sql and creation of the isolated, unprivileged Auth audit actor.
-- Connect only to rypmibgtfdynbxcrdtvc. The existing fund audit trigger records each creation.
do $seed$
declare
  fixture_org constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369100';
  fixture_gateway constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369101';
  fixture_form constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369102';
  online_destination constant uuid := '4e248565-53a4-4d16-a63a-bbbb88369121';
  actor uuid;
  fund record;
begin
  perform pg_advisory_xact_lock(hashtextextended('gp-giving-item2-acceptance-placeholders', 0));

  if not exists (select 1 from public.giving_gateway_accounts
    where id = fixture_gateway and organization_id = fixture_org and environment = 'sandbox'
      and configuration_status = 'held' and not enabled and not verified) then
    raise exception 'Expected the held dedicated acceptance gateway';
  end if;

  select id into strict actor from auth.users
  where email = 'gp-item2-audit@example.invalid' and email_confirmed_at is not null;

  if exists (select 1 from public.organization_staff_permissions where user_id = actor and revoked_at is null) then
    raise exception 'Expected an unprivileged synthetic audit actor';
  end if;

  perform set_config('request.jwt.claim.sub', actor::text, true);
  if auth.uid() is distinct from actor then
    raise exception 'Synthetic audit context unavailable';
  end if;

  for fund in select * from (values
    ('4e248565-53a4-4d16-a63a-bbbb88369131'::uuid, online_destination, 'Online', 'online', 1),
    ('4e248565-53a4-4d16-a63a-bbbb88369132'::uuid, '4e248565-53a4-4d16-a63a-bbbb88369122'::uuid, 'Youth', 'youth', 2),
    ('4e248565-53a4-4d16-a63a-bbbb88369133'::uuid, '4e248565-53a4-4d16-a63a-bbbb88369123'::uuid, 'Kids', 'kids', 3),
    ('4e248565-53a4-4d16-a63a-bbbb88369134'::uuid, '4e248565-53a4-4d16-a63a-bbbb88369124'::uuid,
      'SowGo Outreach', 'sowgo-outreach', 4),
    ('4e248565-53a4-4d16-a63a-bbbb88369135'::uuid, online_destination, 'SYNTHETIC Online allocation B', 'synthetic-online-b', 5),
    ('4e248565-53a4-4d16-a63a-bbbb88369136'::uuid, online_destination, 'SYNTHETIC Online allocation C', 'synthetic-online-c', 6)
  ) as funds (id, destination_id, label, code, display_order) loop
    insert into public.giving_funds (id, organization_id, destination_id, name, code, display_order)
    values (fund.id, fixture_org, fund.destination_id, fund.label, fund.code, fund.display_order)
    on conflict (id) do nothing;

    if not exists (select 1 from public.giving_funds where id = fund.id and organization_id = fixture_org
      and destination_id = fund.destination_id and code = fund.code and not is_public) then
      raise exception 'Existing synthetic fund does not match the held routing plan';
    end if;

    insert into private.nmi_giving_form_funds (organization_id, form_id, fund_id)
    values (fixture_org, fixture_form, fund.id) on conflict do nothing;
  end loop;

  update public.giving_organization_config set
    default_fund_id = '4e248565-53a4-4d16-a63a-bbbb88369131', default_destination_id = online_destination
  where organization_id = fixture_org and not giving_enabled;
end;
$seed$;
