begin;

create function private.staff_reports_timezone(p_org uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select zone.name from public.giving_organization_config as config
      join pg_catalog.pg_timezone_names as zone on zone.name = config.timezone
      where config.organization_id = p_org),
    (select zone.name from private.partner_platform_settings as settings
      join pg_catalog.pg_timezone_names as zone on zone.name = settings.watch->>'timezone'
      where settings.organization_id = p_org),
    'UTC'
  )
$$;

-- Internal report projections. Callers must check tenant and report access.
create function private.reports_people_church(
  p_org uuid, p_report text, p_start date, p_end date
) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  zone text := private.staff_reports_timezone(p_org);
  range_start timestamptz := p_start::timestamp at time zone zone;
  range_end timestamptz := (p_end + 1)::timestamp at time zone zone;
  report_title text;
  report_state text := 'tracked';
  detail text;
  headline bigint;
  report_columns jsonb := '[]';
  report_rows jsonb := '[]';
begin
  case p_report
    when 'guests' then
      report_title := 'New guests';
      detail := 'First-time Connection Card guests by week, with interest tags recorded on the first card.';
      report_columns := '[{"key":"week","label":"Week of"},{"key":"guests","label":"New guests"},{"key":"interests","label":"Interest tags"}]';
      with guests as (
        select date_trunc('week', card.submitted_at at time zone zone)::date as week, card.interests
        from private.guest_registrations as card
        where card.organization_id = p_org and card.classification = 'first_time_guest'
          and card.submitted_at >= range_start and card.submitted_at < range_end
          and not exists (
            select 1 from private.guest_registrations as earlier
            where (earlier.organization_id, earlier.person_id) = (card.organization_id, card.person_id)
              and (earlier.submitted_at, earlier.id) < (card.submitted_at, card.id)
          )
      ), weekly as (
        select week, count(*) as guests from guests group by week
      ), tag_counts as (
        select guest.week, tag.name, count(*) as guests
        from guests as guest cross join lateral unnest(guest.interests) as tag(name)
        group by guest.week, tag.name
      ), tag_labels as (
        select week, string_agg(format('%s (%s)', name, guests), ', ' order by name) as interests
        from tag_counts group by week
      )
      select coalesce(sum(weekly.guests), 0), coalesce(jsonb_agg(jsonb_build_object(
        'week', weekly.week, 'guests', weekly.guests, 'interests', tag_labels.interests
      ) order by weekly.week), '[]') into headline, report_rows
      from weekly left join tag_labels using (week);

    when 'partners' then
      report_title := 'Partners';
      detail := 'New partners are counted by their first recorded partnership date. The period-end total counts active relationships within your staff access.';
      report_columns := '[{"key":"metric","label":"Metric"},{"key":"partners","label":"Partners"}]';
      with partners as (
        select person_id, min(effective_at) as first_partnership,
          bool_or(active and (expires_at is null or expires_at >= range_end)) as active_at_end
        from public.person_organization_relationships as relationship
        where organization_id = p_org and relationship.relationship = 'partner' and effective_at < range_end
          and private.operational_relationship_visible(p_org, person_id, relationship.relationship)
        group by person_id
      ), totals as (
        select count(*) filter (where first_partnership >= range_start) as new_partners,
          count(*) filter (where active_at_end) as total_partners from partners
      )
      select new_partners, jsonb_build_array(
        jsonb_build_object('metric', 'New partners', 'partners', new_partners),
        jsonb_build_object('metric', 'Total partners', 'partners', total_partners)
      ) into headline, report_rows from totals;

    when 'followup' then
      report_title := 'Follow-up status';
      detail := 'People with follow-up tasks opened during the selected period, grouped by their recorded status at period end. Completed tasks are the recorded proxy for contact.';
      report_columns := '[{"key":"status","label":"Follow-up status"},{"key":"people","label":"People"}]';
      with person_tasks as (
        select task.person_id, coalesce(event.status, case when task.updated_at < range_end then task.status end) as status
        from public.followup_tasks as task
        left join lateral (
          select history.after_state->>'status' as status
          from public.followup_task_events as history
          where (history.organization_id, history.task_id) = (task.organization_id, task.id)
            and history.occurred_at < range_end
          order by history.occurred_at desc, (history.after_state->>'revision')::integer desc, history.id desc
          limit 1
        ) as event on true
        where task.organization_id = p_org and task.created_at >= range_start and task.created_at < range_end
          and private.operational_followup_visible(p_org, task.id)
      ), person_states as (
        select person_id, case
          when bool_or(status = 'open') then 'Pending'
          when bool_or(status = 'completed') then 'Contacted (task completed)'
          when bool_or(status is null) then 'Status unavailable'
          else 'Canceled'
        end as status from person_tasks group by person_id
      ), totals as (
        select status, count(*) as people from person_states group by status
      )
      select coalesce(sum(totals.people), 0), jsonb_agg(jsonb_build_object(
        'status', state.status, 'people', coalesce(totals.people, 0)
      ) order by state.position) into headline, report_rows
      from (values (1, 'Pending'), (2, 'Contacted (task completed)'), (3, 'Canceled'), (4, 'Status unavailable'))
        as state(position, status) left join totals using (status);

    when 'serving' then
      report_title := 'Dream Team serving';
      detail := 'Scheduled serving assignments from the staff serving roster for the selected period.';
      report_columns := '[{"key":"area","label":"Serving area"},{"key":"people","label":"People scheduled"},{"key":"assignments","label":"Assignments"}]';
      with assignments as (
        select person_id, area_name
        from private.person_serving_entries
        where organization_id = p_org and starts_at >= range_start and starts_at < range_end
      ), areas as (
        select area_name as area, count(distinct person_id) as people, count(*) as assignments
        from assignments group by area_name
      )
      select (select count(distinct person_id) from assignments),
        coalesce(jsonb_agg(to_jsonb(areas) order by area), '[]') into headline, report_rows from areas;

    when 'courses' then
      report_title := 'Course engagement';
      detail := 'Enrollments and lesson activity from courses owned by this organization, for the selected period.';
      report_columns := '[{"key":"course","label":"Course"},{"key":"enrollments","label":"New enrollments"},{"key":"course_completions","label":"Course completions"},{"key":"lessons_started","label":"Lessons started"},{"key":"lessons_completed","label":"Lessons completed"}]';
      with activity as (
        select course.title as course, course.id, enrollment_totals.enrollments, enrollment_totals.course_completions,
          lesson_totals.lessons_started, lesson_totals.lessons_completed
        from public.courses as course
        cross join lateral (
          select count(*) filter (where enrollment.started_at >= range_start and enrollment.started_at < range_end) as enrollments,
            count(*) filter (where enrollment.completed_at >= range_start and enrollment.completed_at < range_end) as course_completions
          from public.course_enrollments as enrollment where enrollment.course_id = course.id
        ) as enrollment_totals
        cross join lateral (
          select count(*) filter (where progress.started_at >= range_start and progress.started_at < range_end) as lessons_started,
            count(*) filter (where progress.completed_at >= range_start and progress.completed_at < range_end) as lessons_completed
          from public.lesson_progress as progress where progress.course_id = course.id
        ) as lesson_totals
        where course.organization_id = p_org
      )
      select coalesce(sum(lessons_completed), 0), coalesce(jsonb_agg(to_jsonb(activity) - 'id' order by course, id), '[]')
        into headline, report_rows from activity;

    when 'kids' then
      report_title := 'Kids check-ins';
      report_state := 'not-tracked';
      detail := 'Kids check-ins by service and room are not tracked yet.';

    when 'attendance' then
      report_title := 'Attendance trend';
      report_state := 'not-tracked';
      detail := 'Church service attendance is not tracked yet.';

    when 'sermon-notes' then
      report_title := 'Sermon notes';
      report_state := 'not-tracked';
      detail := 'Sermon notes engagement is not tracked yet.';

    else
      raise exception 'Unknown report' using errcode = '22023';
  end case;

  return jsonb_build_object(
    'title', report_title, 'state', report_state, 'detail', detail,
    'count', headline, 'columns', report_columns, 'rows', report_rows
  );
end
$$;

revoke all on function private.staff_reports_timezone(uuid),
  private.reports_people_church(uuid, text, date, date) from public, anon, authenticated, service_role;

commit;
