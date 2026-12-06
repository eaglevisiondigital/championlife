-- Partner admission uses the existing participant portal rules and reviewed account links.
alter table public.portal_areas drop constraint portal_areas_area_key_check;
alter table public.portal_areas add constraint portal_areas_area_key_check
  check (area_key in ('church_member', 'dream_team', 'sowgo_partner', 'partner_platform'));

insert into public.portal_areas (organization_id, area_key, title, organization_label)
select id, 'partner_platform', 'Partner Platform', name from public.organizations;

create function private.add_partner_portal_area() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.portal_areas (organization_id, area_key, title, organization_label)
  values (new.id, 'partner_platform', 'Partner Platform', new.name);
  return new;
end;
$$;
revoke all on function private.add_partner_portal_area() from public, anon, authenticated;
create trigger add_partner_portal_area after insert on public.organizations
  for each row execute function private.add_partner_portal_area();

-- Reviewed, tenant-local presentation settings. The giving path points at an
-- existing GiveHub handoff and has no authority over giving or processors.
create table private.partner_platform_settings (
  organization_id uuid primary key references public.organizations(id),
  watch jsonb check (jsonb_typeof(watch) = 'object'),
  giving_path text check (giving_path = '/giving-portal.html' or
    giving_path ~ '^https://www\.community\.givehub\.com/(give/[0-9]+|forms/[A-Za-z0-9_-]+)$')
);
alter table private.partner_platform_settings enable row level security;
revoke all on private.partner_platform_settings from public, anon, authenticated;

insert into private.partner_platform_settings (organization_id, watch, giving_path)
select id, $watch${
  "timezone": "America/Chicago",
  "channelId": "UCG7j8eiL-qW8nzr2Sg7o2oA",
  "legacyYouTubeDiscovery": true,
  "facebookPage": "ChampionLifeFWB",
  "facebookVideo": "https://www.facebook.com/ChampionLifeFWB/videos/1689594815838186/",
  "resources": ["https://championlifefwb.com", "https://www.inrevival.com", "https://champion-life-sermon-booklets.netlify.app"],
  "waitingImage": "/assets/images/hero-roddy-approved.webp",
  "sermonNotesUrl": "/sermon-notes.html",
  "schedule": [
    {"key":"morning-prayer","name":"Morning Prayer","days":[1,2,3,4,5],"hour":6,"minute":0},
    {"key":"sunday-prayer","name":"Sunday Prayer","days":[0],"hour":7,"minute":0},
    {"key":"sunday-worship","name":"Sunday Worship Service","days":[0],"hour":10,"minute":30},
    {"key":"wednesday-worship","name":"Wednesday Worship Service","days":[3],"hour":18,"minute":30}
  ],
  "booklets": [
    {"id":"wednesday-2026-12-02","kind":"wednesday-worship","date":"2026-12-02","title":"Rich, Refreshed, Blessed — Part Three","url":"/booklets/rich-refreshed-blessed-part-three/index.html","current":true},
    {"id":"sunday-2026-11-22","kind":"sunday-worship","date":"2026-11-22","title":"Light Be — Part Two","url":"/booklets/light-be-part-two/index.html","current":false},
    {"id":"sunday-2026-11-15","kind":"sunday-worship","date":"2026-11-15","title":"Light Be — Part One","url":"https://champion-life-sermon-booklets.netlify.app/booklets/light-be-part-one/","current":false},
    {"id":"wednesday-2026-11-18","kind":"wednesday-worship","date":"2026-11-18","title":"Rich, Refreshed, Blessed — Part Two","url":"https://champion-life-sermon-booklets.netlify.app/booklets/wednesday-2026-11-18-service-notes/","current":false}
  ]
}$watch$::jsonb, '/giving-portal.html' from public.organizations where slug = 'champion-life';

create function private.partner_organizations() returns setof public.organizations
language sql stable security definer set search_path = '' as $$
  select organization.*
  from public.portal_account_links as link
  join public.organizations as organization on organization.id = link.organization_id
  join public.portal_areas as area on area.organization_id = organization.id
    and area.area_key = 'partner_platform'
  where link.user_id = (select auth.uid()) and link.active
    and private.portal_has_access(organization.id, area.id);
$$;

create function private.partner_platform_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', organization.id,
    'name', organization.name,
    'slug', organization.slug,
    'accent', config.brand_color,
    'watch', settings.watch,
    'giving', case when settings.giving_path is not null then jsonb_build_object(
      'label', coalesce(config.giving_label, 'Give'), 'href', settings.giving_path) end
  ) order by organization.name, organization.id), '[]'::jsonb)
  from private.partner_organizations() as organization
  left join private.tenant_configurations as config on config.organization_id = organization.id
  left join private.partner_platform_settings as settings on settings.organization_id = organization.id;
$$;

create function public.partner_platform_context() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.partner_platform_context();
$$;

revoke all on function private.partner_organizations(), private.partner_platform_context(),
  public.partner_platform_context() from public, anon, authenticated;
grant execute on function private.partner_platform_context(), public.partner_platform_context() to authenticated;
