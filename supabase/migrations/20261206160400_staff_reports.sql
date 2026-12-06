begin;

create function private.staff_reports_catalog()
returns table (report_id text, title text, show_count boolean)
language sql immutable set search_path = '' as $$
  values
    ('giving-fund', 'Giving by Fund', true),
    ('guests', 'New Guests', true),
    ('partners', 'New Partners', true),
    ('outreach', 'Outreach', true),
    ('kids', 'Kids Check-Ins', true),
    ('giving-mid', 'Processor / MID', false),
    ('giving-donor', 'Donor Giving', false),
    ('giving-recurring', 'Recurring Giving', false),
    ('followup', 'Follow-Up Status', false),
    ('serving', 'Dream Team Serving', false),
    ('attendance', 'Weekly Attendance', false),
    ('sermon-notes', 'Sermon Note Engagement', false),
    ('courses', 'Course Engagement', false)
$$;

-- Staff and campaign permissions are independent. Department grants cannot
-- authorize organization totals, and an outreach assignment cannot open People.
create function private.staff_reports_can_read(p_org uuid, p_report text)
returns boolean language sql stable set search_path = '' as $$
  select case
    when p_report in ('giving-fund', 'giving-mid', 'giving-donor', 'giving-recurring')
      then private.reports_giving_can_read(p_org, p_report)
    when p_report in ('outreach', 'outreach-export')
      then private.reports_outreach_available(p_org)
    when p_report in ('guests', 'partners', 'serving')
      then private.has_staff_permission(p_org, 'people.read')
    when p_report = 'followup'
      then private.has_staff_permission(p_org, 'people.read')
        and private.has_staff_permission(p_org, 'followup.read')
    when p_report = 'kids'
      then private.has_staff_permission(p_org, 'checkin.view')
        or private.has_staff_permission(p_org, 'checkin.manage')
    when p_report in ('attendance', 'sermon-notes')
      then private.has_staff_permission(p_org, 'events.view')
        or private.has_staff_permission(p_org, 'events.manage')
    when p_report = 'courses'
      then private.has_staff_permission(p_org, 'courses.manage')
        or private.has_staff_permission(p_org, 'discipleship.read')
    else false end
$$;

create function private.staff_reports_data(
  p_org uuid, p_report text, p_start date, p_end date, p_campaign uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  report jsonb;
  reports jsonb := '[]'::jsonb;
  item record;
begin
  if auth.uid() is null then
    raise exception 'Sign in to use Reports' using errcode = '42501';
  end if;

  if p_report = 'context' then
    return jsonb_build_object('organizations', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', org.id, 'name', org.name, 'slug', org.slug,
        'timezone', private.staff_reports_timezone(org.id)
      ) order by org.name, org.id), '[]'::jsonb)
      from public.organizations org
      where exists (
        select 1 from private.staff_reports_catalog() catalog
        where private.staff_reports_can_read(org.id, catalog.report_id)
      )
    ));
  end if;

  if p_org is null or not coalesce(case when p_report = 'home' then exists (
    select 1 from private.staff_reports_catalog() catalog
    where private.staff_reports_can_read(p_org, catalog.report_id)
  ) else private.staff_reports_can_read(p_org, p_report) end, false) then
    raise exception 'Reports access is unavailable for this organization' using errcode = '42501';
  end if;

  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_start > p_end then
    raise exception 'Choose a valid report date range' using errcode = '22023';
  end if;
  if p_campaign is not null and p_report not in ('outreach', 'outreach-export') then
    raise exception 'Campaign selection applies only to Outreach' using errcode = '22023';
  end if;

  if p_report = 'home' then
    for item in select * from private.staff_reports_catalog() catalog
      where private.staff_reports_can_read(p_org, catalog.report_id)
    loop
      if item.show_count or item.report_id in ('serving', 'attendance', 'sermon-notes') then
        report := private.staff_reports_data(p_org, item.report_id, p_start, p_end, null);
        if coalesce((report->>'omit')::boolean, false) then
          continue;
        end if;
        report := jsonb_strip_nulls(jsonb_build_object(
          'id', item.report_id, 'title', report->>'title', 'state', report->>'state',
          'detail', report->>'detail', 'count', report->'count',
          'currency', report->>'currency', 'minor_unit_scale', report->'minor_unit_scale'
        ));
      else
        report := jsonb_build_object('id', item.report_id, 'title', item.title, 'state', 'tracked');
      end if;
      reports := reports || jsonb_build_array(report);
    end loop;
    return jsonb_build_object('start', p_start, 'end', p_end, 'reports', reports);
  elsif p_report = 'outreach-export' then
    return private.reports_outreach_csv(p_org, p_campaign);
  elsif p_report = 'outreach' then
    report := private.reports_outreach(p_org, p_start, p_end, p_campaign);
  elsif p_report in ('giving-fund', 'giving-mid', 'giving-donor', 'giving-recurring') then
    report := private.reports_giving(p_org, p_report, p_start, p_end)
      || jsonb_build_object('canExport', private.reports_giving_can_export(p_org, p_report));
  else
    report := private.reports_people_church(p_org, p_report, p_start, p_end);
  end if;

  return jsonb_build_object('title', (select catalog.title from private.staff_reports_catalog() catalog
    where catalog.report_id = p_report)) || report || jsonb_build_object('id', p_report);
end;
$$;

create function public.staff_reports(
  p_org uuid default null, p_report text default 'context', p_start date default null,
  p_end date default null, p_campaign uuid default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.staff_reports_data(p_org, p_report, p_start, p_end, p_campaign)
$$;

revoke all on function private.staff_reports_catalog(), private.staff_reports_can_read(uuid, text),
  private.staff_reports_data(uuid, text, date, date, uuid), public.staff_reports(uuid, text, date, date, uuid)
from public, anon, authenticated, service_role;
grant execute on function private.staff_reports_data(uuid, text, date, date, uuid),
  public.staff_reports(uuid, text, date, date, uuid) to authenticated;

commit;
