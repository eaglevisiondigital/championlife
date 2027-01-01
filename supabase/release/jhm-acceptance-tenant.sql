-- Operator-reviewed provisioning only, outside the migration chain.
-- Run in one transaction. The caller must affirm the isolated acceptance target
-- and provide the verified synthetic setup actor. This script never signs anyone in.
do $jhm$
declare
  tenant_slug constant text := 'jim-hockaday-ministries';
  tenant_name constant text := 'Jim Hockaday Ministries';
  actor uuid := auth.uid();
  org uuid;
  area uuid;
  department uuid;
  partner_tag uuid;
  destination uuid;
  fund uuid;
begin
  if coalesce(current_setting('gp.jhm_acceptance_target', true), '') not in ('gp-acceptance','offline') then
    raise exception 'Confirm the isolated GP acceptance project before installing Jim Hockaday Ministries';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('tenant:' || tenant_slug, 0));
  if exists (select 1 from public.organizations where lower(btrim(name)) = lower(tenant_name) and slug <> tenant_slug) then
    raise exception 'Review the existing ministry record before continuing';
  end if;
  select id into org from public.organizations where slug = tenant_slug for update;
  if org is null then
    if not exists (
      select 1 from auth.users where id = actor and email_confirmed_at is not null
        and not coalesce(is_anonymous, false) and deleted_at is null and (banned_until is null or banned_until <= now())
        and lower(email) ~ '@example[.](invalid|test)$'
    ) then
      raise exception 'A verified synthetic acceptance administrator is required';
    end if;
    insert into public.organizations (slug, name, kind)
      values (tenant_slug, tenant_name, 'ministry') returning id into org;
    -- A neutral schema default, independent of the replaceable presentation.
    insert into private.tenant_configurations (organization_id, brand_color, giving_label)
      values (org, '#475569', 'Partner Giving');
    insert into private.partner_platform_settings (organization_id, watch, giving_path)
      values (org, null, null);
    select id into strict area from public.portal_areas where organization_id = org and area_key = 'partner_platform';

    -- Keep native validation and audit triggers in effect. The new organization
    -- and these temporary setup permissions are invisible until commit.
    insert into public.organization_staff_directory (organization_id, user_id, display_name, reason)
      values (org, actor, 'Acceptance setup', 'Create the initial Partner tag and portal rule');
    insert into public.organization_staff_permissions (organization_id, user_id, permission)
      select org, actor, unnest(array['people.read','tags.read','tags.manage','portal.manage','staff.manage']);
    insert into public.organization_departments (organization_id, name)
      values (org, 'Partner Access') returning id into department;
    insert into public.organization_tags (organization_id, department_id, name)
      values (org, department, 'Partner') returning id into partner_tag;
    perform public.set_portal_tag_rule(org, area, partner_tag, true, 0);
    delete from public.organization_staff_permissions where organization_id = org and user_id = actor;
    delete from public.organization_staff_directory where organization_id = org and user_id = actor;

    -- A private draft designation. No payment account, processing route, checkout,
    -- donor, gift, tax representation, receipt or existing ministry handoff.
    insert into public.giving_destinations
      (organization_id, purpose, provider, checkout_label, merchant_label, active)
      values (org, 'partner_giving', 'external_connector', 'Partner Giving', 'Unassigned', false)
      returning id into destination;
    insert into public.giving_funds
      (organization_id, destination_id, name, code, is_public, tax_eligible)
      values (org, destination, 'Partner Giving', 'partner-giving', false, false)
      returning id into fund;
    insert into public.giving_form_routes
      (organization_id, destination_id, fund_id, name, form_key, status)
      values (org, destination, fund, 'Partner Giving', 'partner-giving', 'draft');
    insert into public.giving_organization_config
      (organization_id, default_destination_id, default_fund_id, giving_enabled, donor_portal_enabled,
       text_enabled, recurring_enabled, pledges_enabled, manual_enabled)
      values (org, destination, fund, false, false, false, false, false, false);
    perform private.giving_audit_event(org, 'jhm.acceptance.draft', fund);
  end if;

  -- Replays verify the original shape. Never take over a matching slug, reactivate
  -- an access rule or replace a reviewed configuration.
  if not exists (
    select 1 from public.organizations o
    join private.tenant_configurations c on c.organization_id = o.id
    join private.partner_platform_settings s on s.organization_id = o.id
    join public.portal_areas a on a.organization_id = o.id and a.area_key = 'partner_platform'
    join public.portal_tag_rules r on r.organization_id = o.id and r.area_id = a.id and r.enabled
    join public.organization_tags t on t.organization_id = o.id and t.id = r.tag_id and t.active
    join public.organization_departments d on d.organization_id = o.id and d.id = t.department_id and d.active
    where o.id = org and o.name = tenant_name and o.kind = 'ministry'
      and s.giving_path is null and t.name = 'Partner' and d.name = 'Partner Access'
      and c.giving_label = 'Partner Giving'
      and not exists (select 1 from public.portal_tag_rules other
        where other.organization_id = o.id and other.area_id = a.id and other.enabled and other.id <> r.id)
  ) or not exists (
    select 1 from public.giving_organization_config c
    join public.giving_destinations d on d.organization_id = c.organization_id and d.id = c.default_destination_id
    join public.giving_funds f on f.organization_id = c.organization_id and f.id = c.default_fund_id and f.destination_id = d.id
    join public.giving_form_routes r on r.organization_id = c.organization_id and r.destination_id = d.id and r.fund_id = f.id
    join public.giving_audit a on a.organization_id = c.organization_id and a.subject_id = f.id
    where c.organization_id = org and a.action = 'jhm.acceptance.draft' and c.currency = 'USD'
      and not (c.giving_enabled or c.donor_portal_enabled or c.text_enabled or c.recurring_enabled or c.pledges_enabled or c.manual_enabled)
      and not d.active and d.gateway_id is null and d.processor_route_id is null and d.rollout_state = 'draft'
      and f.code = 'partner-giving' and not f.is_public and not f.tax_eligible and f.status = 'active'
      and r.form_key = 'partner-giving' and r.status = 'draft'
  ) then
    raise exception 'Tenant state differs from the reviewed acceptance setup';
  end if;
