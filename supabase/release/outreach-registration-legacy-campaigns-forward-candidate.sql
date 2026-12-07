-- Stage source-only decision records for campaign-scoped registration exports.
-- The St. Lucia public page identifies the outreach and location but does not
-- establish a municipality, venue, event time, host, or completion status.
begin;

do $$
declare
  sowgo_id uuid;
  huntsville_id uuid;
  st_lucia_id uuid;
begin
  lock table public.outreach_registrations in share row exclusive mode;

  select id into strict sowgo_id
  from public.organizations
  where slug = 'sowgo';

  select id into strict huntsville_id
  from public.outreach_campaigns
  where organization_id = sowgo_id and code = 'huntsville_al_2026'
    and public_slug = 'huntsville-2026';

  insert into public.outreach_campaigns (
    organization_id, code, name, public_slug, city, country, timezone, status, public_page
  ) values (
    sowgo_id, 'st_lucia_2026', 'St. Lucia Outreach', 'st-lucia-2026', 'St. Lucia',
    'LC', 'America/St_Lucia', 'draft', '/stlucia/'
  ) on conflict (organization_id, code) do nothing;

  select id into strict st_lucia_id
  from public.outreach_campaigns
  where organization_id = sowgo_id and code = 'st_lucia_2026'
    and public_slug = 'st-lucia-2026' and public_page = '/stlucia/'
    and city = 'St. Lucia' and country = 'LC' and timezone = 'America/St_Lucia';

  insert into public.outreach_campaign_registrants (
    campaign_id, organization_id, legacy_registration_id, registered_at
  )
  select target.campaign_id, sowgo_id, legacy.id, legacy.created_at
  from public.outreach_registrations legacy
  join (values ('huntsville_al_2026', huntsville_id), ('st_lucia_2026', st_lucia_id))
    as target(source, campaign_id) on target.source = legacy.source
  on conflict (legacy_registration_id) do nothing;

  if exists (
    select 1
    from public.outreach_registrations legacy
    join (values ('huntsville_al_2026', huntsville_id), ('st_lucia_2026', st_lucia_id))
      as target(source, campaign_id) on target.source = legacy.source
    where not exists (
      select 1 from public.outreach_campaign_registrants bridge
      where bridge.legacy_registration_id = legacy.id
        and bridge.campaign_id = target.campaign_id and bridge.organization_id = sowgo_id
        and bridge.registered_at = legacy.created_at
    )
  ) then
    raise exception 'Legacy Outreach registration bridge conflicts with its sourced campaign';
  end if;
end;
$$;

create or replace function private.outreach_link_huntsville_st_lucia_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_campaign_id uuid;
  target_organization_id uuid;
begin
  select c.id, c.organization_id into strict target_campaign_id, target_organization_id
  from public.outreach_campaigns c
  join public.organizations o on o.id = c.organization_id
  where o.slug = 'sowgo' and c.code = new.source
    and c.public_slug = case new.source
      when 'huntsville_al_2026' then 'huntsville-2026'
      when 'st_lucia_2026' then 'st-lucia-2026'
    end;

  insert into public.outreach_campaign_registrants (
    campaign_id, organization_id, legacy_registration_id, registered_at
  ) values (target_campaign_id, target_organization_id, new.id, new.created_at);
  return new;
end;
$$;

revoke all on function private.outreach_link_huntsville_st_lucia_decision()
  from public, anon, authenticated, service_role;

create or replace trigger outreach_link_huntsville_st_lucia_decision
after insert on public.outreach_registrations
for each row when (new.source in ('huntsville_al_2026', 'st_lucia_2026'))
execute function private.outreach_link_huntsville_st_lucia_decision();

commit;
