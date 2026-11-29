-- Apply to a disposable preview database after replaying Champion Life migrations.
begin;
alter table public.portal_areas drop constraint portal_areas_area_key_check;
alter table public.portal_areas add constraint portal_areas_area_key_check
  check (area_key in ('church_member', 'dream_team', 'sowgo_partner', 'partner_platform'));

-- Only explicitly listed people appear. The public response projects display names alone.
create table private.partner_platform_directory (
  organization_id uuid not null,
  person_id uuid not null,
  primary key (organization_id, person_id),
  foreign key (organization_id, person_id)
    references public.organization_people (organization_id, id) on delete cascade
);
alter table private.partner_platform_directory enable row level security;
revoke all on private.partner_platform_directory from public, anon, authenticated;

alter table public.portal_resources add column partner_kind text not null default 'text'
  check (partner_kind in ('text', 'pdf', 'video', 'live', 'course', 'registration'));

alter table public.portal_resources add unique (organization_id, id);
create table private.partner_event_registrations (
  organization_id uuid not null,
  event_id uuid not null,
  person_id uuid not null,
  registered_at timestamptz not null default now(),
  primary key (organization_id, event_id, person_id),
  foreign key (organization_id, event_id)
    references public.portal_resources (organization_id, id),
  foreign key (organization_id, person_id)
    references public.organization_people (organization_id, id)
);
alter table private.partner_event_registrations enable row level security;
revoke all on private.partner_event_registrations from public, anon, authenticated;

create table private.partner_course_lessons (
  organization_id uuid not null,
  course_id uuid not null,
  position integer not null check (position > 0),
  title text not null check (length(btrim(title)) between 1 and 160),
  body text not null check (length(btrim(body)) between 1 and 20000),
  primary key (organization_id, course_id, position),
  foreign key (organization_id, course_id)
    references public.portal_resources (organization_id, id) on delete cascade
);
alter table private.partner_course_lessons enable row level security;
revoke all on private.partner_course_lessons from public, anon, authenticated;

-- The existing tag gate checks verified identity and the active tenant/Person/account link.
-- The tenant's configured tag is the participant designation.
create function private.partner_platform_area(p_tenant text)
returns public.portal_areas language sql stable set search_path = '' as $$
  select a.*
  from public.organizations o
  join public.portal_areas a on a.organization_id = o.id and a.area_key = 'partner_platform'
  where o.slug = p_tenant and private.portal_has_access(a.organization_id, a.id)
$$;
revoke all on function private.partner_platform_area(text) from public, anon, authenticated;

create function private.read_partner_platform(p_tenant text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', a.title,
    'directory', (
      select coalesce(jsonb_agg(concat_ws(' ', p.first_name, p.last_name)
        order by p.last_name, p.first_name, p.id), '[]'::jsonb)
      from private.partner_platform_directory d
      join public.organization_people p on p.organization_id = d.organization_id and p.id = d.person_id
      where d.organization_id = a.organization_id
    ),
    'resources', (
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.partner_kind, 'title', r.title,
        'summary', r.summary, 'body', r.body)
        order by r.updated_at desc, r.id), '[]'::jsonb)
      from public.portal_resources r
      where r.organization_id = a.organization_id and r.area_id = a.id and r.status = 'published'
    )
  )
  from private.partner_platform_area(p_tenant) a
  where a.id is not null
$$;