end;
$jhm$;

-- A tagged partner gets only published text and a non-payable draft summary.
-- Use the existing reviewed account and Partner Platform rule on every call.
create or replace function private.jhm_partner_home() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'organization_id', o.id,
    'resources', (select coalesce(jsonb_agg(jsonb_build_object(
      'title', x.title, 'summary', x.summary, 'body', x.body) order by x.updated_at desc, x.id), '[]')
      from public.portal_resources x where x.organization_id = o.id and x.area_id = area.id and x.status = 'published'),
    'giving', (select jsonb_build_object('label', f.name, 'currency', c.currency,
      'frequencies', jsonb_build_array('monthly', 'once'), 'payments_enabled', false)
      from public.giving_organization_config c
      join public.giving_destinations d on d.organization_id = o.id and d.id = c.default_destination_id
      join public.giving_funds f on f.organization_id = o.id and f.id = c.default_fund_id and f.destination_id = d.id
      join public.giving_form_routes r on r.organization_id = o.id and r.destination_id = d.id and r.fund_id = f.id
      where c.organization_id = o.id and not d.active and d.gateway_id is null and d.processor_route_id is null
        and not (c.giving_enabled or c.donor_portal_enabled or c.text_enabled or c.recurring_enabled or c.pledges_enabled or c.manual_enabled)
        and f.code = 'partner-giving' and not f.is_public and f.status = 'active'
        and r.form_key = 'partner-giving' and r.status = 'draft')
  )
  from private.partner_organizations() o
  join public.portal_areas area on area.organization_id = o.id and area.area_key = 'partner_platform'
  where o.slug = 'jim-hockaday-ministries' and o.kind = 'ministry';
$$;
create or replace function public.jhm_partner_home() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.jhm_partner_home();
$$;
revoke all on function private.jhm_partner_home(), public.jhm_partner_home() from public, anon, authenticated, service_role;
grant execute on function private.jhm_partner_home(), public.jhm_partner_home() to authenticated;

-- Use the shared People reader and editor. A new record requires a check against
-- this tenant's existing contacts under the same lock as member intake.
create or replace function private.jhm_save_contact(
  p_organization_id uuid, p_contact jsonb, p_person_id uuid, p_updated_at timestamptz
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
  contact jsonb;
  saved uuid;
begin
  select id into org from public.organizations
    where slug = 'jim-hockaday-ministries' and kind = 'ministry' and id = p_organization_id;
  if org is null then raise exception 'Contact unavailable' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(org::text, 0));
  if not (private.has_staff_permission(org, 'people.read') and
      private.has_staff_permission(org, case when p_person_id is null then 'people.create' else 'people.update' end)) then
    raise exception 'Contact unavailable' using errcode='42501';
  end if;
  contact := private.member_intake_contact(p_contact, false);
  if contact->>'email' is null and contact->>'phone' is null then
    raise exception 'An email or phone is required' using errcode='22023';
  end if;
  if private.member_intake_match(org, contact, p_person_id, null, null) is not null then
    raise exception 'Review the existing contact before saving' using errcode='23505';
  end if;
  if p_person_id is null then
    saved := private.member_intake_person(org, null, contact, true);
  else
    perform public.people_workspace(org, 'update', contact || jsonb_build_object(
      'person_id', p_person_id, 'updated_at', p_updated_at));
    saved := p_person_id;
  end if;
  return saved;
end;
$$;
create or replace function public.jhm_save_contact(
  p_organization_id uuid, p_contact jsonb, p_person_id uuid default null, p_updated_at timestamptz default null
) returns uuid language sql security invoker set search_path = '' as $$
  select private.jhm_save_contact(p_organization_id, p_contact, p_person_id, p_updated_at);
$$;
revoke all on function private.jhm_save_contact(uuid,jsonb,uuid,timestamptz),
  public.jhm_save_contact(uuid,jsonb,uuid,timestamptz) from public, anon, authenticated, service_role;
grant execute on function private.jhm_save_contact(uuid,jsonb,uuid,timestamptz),
  public.jhm_save_contact(uuid,jsonb,uuid,timestamptz) to authenticated;
