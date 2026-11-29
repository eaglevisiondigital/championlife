-- Apply after install.sql and storage.sql on the isolated preview database.
begin;

create function private.partner_management_area(p_tenant text)
returns public.portal_areas language sql stable set search_path = '' as $$
  select a.*
  from public.portal_areas a
  join public.organizations o on o.id = a.organization_id
  where o.slug = p_tenant and a.area_key = 'partner_platform'
    and private.portal_staff(a.organization_id)
$$;

create function private.read_partner_authoring(p_tenant text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', a.title, 'resources', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.partner_kind,
      'title', r.title, 'summary', r.summary, 'body', r.body, 'status', r.status, 'revision', r.revision,
      'lessons', coalesce((
        select jsonb_agg(jsonb_build_object('title', l.title, 'body', l.body) order by l.position)
        from private.partner_course_lessons l
        where l.organization_id = r.organization_id and l.course_id = r.id
      ), '[]'::jsonb)) order by r.updated_at desc, r.id)
    from public.portal_resources r
    where r.organization_id = a.organization_id and r.area_id = a.id
  ), '[]'::jsonb))
  from private.partner_management_area(p_tenant) a
  where a.id is not null
$$;

create function private.save_partner_resource(p_tenant text, p_resource uuid, p_revision integer,
  p_kind text, p_title text, p_summary text, p_body text, p_lessons jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a public.portal_areas := private.partner_management_area(p_tenant);
  saved uuid;
begin
  if a.id is null then return null; end if;
  if jsonb_typeof(p_lessons) is distinct from 'array' then return null; end if;
  if jsonb_array_length(p_lessons) > 50 or
    (p_kind <> 'course' and jsonb_array_length(p_lessons) <> 0) then return null; end if;

  if p_resource is null then
    insert into public.portal_resources (organization_id, area_id, partner_kind, title, summary, body)
    values (a.organization_id, a.id, p_kind, p_title, p_summary, p_body)
    returning id into saved;
  else
    update public.portal_resources r set title = p_title, summary = p_summary, body = p_body
    where r.organization_id = a.organization_id and r.area_id = a.id
      and r.id = p_resource and r.revision = p_revision and r.status = 'draft' and r.partner_kind = p_kind
    returning r.id into saved;
  end if;

  if saved is not null and p_kind = 'course' then
    delete from private.partner_course_lessons where organization_id = a.organization_id and course_id = saved;
    insert into private.partner_course_lessons (organization_id, course_id, position, title, body)
    select a.organization_id, saved, n, item->>'title', item->>'body'
    from jsonb_array_elements(p_lessons) with ordinality as lesson(item, n);
  end if;
  return saved;
end
$$;

-- Guard the inherited management PATCH as well as the narrow publish RPC.
create function private.check_partner_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  required_file text;
begin
  if new.status <> 'published' or old.status = 'published' or not exists (
    select 1 from public.portal_areas a
    where a.organization_id = new.organization_id and a.id = new.area_id and a.area_key = 'partner_platform'
  ) then return new; end if;
  required_file := case new.partner_kind when 'pdf' then 'document.pdf'
    when 'video' then 'video.mp4' when 'live' then 'stream.m3u8' end;
  if required_file is not null and not exists (
    select 1 from storage.objects o where o.bucket_id = 'partner-platform-preview-private'
      and o.name = new.organization_id::text || '/' || new.id::text || '/' || required_file
  ) then raise exception 'Upload the required media before publishing' using errcode = '23514'; end if;
  if new.partner_kind = 'course' and not exists (
    select 1 from private.partner_course_lessons l
    where l.organization_id = new.organization_id and l.course_id = new.id
  ) then raise exception 'Add a lesson before publishing' using errcode = '23514'; end if;
  return new;
end
$$;

create trigger partner_publication_ready before update of status on public.portal_resources
for each row execute function private.check_partner_publication();

create function private.set_partner_resource_publication(p_tenant text, p_resource uuid, p_revision integer,
  p_publish boolean)
returns boolean language sql security definer set search_path = '' as $$
  with updated as (
    update public.portal_resources r set status = case when p_publish then 'published' else 'draft' end
    from private.partner_management_area(p_tenant) a
    where r.organization_id = a.organization_id and r.area_id = a.id and r.id = p_resource
      and r.revision = p_revision and p_publish is not null
      and r.status = case when p_publish then 'draft' else 'published' end
    returning r.id
  )
  select exists (select 1 from updated)
$$;

create function private.partner_authoring_upload(p_tenant text, p_resource uuid, p_file text, p_segments text[])
returns text language sql stable security definer set search_path = '' as $$
  select r.organization_id::text || '/' || r.id::text || '/' || p_file
  from private.partner_management_area(p_tenant) a
  join public.portal_resources r on r.organization_id = a.organization_id and r.area_id = a.id
  where r.id = p_resource and r.status = 'draft' and (
    (r.partner_kind = 'pdf' and p_file = 'document.pdf') or
    (r.partner_kind = 'video' and p_file = 'video.mp4') or
    (r.partner_kind = 'live' and (p_file = 'stream.m3u8' or p_file ~ '^segment-[0-9]{1,12}[.]ts$'))
  ) and (p_segments is null or (
    p_file = 'stream.m3u8' and cardinality(p_segments) between 1 and 1000 and not exists (
      select 1 from unnest(p_segments) as segment(name)
      where segment.name is null or segment.name !~ '^segment-[0-9]{1,12}[.]ts$' or not exists (
        select 1 from storage.objects o where o.bucket_id = 'partner-platform-preview-private'
          and o.name = r.organization_id::text || '/' || r.id::text || '/' || segment.name
      )
    )
  ))
$$;

create function public.read_partner_authoring(p_tenant text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.read_partner_authoring(p_tenant)
$$;

create function public.save_partner_resource(p_tenant text, p_resource uuid, p_revision integer,
  p_kind text, p_title text, p_summary text, p_body text, p_lessons jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select private.save_partner_resource(p_tenant, p_resource, p_revision, p_kind, p_title, p_summary, p_body, p_lessons)
$$;

create function public.set_partner_resource_publication(p_tenant text, p_resource uuid, p_revision integer,
  p_publish boolean)
returns boolean language sql security invoker set search_path = '' as $$
  select private.set_partner_resource_publication(p_tenant, p_resource, p_revision, p_publish)
$$;

create function public.partner_authoring_upload(p_tenant text, p_resource uuid, p_file text, p_segments text[])
returns text language sql stable security invoker set search_path = '' as $$
  select private.partner_authoring_upload(p_tenant, p_resource, p_file, p_segments)
$$;

revoke all on function private.partner_management_area(text), private.check_partner_publication()
  from public, anon, authenticated;
revoke all on function private.read_partner_authoring(text), public.read_partner_authoring(text),
  private.save_partner_resource(text, uuid, integer, text, text, text, text, jsonb),
  public.save_partner_resource(text, uuid, integer, text, text, text, text, jsonb),
  private.set_partner_resource_publication(text, uuid, integer, boolean),
  public.set_partner_resource_publication(text, uuid, integer, boolean),
  private.partner_authoring_upload(text, uuid, text, text[]),
  public.partner_authoring_upload(text, uuid, text, text[])
  from public, anon, authenticated;
grant execute on function private.read_partner_authoring(text), public.read_partner_authoring(text),
  private.save_partner_resource(text, uuid, integer, text, text, text, text, jsonb),
  public.save_partner_resource(text, uuid, integer, text, text, text, text, jsonb),
  private.set_partner_resource_publication(text, uuid, integer, boolean),
  public.set_partner_resource_publication(text, uuid, integer, boolean),
  private.partner_authoring_upload(text, uuid, text, text[]),
  public.partner_authoring_upload(text, uuid, text, text[])
  to authenticated;
commit;
