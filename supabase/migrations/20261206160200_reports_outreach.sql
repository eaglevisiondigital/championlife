begin;

create function private.reports_outreach_orgwide(p_org uuid) returns boolean
language sql stable set search_path = '' as $$
  select private.outreach_verified(auth.uid()) and (
    private.outreach_admin(p_org, false) or (
      private.has_staff_permission(p_org, 'outreach.view')
      and private.has_staff_permission(p_org, 'registrations.view')
    )
  );
$$;

create function private.reports_outreach_campaigns(p_org uuid)
returns setof public.outreach_campaigns
language sql stable set search_path = '' as $$
  select campaign.*
  from public.outreach_campaigns campaign
  where campaign.organization_id = p_org
    and (
      private.reports_outreach_orgwide(p_org)
      or (
        private.outreach_registration_can(campaign.id, 'registration.view')
        and exists (
          select 1 from public.outreach_campaign_assignments assignment
          where assignment.campaign_id = campaign.id
            and assignment.user_id = auth.uid()
            and assignment.active
            and assignment.effective_at <= now()
            and (assignment.expires_at is null or assignment.expires_at > now())
            and assignment.capabilities @> array['view', 'registration.view']::text[]
        )
      )
    );
$$;

create function private.reports_outreach_available(p_org uuid) returns boolean
language sql stable set search_path = '' as $$
  select private.reports_outreach_orgwide(p_org)
    or exists (select 1 from private.reports_outreach_campaigns(p_org));
$$;

create function private.reports_outreach(p_org uuid, p_start date, p_end date, p_campaign uuid default null)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  campaign_name text;
  rollup jsonb;
begin
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_start > p_end then
    raise exception 'Choose a valid report period' using errcode = '22023';
  end if;

  if not private.reports_outreach_available(p_org) then
    raise exception 'Outreach report access denied' using errcode = '42501';
  end if;

  if p_campaign is not null then
    select campaign.name into campaign_name
    from private.reports_outreach_campaigns(p_org) campaign
    where campaign.id = p_campaign;
    if not found then
      raise exception 'Outreach report access denied' using errcode = '42501';
    end if;
  end if;

  with campaigns as materialized (
    select campaign.id, campaign.name, campaign.city, campaign.state_province, campaign.country,
      p_start::timestamp at time zone campaign.timezone as starts_at,
      (p_end + 1)::timestamp at time zone campaign.timezone as ends_before
    from private.reports_outreach_campaigns(p_org) campaign
    where p_campaign is null or campaign.id = p_campaign
  ), registrations as materialized (
    select registration.campaign_id, registration.id, registration.household_id,
      registration.submitted_at >= campaign.starts_at
        and registration.submitted_at < campaign.ends_before as submitted,
      checkins.count as checkins
    from campaigns campaign
    join public.outreach_event_registrations registration
      on registration.organization_id = p_org and registration.campaign_id = campaign.id
    cross join lateral (
      select count(*) from public.outreach_event_attendees attendee
      where attendee.campaign_id = registration.campaign_id
        and attendee.registration_id = registration.id
        and attendee.active and attendee.attending
        and attendee.checked_in_at >= campaign.starts_at
        and attendee.checked_in_at < campaign.ends_before
    ) checkins
    where registration.status in ('submitted', 'confirmed', 'checked_in')
  ), totals as (
    select campaign.city, campaign.state_province, campaign.country, campaign.id, campaign.name,
      count(*) filter (where registration.submitted) as registrations,
      coalesce(sum(registration.checkins), 0) as checkins,
      count(distinct (registration.household_id is not null, coalesce(registration.household_id, registration.id)))
        filter (where registration.checkins > 0) as households
    from campaigns campaign
    left join registrations registration on registration.campaign_id = campaign.id
    group by grouping sets (
      (campaign.city, campaign.state_province, campaign.country, campaign.id, campaign.name),
      (campaign.city, campaign.state_province, campaign.country)
    )
  )
  select jsonb_build_object(
    'count', coalesce(sum(totals.registrations) filter (where id is not null), 0),
    'rows', coalesce(jsonb_agg(jsonb_build_object(
      'campaign', name, 'campaignId', id, 'city', city, 'stateProvince', state_province, 'country', country,
      'registrations', registrations, 'checkIns', checkins, 'householdsReached', households
    ) order by city, state_province, country, name, id) filter (where id is not null), '[]'::jsonb),
    'cityRows', coalesce(jsonb_agg(jsonb_build_object(
      'city', city, 'stateProvince', state_province, 'country', country,
      'registrations', registrations, 'checkIns', checkins, 'householdsReached', households
    ) order by city, state_province, country) filter (where id is null), '[]'::jsonb)
  ) into rollup from totals;

  return rollup || jsonb_build_object(
    'title', coalesce(campaign_name, 'Outreach'),
    'state', 'tracked',
    'detail', 'Counts use each campaign''s time zone. Households reached counts households with at least one check-in. Each unlinked registration counts as one household.',
    'columns', jsonb_build_array(
      jsonb_build_object('key', 'campaign', 'label', 'Campaign'),
      jsonb_build_object('key', 'city', 'label', 'City'),
      jsonb_build_object('key', 'stateProvince', 'label', 'State or province'),
      jsonb_build_object('key', 'country', 'label', 'Country'),
      jsonb_build_object('key', 'registrations', 'label', 'Registrations'),
      jsonb_build_object('key', 'checkIns', 'label', 'Check-ins'),
      jsonb_build_object('key', 'householdsReached', 'label', 'Households reached')
    ),
    'campaignId', p_campaign,
    'canExport', p_campaign is not null and private.outreach_registration_can(p_campaign, 'registration.export')
  );
end;
$$;

create function private.reports_outreach_csv(p_org uuid, p_campaign uuid) returns jsonb
language plpgsql set search_path = '' as $$
begin
  if p_campaign is null
    or not exists (select 1 from private.reports_outreach_campaigns(p_org) campaign where campaign.id = p_campaign)
    or not private.outreach_registration_can(p_campaign, 'registration.export') then
    raise exception 'Outreach report export denied' using errcode = '42501';
  end if;

  -- Preserve the campaign roster columns, escaping and export audit entry.
  return private.outreach_registration_workspace('csv', p_campaign, '{}'::jsonb);
end;
$$;

revoke all on function private.reports_outreach_orgwide(uuid), private.reports_outreach_campaigns(uuid),
  private.reports_outreach_available(uuid), private.reports_outreach(uuid, date, date, uuid),
  private.reports_outreach_csv(uuid, uuid)
from public, anon, authenticated, service_role;

commit;
