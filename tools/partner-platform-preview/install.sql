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

create function private.partner_platform_relationship(p_org uuid, p_person uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.person_organization_relationships r
    where r.organization_id = p_org and r.person_id = p_person
      and r.relationship in ('member', 'partner')
      and r.active and r.effective_at <= now()
      and (r.expires_at is null or r.expires_at > now())
  )
$$;
revoke all on function private.partner_platform_relationship(uuid, uuid) from public, anon, authenticated;

create function private.partner_platform_current_relationship(p_org uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.portal_account_links l
    where l.organization_id = p_org and l.user_id = auth.uid() and l.active
      and private.partner_platform_relationship(l.organization_id, l.person_id)
  )
$$;
revoke all on function private.partner_platform_current_relationship(uuid) from public, anon, authenticated;

-- Extend the existing tag gate only for the new area. The same gate governs direct Data API reads.
alter function private.portal_has_access(uuid, uuid) rename to portal_has_tag_access;
create function private.portal_has_access(p_org uuid, p_area uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.portal_has_tag_access(p_org, p_area) and exists (
    select 1 from public.portal_areas a
    where a.organization_id = p_org and a.id = p_area
      and (a.area_key <> 'partner_platform' or private.partner_platform_current_relationship(p_org))
  )
$$;
revoke all on function private.portal_has_access(uuid, uuid),
  private.portal_has_tag_access(uuid, uuid) from public, anon, authenticated;
grant execute on function private.portal_has_access(uuid, uuid) to authenticated;

-- Renaming the original function preserves its OID, so explicitly rebind both policies.
alter policy portal_areas_read on public.portal_areas using (
  private.portal_staff(organization_id) or private.portal_has_access(organization_id, id)
);
alter policy portal_resources_read on public.portal_resources using (
  private.portal_staff(organization_id) or
  (status = 'published' and private.portal_has_access(organization_id, area_id))
);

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
        and private.partner_platform_relationship(d.organization_id, d.person_id)
    ),
    'resources', (
      select coalesce(jsonb_agg(jsonb_build_object('title', r.title, 'summary', r.summary, 'body', r.body)
        order by r.updated_at desc, r.id), '[]'::jsonb)
      from public.portal_resources r
      where r.organization_id = a.organization_id and r.area_id = a.id and r.status = 'published'
    )
  )
  from public.organizations o
  join public.portal_areas a on a.organization_id = o.id and a.area_key = 'partner_platform'
  where o.slug = p_tenant and private.portal_has_access(a.organization_id, a.id)
$$;

create function public.read_partner_platform(p_tenant text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.read_partner_platform(p_tenant)
$$;
revoke all on function private.read_partner_platform(text), public.read_partner_platform(text)
  from public, anon, authenticated;
grant execute on function private.read_partner_platform(text), public.read_partner_platform(text)
  to authenticated;
commit;