create function public.read_partner_platform(p_tenant text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.read_partner_platform(p_tenant)
$$;
revoke all on function private.read_partner_platform(text), public.read_partner_platform(text)
  from public, anon, authenticated;
grant execute on function private.read_partner_platform(text), public.read_partner_platform(text)
  to authenticated;

-- Resolve only published assets in the caller's participant area. Storage keys are derived,
-- never supplied by the browser. An HLS segment uses the same resource grant as its playlist.
create function private.partner_platform_asset(p_tenant text, p_resource uuid, p_file text)
returns text language sql stable security definer set search_path = '' as $$
  select r.organization_id::text || '/' || r.id::text || '/' || p_file
  from private.partner_platform_area(p_tenant) a
  join public.portal_resources r on r.organization_id = a.organization_id and r.area_id = a.id
  where r.id = p_resource and r.status = 'published' and (
    (r.partner_kind = 'pdf' and p_file = 'document.pdf') or
    (r.partner_kind = 'video' and p_file = 'video.mp4') or
    (r.partner_kind = 'live' and (p_file = 'stream.m3u8' or p_file ~ '^segment-[0-9]{1,12}[.]ts$'))
  )
$$;

create function public.partner_platform_asset(p_tenant text, p_resource uuid, p_file text)
returns text language sql stable security invoker set search_path = '' as $$
  select private.partner_platform_asset(p_tenant, p_resource, p_file)
$$;

create function private.read_partner_course(p_tenant text, p_resource uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(jsonb_build_object('title', l.title, 'body', l.body) order by l.position)
    from private.partner_course_lessons l
    where l.organization_id = r.organization_id and l.course_id = r.id
  ), '[]'::jsonb)
  from private.partner_platform_area(p_tenant) a
  join public.portal_resources r on r.organization_id = a.organization_id and r.area_id = a.id
  where r.id = p_resource and r.status = 'published' and r.partner_kind = 'course'
$$;

create function public.read_partner_course(p_tenant text, p_resource uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.read_partner_course(p_tenant, p_resource)
$$;

revoke all on function private.read_partner_course(text, uuid),
  public.read_partner_course(text, uuid) from public, anon, authenticated;
grant execute on function private.read_partner_course(text, uuid),
  public.read_partner_course(text, uuid) to authenticated;

create function private.register_partner_event(p_tenant text, p_resource uuid)
returns boolean language sql security definer set search_path = '' as $$
  with eligible as (
    select a.organization_id, r.id as event_id, l.person_id
    from private.partner_platform_area(p_tenant) a
    join public.portal_resources r on r.organization_id = a.organization_id and r.area_id = a.id
    join public.portal_account_links l on l.organization_id = a.organization_id
      and l.user_id = auth.uid() and l.active
    where r.id = p_resource and r.status = 'published' and r.partner_kind = 'registration'
  ), registered as (
    insert into private.partner_event_registrations (organization_id, event_id, person_id)
    select organization_id, event_id, person_id from eligible
    on conflict (organization_id, event_id, person_id) do nothing
  )
  select exists (select 1 from eligible)
$$;

create function public.register_partner_event(p_tenant text, p_resource uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select private.register_partner_event(p_tenant, p_resource)
$$;

revoke all on function private.partner_platform_asset(text, uuid, text),
  public.partner_platform_asset(text, uuid, text), private.register_partner_event(text, uuid),
  public.register_partner_event(text, uuid) from public, anon, authenticated;
grant execute on function private.partner_platform_asset(text, uuid, text),
  public.partner_platform_asset(text, uuid, text) to authenticated;
grant execute on function private.register_partner_event(text, uuid),
  public.register_partner_event(text, uuid) to authenticated;
-- Tenant administrators can choose the label through the management API.
create function private.set_partner_platform_designation(p_tenant text, p_title text)
returns boolean language sql security definer set search_path = '' as $$
  with updated as (
    update public.portal_areas a
    set title = btrim(p_title)
    from public.organizations o
    where o.id = a.organization_id and o.slug = p_tenant
      and a.area_key = 'partner_platform'
      and length(btrim(p_title)) between 1 and 150
      and private.portal_staff(a.organization_id)
      and exists (
        select 1 from private.effective_staff_permissions p
        where p.organization_id = a.organization_id and p.user_id = auth.uid()
          and p.permission = 'staff.manage'
      )
    returning a.id
  )
  select exists (select 1 from updated)
$$;

create function public.set_partner_platform_designation(p_tenant text, p_title text)
returns boolean language sql security invoker set search_path = '' as $$
  select private.set_partner_platform_designation(p_tenant, p_title)
$$;

revoke all on function private.set_partner_platform_designation(text, text),
  public.set_partner_platform_designation(text, text) from public, anon, authenticated;
grant execute on function private.set_partner_platform_designation(text, text),
  public.set_partner_platform_designation(text, text) to authenticated;
commit;
