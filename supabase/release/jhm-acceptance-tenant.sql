-- Operator-reviewed provisioning only, outside the migration chain.
-- Use a single transaction on the independently verified GP acceptance project.
-- A fresh, nonlogin setup actor is retained only for native audit references.
-- No existing account, invite, password, credential, sign-in or delivery is used.
do $jhm$
declare
  tenant_slug constant text := 'jim-hockaday-ministries';
  tenant_name constant text := 'Jim Hockaday Ministries';
  actor uuid;
  prior_claim text := coalesce(current_setting('request.jwt.claim.sub',true),'');
  org uuid;
  area uuid;
  department uuid;
  partner_tag uuid;
  destination uuid;
  fund uuid;
begin
  if current_setting('gp.jhm_acceptance_target',true) is distinct from 'rypmibgtfdynbxcrdtvc'
    or auth.uid() is not null then
    raise exception 'Confirm the isolated GP acceptance project before installing Jim Hockaday Ministries';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('tenant:' || tenant_slug, 0));
  create table if not exists private.jhm_acceptance_settings (
    singleton boolean primary key default true check (singleton),
    organization_id uuid not null unique references public.organizations(id),
    partner_area_id uuid not null,
    partner_tag_id uuid not null,
    fund_id uuid not null,
    setup_actor_id uuid not null references auth.users(id),
    foreign key (organization_id,partner_area_id) references public.portal_areas(organization_id,id),
    foreign key (organization_id,partner_tag_id) references public.organization_tags(organization_id,id),
    foreign key (organization_id,fund_id) references public.giving_funds(organization_id,id)
  );
  alter table private.jhm_acceptance_settings enable row level security;
  revoke all on private.jhm_acceptance_settings from public, anon, authenticated, service_role;
  if exists (select 1 from public.organizations where lower(btrim(name)) = lower(tenant_name) and slug <> tenant_slug) then
    raise exception 'Review the existing ministry record before continuing';
  end if;
  select id into org from public.organizations where slug = tenant_slug for update;
  if org is null then
    if current_setting('gp.jhm_setup_fixture',true) is distinct from 'approved' then
      raise exception 'The dedicated nonlogin setup fixture requires review';
    end if;
    actor := gen_random_uuid();
    insert into auth.users (id, email, email_confirmed_at, is_anonymous, banned_until)
      values (actor, 'jhm-setup-' || actor::text || '@example.invalid', now(), false, timestamptz '9999-12-31 00:00:00+00');
    -- Scope audit attribution to the synthetic row just inserted in this transaction.
    perform set_config('request.jwt.claim.sub',actor::text,true);
    if auth.uid() is distinct from actor then raise exception 'Setup actor unavailable'; end if;
    insert into public.organizations (slug, name, kind)
      values (tenant_slug, tenant_name, 'ministry') returning id into org;
    -- The acceptance schema lacks the global new-tenant portal trigger.
    insert into public.portal_areas (organization_id,area_key,title,organization_label)
      values (org,'partner_platform','Partner Only',tenant_name)
      on conflict (organization_id,area_key) do nothing;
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
    insert into public.giving_audit (organization_id, actor_user_id, action, subject_id)
      values (org, actor, 'jhm.acceptance.draft', fund);
    insert into private.jhm_acceptance_settings
      (organization_id,partner_area_id,partner_tag_id,fund_id,setup_actor_id)
      values (org,area,partner_tag,fund,actor);
    perform set_config('request.jwt.claim.sub',prior_claim,true);
    if auth.uid() is not null then raise exception 'Setup actor still selected'; end if;
  end if;

  -- Replays verify the original shape. Never take over a matching slug, reactivate
  -- an access rule or replace a reviewed configuration.
  if not exists (
    select 1 from public.organizations o
    join private.jhm_acceptance_settings s on s.organization_id = o.id
    join auth.users u on u.id = s.setup_actor_id and u.banned_until >= timestamptz '9999-12-31 00:00:00+00'
    join public.portal_areas a on a.organization_id = o.id and a.area_key = 'partner_platform'
    join public.portal_tag_rules r on r.organization_id = o.id and r.area_id = a.id and r.enabled
    join public.organization_tags t on t.organization_id = o.id and t.id = r.tag_id and t.active
    join public.organization_departments d on d.organization_id = o.id and d.id = t.department_id and d.active
    where o.id = org and o.name = tenant_name and o.kind = 'ministry'
      and a.id = s.partner_area_id and t.id = s.partner_tag_id and not t.workflow_enabled
      and t.name = 'Partner' and d.name = 'Partner Access'
      and not exists(select 1 from public.organization_staff_directory where user_id = s.setup_actor_id)
      and not exists(select 1 from public.organization_staff_permissions where user_id = s.setup_actor_id)
      and not exists (select 1 from public.portal_tag_rules other
        where other.organization_id = o.id and other.area_id = a.id and other.enabled and other.id <> r.id)
  ) or not exists (
    select 1 from public.giving_organization_config c
    join public.giving_destinations d on d.organization_id = c.organization_id and d.id = c.default_destination_id
    join public.giving_funds f on f.organization_id = c.organization_id and f.id = c.default_fund_id and f.destination_id = d.id
    join public.giving_form_routes r on r.organization_id = c.organization_id and r.destination_id = d.id and r.fund_id = f.id
    join private.jhm_acceptance_settings s on s.organization_id = c.organization_id and s.fund_id = f.id
    join public.giving_audit a on a.organization_id = c.organization_id and a.subject_id = f.id and a.actor_user_id = s.setup_actor_id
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
    'organization_id', o.id, 'slug', o.slug,
    'resources', (select coalesce(jsonb_agg(jsonb_build_object(
      'title', x.title, 'summary', x.summary, 'body', x.body) order by x.updated_at desc, x.id), '[]')
      from public.portal_resources x where x.organization_id = o.id and x.area_id = area.id and x.status = 'published'),
    'giving', (select jsonb_build_object('label', f.name, 'currency', c.currency,
      'frequencies', jsonb_build_array('monthly', 'once'), 'payments_enabled', false)
      from public.giving_organization_config c
      join public.giving_destinations d on d.organization_id = o.id and d.id = c.default_destination_id
      join public.giving_funds f on f.organization_id = o.id and f.id = c.default_fund_id and f.destination_id = d.id
      join public.giving_form_routes r on r.organization_id = o.id and r.destination_id = d.id and r.fund_id = f.id
      where c.organization_id = o.id and f.id = cfg.fund_id and not d.active and d.gateway_id is null and d.processor_route_id is null
        and not (c.giving_enabled or c.donor_portal_enabled or c.text_enabled or c.recurring_enabled or c.pledges_enabled or c.manual_enabled)
        and f.code = 'partner-giving' and not f.is_public and f.status = 'active'
        and r.form_key = 'partner-giving' and r.status = 'draft')
  )
  from private.jhm_acceptance_settings cfg
  join public.organizations o on o.id = cfg.organization_id
  join public.portal_areas area on area.organization_id = o.id and area.id = cfg.partner_area_id
  join public.portal_tag_rules r on r.organization_id = o.id and r.area_id = area.id
    and r.tag_id = cfg.partner_tag_id and r.enabled
  join public.organization_tags tag on tag.organization_id = o.id and tag.id = r.tag_id and tag.active
  join public.organization_departments d on d.organization_id = o.id and d.id = tag.department_id and d.active
  join public.portal_account_links l on l.organization_id = o.id and l.user_id = auth.uid() and l.active
  join public.organization_person_tags pt on pt.organization_id = o.id and pt.person_id = l.person_id
    and pt.tag_id = cfg.partner_tag_id and pt.active
  where o.slug = 'jim-hockaday-ministries' and o.kind = 'ministry'
    and area.area_key = 'partner_platform' and private.portal_has_access(o.id,area.id);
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
  select o.id into org from public.organizations o
    join private.jhm_acceptance_settings s on s.organization_id = o.id
    where o.slug = 'jim-hockaday-ministries' and o.kind = 'ministry' and o.id = p_organization_id;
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

-- Return only the new tenant and deployment state for the operator record.
select o.id as organization_id, o.slug, o.name, o.kind, 'Partner Only' as access,
  false as payments_enabled
from private.jhm_acceptance_settings s join public.organizations o on o.id=s.organization_id;
