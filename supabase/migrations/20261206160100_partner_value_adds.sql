create table private.partner_value_add_settings (
  organization_id uuid primary key references public.organizations(id),
  enabled_views text[] not null check (
    array_position(enabled_views, null) is null
    and enabled_views <@ array['prayer-zoom', 'prayer-covering', 'fruit-report']
  )
);

create table private.partner_prayer_meetings (
  id uuid not null default gen_random_uuid(),
  organization_id uuid not null references private.partner_value_add_settings(organization_id),
  begins_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > begins_at),
  zoom_url text not null check (
    length(zoom_url) <= 2048
    and zoom_url ~ '^https://([A-Za-z0-9-]+\.)?zoom\.us/(j/[0-9]+|my/[A-Za-z0-9._-]+)(\?[^[:space:]]+)?$'
  ),
  approved_at timestamptz,
  primary key (organization_id, id)
);

create table private.partner_prayer_registrations (
  organization_id uuid not null,
  meeting_id uuid not null,
  user_id uuid not null,
  registered_at timestamptz not null default now(),
  primary key (organization_id, meeting_id, user_id),
  foreign key (organization_id, meeting_id)
    references private.partner_prayer_meetings(organization_id, id) on delete cascade,
  foreign key (organization_id, user_id)
    references public.portal_account_links(organization_id, user_id) on delete cascade
);

create table private.partner_prayer_covering (
  organization_id uuid not null references private.partner_value_add_settings(organization_id),
  user_id uuid not null,
  opted_in_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  foreign key (organization_id, user_id)
    references public.portal_account_links(organization_id, user_id) on delete cascade
);

create table private.partner_fruit_reports (
  organization_id uuid not null references private.partner_value_add_settings(organization_id),
  report_month date not null check (extract(day from report_month) = 1),
  title text not null check (length(btrim(title)) between 1 and 160),
  body text not null check (length(btrim(body)) between 1 and 20000),
  approved_at timestamptz,
  primary key (organization_id, report_month)
);

alter table private.partner_value_add_settings enable row level security;
alter table private.partner_prayer_meetings enable row level security;
alter table private.partner_prayer_registrations enable row level security;
alter table private.partner_prayer_covering enable row level security;
alter table private.partner_fruit_reports enable row level security;
revoke all on private.partner_value_add_settings, private.partner_prayer_meetings,
  private.partner_prayer_registrations, private.partner_prayer_covering,
  private.partner_fruit_reports from public, anon, authenticated, service_role;

create function private.configure_partner_preview_value_adds(p_org uuid, p_views text[])
returns void language sql security definer set search_path = '' as $$
  insert into private.partner_value_add_settings (organization_id, enabled_views)
  values (p_org, p_views)
  on conflict (organization_id) do update set enabled_views = excluded.enabled_views;
$$;

create function public.configure_partner_preview_value_adds(p_org uuid, p_views text[])
returns void language sql security invoker set search_path = '' as $$
  select private.configure_partner_preview_value_adds(p_org, p_views);
$$;

create function private.partner_value_add(p_org uuid, p_view text, p_meeting uuid, p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if not exists (
    select 1 from private.partner_organizations() as organization
    join private.partner_value_add_settings as settings on settings.organization_id = organization.id
    where organization.id = p_org and p_view = any(settings.enabled_views)
  ) then
    raise exception 'Partner resource unavailable' using errcode = '42501';
  end if;

  if p_view = 'prayer-zoom' then
    if (p_meeting is null) <> (p_enabled is null) then
      raise exception 'Meeting and registration choice are required together' using errcode = '22023';
    end if;
    if p_meeting is not null then
      -- Keep the approved schedule stable for the registration statement.
      perform 1 from private.partner_prayer_meetings
      where organization_id = p_org and id = p_meeting and approved_at <= now() and begins_at > now()
      for share;
      if not found then
        raise exception 'Prayer meeting unavailable' using errcode = '42501';
      end if;
      if p_enabled then
        insert into private.partner_prayer_registrations (organization_id, meeting_id, user_id)
        values (p_org, p_meeting, actor)
        on conflict do nothing;
      else
        delete from private.partner_prayer_registrations
        where organization_id = p_org and meeting_id = p_meeting and user_id = actor;
      end if;
    end if;

    return jsonb_build_object('meetings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', meeting.id,
        'beginsAt', meeting.begins_at,
        'endsAt', meeting.ends_at,
        'registrationOpen', meeting.begins_at > now(),
        'registered', registration.user_id is not null,
        'joinUrl', case when registration.user_id is not null then meeting.zoom_url end
      ) order by meeting.begins_at, meeting.id)
      from private.partner_prayer_meetings as meeting
      left join private.partner_prayer_registrations as registration
        on registration.organization_id = meeting.organization_id
        and registration.meeting_id = meeting.id and registration.user_id = actor
      where meeting.organization_id = p_org and meeting.approved_at <= now() and meeting.ends_at > now()
    ), '[]'::jsonb));
  end if;

  if p_meeting is not null or (p_view = 'fruit-report' and p_enabled is not null) then
    raise exception 'Invalid partner resource action' using errcode = '22023';
  end if;

  if p_view = 'prayer-covering' then
    if p_enabled is true then
      insert into private.partner_prayer_covering (organization_id, user_id)
      values (p_org, actor)
      on conflict do nothing;
    elsif p_enabled is false then
      delete from private.partner_prayer_covering
      where organization_id = p_org and user_id = actor;
    end if;

    return jsonb_build_object('optedIn', exists (
      select 1 from private.partner_prayer_covering
      where organization_id = p_org and user_id = actor
    ));
  end if;

  return jsonb_build_object('reports', coalesce((
    select jsonb_agg(jsonb_build_object('month', report_month, 'title', title, 'body', body)
      order by report_month desc)
    from private.partner_fruit_reports
    where organization_id = p_org and approved_at <= now()
  ), '[]'::jsonb));
end;
$$;

create function public.partner_value_add(
  p_org uuid, p_view text, p_meeting uuid default null, p_enabled boolean default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.partner_value_add(p_org, p_view, p_meeting, p_enabled);
$$;

revoke all on function private.configure_partner_preview_value_adds(uuid, text[]),
  public.configure_partner_preview_value_adds(uuid, text[]),
  private.partner_value_add(uuid, text, uuid, boolean),
  public.partner_value_add(uuid, text, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function private.configure_partner_preview_value_adds(uuid, text[]),
  public.configure_partner_preview_value_adds(uuid, text[]) to service_role;
grant execute on function private.partner_value_add(uuid, text, uuid, boolean),
  public.partner_value_add(uuid, text, uuid, boolean) to authenticated;
