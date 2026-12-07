-- Keep the original decisions and their account links intact. The campaign
-- registrant relation connects each decision to the Bessemer workspace.
begin;

do $$
declare
  sowgo_id uuid;
  bessemer_id uuid;
begin
  lock table public.outreach_registrations in share row exclusive mode;
  select id into strict sowgo_id from public.organizations where slug = 'sowgo';

  insert into public.outreach_campaigns (
    organization_id, code, name, public_slug, city, state_province, country,
    timezone, status, public_page, settings
  ) values (
    sowgo_id, 'bessemer_al_2026', 'Bessemer Outreach', 'bessemer-2026', 'Bessemer',
    'AL', 'US', 'America/Chicago', 'completed', '/bessemer/',
    '{"decision_registration":{"enabled":true,"event_date":"2026-10-10"}}'::jsonb
  ) on conflict (organization_id, code) do nothing;

  select id into strict bessemer_id
  from public.outreach_campaigns
  where organization_id = sowgo_id and code = 'bessemer_al_2026'
    and public_slug = 'bessemer-2026' and public_page = '/bessemer/'
    and city = 'Bessemer' and state_province = 'AL' and country = 'US'
    and timezone = 'America/Chicago';

  insert into public.outreach_campaign_registrants (
    campaign_id, organization_id, legacy_registration_id, registered_at
  )
  select bessemer_id, sowgo_id, legacy.id, legacy.created_at
  from public.outreach_registrations legacy
  where legacy.source = 'bessemer_al_2026'
  on conflict (legacy_registration_id) do nothing;

  if exists (
    select 1 from public.outreach_registrations legacy
    where legacy.source = 'bessemer_al_2026' and not exists (
      select 1 from public.outreach_campaign_registrants bridge
      where bridge.legacy_registration_id = legacy.id and bridge.campaign_id = bessemer_id
    )
  ) then
    raise exception 'A Bessemer registration is linked to a different campaign';
  end if;
end;
$$;

create or replace function private.outreach_link_bessemer_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  campaign public.outreach_campaigns;
begin
  select c.* into strict campaign
  from public.outreach_campaigns c
  join public.organizations o on o.id = c.organization_id
  where o.slug = 'sowgo' and c.code = new.source and c.public_slug = 'bessemer-2026';

  insert into public.outreach_campaign_registrants (
    campaign_id, organization_id, legacy_registration_id, registered_at
  ) values (campaign.id, campaign.organization_id, new.id, new.created_at);
  return new;
end;
$$;

revoke all on function private.outreach_link_bessemer_decision() from public, anon, authenticated;

create or replace trigger outreach_link_bessemer_decision
after insert on public.outreach_registrations
for each row when (new.source = 'bessemer_al_2026')
execute function private.outreach_link_bessemer_decision();

-- Match the existing public registration configuration API. Only the public
-- decision page's own campaign, source code and event label are projected.
create or replace function public.outreach_decision_registration_config(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', c.public_slug, 'source', c.code, 'city', c.city,
    'event_date', c.settings #>> '{decision_registration,event_date}'
  )
  from public.outreach_campaigns c
  join public.organizations o on o.id = c.organization_id
  where o.slug = 'sowgo' and c.code = 'bessemer_al_2026'
    and c.public_slug = p_slug and c.public_page = '/bessemer/'
    and c.status not in ('draft', 'cancelled', 'closed')
    and c.settings @> '{"decision_registration":{"enabled":true}}'::jsonb
$$;

revoke all on function public.outreach_decision_registration_config(text) from public, anon, authenticated;
grant execute on function public.outreach_decision_registration_config(text) to anon, authenticated;

create or replace function private.outreach_decision_registration_roster(
  p_campaign uuid, p_search text, p_offset integer
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := lower(left(btrim(coalesce(p_search, '')), 100));
  start_at integer := greatest(coalesce(p_offset, 0), 0);
  page_size constant integer := 50;
begin
  if auth.uid() is null or private.outreach_registration_can(p_campaign, 'registration.view') is distinct from true then
    raise exception 'Registration access denied' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.outreach_campaigns c join public.organizations o on o.id = c.organization_id
    where c.id = p_campaign and o.slug = 'sowgo' and c.code = 'bessemer_al_2026'
  ) then
    return null;
  end if;

  return (
    with matches as (
      select legacy.id, legacy.first_name, legacy.last_name, legacy.email, legacy.phone,
        legacy.decision, legacy.prayer_request, legacy.consent, bridge.registered_at
      from public.outreach_campaign_registrants bridge
      join public.outreach_registrations legacy on legacy.id = bridge.legacy_registration_id
      where bridge.campaign_id = p_campaign and legacy.source = 'bessemer_al_2026'
        and (search_text = '' or strpos(lower(concat_ws(' ', legacy.first_name, legacy.last_name, legacy.email, legacy.phone)), search_text) > 0)
    ), page as (
      select * from matches order by registered_at desc, id desc limit page_size offset start_at
    )
    select jsonb_build_object(
      'registrations', coalesce((select jsonb_agg(to_jsonb(page) - 'id' order by registered_at desc, id desc) from page), '[]'::jsonb),
      'count', (select count(*) from matches), 'offset', start_at, 'page_size', page_size
    )
  );
end;
$$;

create or replace function public.outreach_decision_registration_roster(
  p_campaign uuid, p_search text, p_offset integer
) returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.outreach_decision_registration_roster(p_campaign, p_search, p_offset)
$$;

revoke all on function private.outreach_decision_registration_roster(uuid, text, integer),
  public.outreach_decision_registration_roster(uuid, text, integer) from public, anon, authenticated;
grant execute on function private.outreach_decision_registration_roster(uuid, text, integer),
  public.outreach_decision_registration_roster(uuid, text, integer) to authenticated;

commit;
