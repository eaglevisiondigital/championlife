-- Campaign registration exports. This candidate provisions no campaign,
-- participant, staff permission, or notification.
begin;

create function private.outreach_registration_export_address(p_address text, p_details jsonb)
returns text
language sql immutable set search_path = ''
as $$
  select coalesce(
    nullif(concat_ws(', ',
      nullif(concat_ws(' ', nullif(btrim(p_details->>'street'), ''), nullif(btrim(p_details->>'line2'), '')), ''),
      nullif(btrim(p_details->>'city'), ''),
      nullif(concat_ws(' ', nullif(btrim(p_details->>'state'), ''), nullif(btrim(p_details->>'postal'), '')), '')
    ), ''),
    nullif(btrim(p_address), '')
  )
$$;

revoke all on function private.outreach_registration_export_address(text, jsonb)
  from public, anon, authenticated, service_role;

create function private.outreach_registration_exports(p_campaign uuid, p_kind text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  campaign public.outreach_campaigns;
  result jsonb;
  row_count integer;
begin
  if p_kind is null or p_kind not in ('households', 'individuals') then
    raise exception 'Invalid registration export kind' using errcode = '22023';
  end if;
  if private.outreach_registration_can(p_campaign, 'registration.export') is distinct from true
    or not exists (
      select 1 from auth.users u where u.id = actor
        and u.deleted_at is null and (u.banned_until is null or u.banned_until <= clock_timestamp())
    ) then
    raise exception 'Registration export access denied' using errcode = '42501';
  end if;
  select * into strict campaign from public.outreach_campaigns where id = p_campaign;

  if p_kind = 'households' then
    -- All blocks, names, counts, and status evidence come from one snapshot.
    with families as materialized (
      select r.id, r.first_name, r.last_name, r.email, r.phone, r.address, r.address_details, r.status, r.submitted_at
      from public.outreach_event_registrations r
      where r.campaign_id = p_campaign and r.organization_id = campaign.organization_id
        and r.source = 'public' and r.status <> 'cancelled'
    ), roster as materialized (
      select a.registration_id, a.id, concat_ws(' ', a.first_name, a.last_name) as name, a.age,
        a.checked_in_at, private.outreach_registration_coverage(p_campaign, a.id) as covered
      from public.outreach_event_attendees a join families f on f.id = a.registration_id
      where a.campaign_id = p_campaign and a.active and a.attending
    ), household_rows as (
      select f.id, f.submitted_at, jsonb_build_object(
        'family_id', f.id,
        'registration_status', f.status,
        'primary_name', concat_ws(' ', f.first_name, f.last_name),
        'adults', coalesce(jsonb_agg(r.name order by r.name, r.id) filter (where r.age >= 18), '[]'),
        'teens', coalesce(jsonb_agg(r.name order by r.name, r.id) filter (where r.age between 13 and 17), '[]'),
        'kids', coalesce(jsonb_agg(r.name order by r.name, r.id) filter (where r.age < 13), '[]'),
        'email', nullif(btrim(f.email), ''),
        'phone', nullif(btrim(f.phone), ''),
        'address', private.outreach_registration_export_address(f.address, f.address_details),
        'waiver_signed', coalesce(bool_and(r.covered), exists (
          select 1 from public.outreach_waiver_signatures signature
          where signature.campaign_id = p_campaign and signature.registration_id = f.id
            and signature.acknowledged and signature.authority_acknowledged
            and not exists (
              select 1 from public.outreach_waiver_corrections correction where correction.signature_id = signature.id
            )
        )),
        'attendance', case when bool_or(r.checked_in_at is not null) then true when f.status = 'no_show' then false end
      ) as block
      from families f left join roster r on r.registration_id = f.id
      group by f.id, f.submitted_at, f.status, f.first_name, f.last_name, f.email, f.phone, f.address, f.address_details
    ), counts_by_age as (
      select age, count(*) as count from roster group by age
    ), totals as (
      select jsonb_build_object(
        'families', (select count(*) from families),
        'adults', coalesce(sum(count) filter (where age >= 18), 0),
        'teens', coalesce(sum(count) filter (where age between 13 and 17), 0),
        'kids', coalesce(sum(count) filter (where age < 13), 0),
        'teens_by_age', coalesce(jsonb_object_agg(age, count) filter (where age between 13 and 17), '{}'),
        'kids_by_age', coalesce(jsonb_object_agg(age, count) filter (where age < 13), '{}')
      ) as summary
      from counts_by_age
    )
    select jsonb_build_object(
      'campaign_id', campaign.id, 'campaign_name', campaign.name, 'campaign_slug', campaign.public_slug,
      'totals', (select summary from totals),
      'households', coalesce(jsonb_agg(block order by submitted_at, id), '[]')
    )
    into result from household_rows;
    row_count := jsonb_array_length(result->'households');
  else
    with modern_registrations as materialized (
      select r.id, r.campaign_id, r.organization_id, r.first_name, r.last_name, r.email, r.phone, r.address,
        r.address_details, r.submitted_at
      from public.outreach_event_registrations r
      where r.campaign_id = p_campaign and r.organization_id = campaign.organization_id
        and r.status <> 'cancelled'
    ), modern_attendees as materialized (
      select a.id, a.registration_id, a.first_name, a.last_name, a.age, b.person_id, b.id as registrant_id,
        legacy.user_id as account_id,
        contact.matches and count(*) filter (where contact.matches) over (partition by a.registration_id) = 1 as primary_contact
      from modern_registrations r
      join public.outreach_event_attendees a on a.campaign_id = r.campaign_id and a.registration_id = r.id
      left join public.outreach_campaign_registrants b on b.campaign_id = r.campaign_id
        and b.organization_id = r.organization_id and b.id = a.registrant_id
      left join public.outreach_registrations legacy on legacy.id = b.legacy_registration_id
      cross join lateral (
        select a.relationship = 'self' and lower(btrim(a.first_name)) = lower(btrim(r.first_name))
          and lower(btrim(a.last_name)) = lower(btrim(r.last_name)) as matches
      ) contact
      where a.active
    ), legacy_records as (
      select l.id, l.first_name, l.last_name, l.email, l.phone, l.user_id, b.person_id, b.id as registrant_id, l.created_at
      from public.outreach_campaign_registrants b
      join public.outreach_registrations l on l.id = b.legacy_registration_id
      where b.campaign_id = p_campaign and b.organization_id = campaign.organization_id
      union all
      -- Historical inputs prior to their bridge are scoped to the exact
      -- documented source and canonical owning organization.
      select l.id, l.first_name, l.last_name, l.email, l.phone, l.user_id, null::uuid, null::uuid, l.created_at
      from public.outreach_registrations l
      join public.organizations o on o.id = campaign.organization_id and o.slug = 'sowgo'
      where l.source = campaign.code and campaign.code in ('bessemer_al_2026', 'huntsville_al_2026', 'st_lucia_2026')
        and not exists (select 1 from public.outreach_campaign_registrants b where b.legacy_registration_id = l.id)
    ), source_people as (
      select a.id, a.first_name, a.last_name, a.age, a.person_id, a.registrant_id, a.account_id,
        'attendee' as source, 0 as priority, r.submitted_at as recorded_at,
        case when a.primary_contact then nullif(btrim(r.email), '') end as email,
        case when a.primary_contact then nullif(btrim(r.phone), '') end as phone,
        case when a.primary_contact
          then private.outreach_registration_export_address(r.address, r.address_details) end as address
      from modern_registrations r join modern_attendees a on a.registration_id = r.id
      union all
      select r.id, r.first_name, r.last_name, null::integer, null::uuid, null::uuid, null::uuid,
        'primary', 2, r.submitted_at,
        nullif(btrim(r.email), ''), nullif(btrim(r.phone), ''),
        private.outreach_registration_export_address(r.address, r.address_details)
      from modern_registrations r
      where not exists (
        select 1 from modern_attendees a where a.registration_id = r.id and a.primary_contact
      )
      union all
      select l.id, l.first_name, l.last_name, null::integer, l.person_id, l.registrant_id, l.user_id,
        'legacy', 1, l.created_at,
        nullif(btrim(l.email), ''), nullif(btrim(l.phone), ''), null::text
      from legacy_records l
    ), resolved_people as (
      select s.*, coalesce('person:' || person.id, 'registrant:' || s.registrant_id, s.source || ':' || s.id) as identity,
        case when permitted.contact then nullif(btrim(person.email), '') end as canonical_email,
        case when permitted.contact then nullif(btrim(person.phone), '') end as canonical_phone,
        progress.summary as course_progress
      from source_people s
      left join public.portal_account_links legacy_link on s.person_id is null and s.account_id = legacy_link.user_id
        and legacy_link.organization_id = campaign.organization_id and legacy_link.active
        and private.outreach_verified(legacy_link.user_id)
      left join public.organization_people person on person.id = coalesce(s.person_id, legacy_link.person_id)
        and person.organization_id = campaign.organization_id
      left join public.portal_account_links account on account.person_id = person.id
        and account.organization_id = campaign.organization_id and account.active
        and (s.account_id is null or s.account_id = account.user_id)
      cross join lateral (
        select private.person_permission(campaign.organization_id, person.id, 'people.read') as person_read
      ) access
      cross join lateral (
        select access.person_read and private.person_permission(campaign.organization_id, person.id, 'people.export') as contact,
          access.person_read and private.person_permission(campaign.organization_id, person.id, 'discipleship.read') as progress
      ) permitted
      left join lateral (
        select string_agg(course.title || ' — ' ||
          case when enrollment.completed_at is not null then 'Completed'
            when course.total_lessons > 0 then format('%s of %s lessons completed', steps.completed, course.total_lessons)
            else 'Enrolled'
          end, chr(10) order by course.title, course.id) as summary
        from public.course_enrollments enrollment
        join public.courses course on course.id = enrollment.course_id
        cross join lateral (
          select count(*) as completed from public.lesson_progress lesson
          where lesson.user_id = account.user_id and lesson.course_id = course.id
            and lesson.lesson_number <= course.total_lessons and lesson.status = 'completed'
        ) steps
        where permitted.progress and private.outreach_verified(account.user_id) and enrollment.user_id = account.user_id
          and to_jsonb(course)->>'organization_id' = campaign.organization_id::text
      ) progress on true
    ), person_rows as (
      select identity,
        (array_agg(first_name order by priority, recorded_at desc, id))[1] as first_name,
        (array_agg(last_name order by priority, recorded_at desc, id))[1] as last_name,
        (array_agg(age order by priority, recorded_at desc, id) filter (where age is not null))[1] as age,
        coalesce((array_agg(email order by priority, recorded_at desc, id) filter (where email is not null))[1],
          max(canonical_email)) as email,
        coalesce((array_agg(phone order by priority, recorded_at desc, id) filter (where phone is not null))[1],
          max(canonical_phone)) as phone,
        (array_agg(address order by priority, recorded_at desc, id) filter (where address is not null))[1] as address,
        max(course_progress) as course_progress
      from resolved_people
      group by identity
    )
    -- The current schema has operational notes and prayer requests, but no
    -- campaign-scoped Person follow-up notes. No other record fills that field.
    select jsonb_build_object(
      'campaign_id', campaign.id, 'campaign_name', campaign.name, 'campaign_slug', campaign.public_slug,
      'individuals', coalesce(jsonb_agg(jsonb_build_object(
        'name', concat_ws(' ', first_name, last_name),
        'age', age, 'email', email, 'phone', phone, 'address', address,
        'course_progress', course_progress, 'follow_up_notes', null::text
      ) order by last_name, first_name, identity), '[]')
    )
    into result from person_rows;
    row_count := jsonb_array_length(result->'individuals');
  end if;

  if private.outreach_registration_can(p_campaign, 'registration.export') is distinct from true
    or not exists (
      select 1 from auth.users u where u.id = actor
        and u.deleted_at is null and (u.banned_until is null or u.banned_until <= clock_timestamp())
    ) then
    raise exception 'Registration export access denied' using errcode = '42501';
  end if;
  perform private.outreach_audit(p_campaign, campaign.organization_id, 'registration.exported', p_campaign,
    jsonb_build_object('format', p_kind, 'rows', row_count));
  return result;
end
$$;

create function public.outreach_registration_exports(p_campaign uuid, p_kind text)
returns jsonb
language sql security invoker set search_path = ''
as $$
  select private.outreach_registration_exports(p_campaign, p_kind)
$$;

revoke all on function private.outreach_registration_exports(uuid, text), public.outreach_registration_exports(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.outreach_registration_exports(uuid, text), public.outreach_registration_exports(uuid, text)
  to authenticated;

commit;
