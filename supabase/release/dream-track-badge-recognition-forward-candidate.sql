-- Forward candidate. Leadership recognition is independent of enrollment, coursework and meetings.
begin;

do $preflight$
begin
  if to_regclass('public.course_settings') is null
     or to_regprocedure('private.people_chain_staff_consistent(uuid,uuid)') is null then
    raise exception 'Dream Track V1 and the People serving foundation are required';
  end if;
  if not exists (
    select 1 from public.course_settings s
    join public.courses c on c.id = s.course_id
    join public.organizations o on o.id = s.organization_id
    where o.slug = 'champion-life' and c.slug = 'dream-track'
  ) then
    raise exception 'Champion Life Dream Track settings are required';
  end if;
end
$preflight$;

create table private.dream_track_badge_recognitions (
  organization_id uuid not null,
  person_id uuid not null,
  user_id uuid not null references auth.users(id),
  awarded_by uuid not null references auth.users(id),
  awarded_at timestamptz not null default clock_timestamp(),
  reason text not null check (length(btrim(reason)) between 10 and 500),
  primary key (organization_id, person_id),
  unique (organization_id, user_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

alter table private.dream_track_badge_recognitions enable row level security;
revoke all on private.dream_track_badge_recognitions from public, anon, authenticated, service_role;

create function private.award_dream_track_badge(p_organization_id uuid, p_person_id uuid, p_reason text)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  recipient uuid;
  award_time timestamptz;
begin
  if not exists (
       select 1 from auth.users u where u.id = actor and u.deleted_at is null
         and (u.banned_until is null or u.banned_until <= now())
     )
     or not private.people_chain_staff_consistent(p_organization_id, actor)
     or not private.has_staff_permission(p_organization_id, 'courses.manage')
     or not exists (
       select 1 from public.course_settings s
       join public.courses c on c.id = s.course_id
       where s.organization_id = p_organization_id and c.slug = 'dream-track'
     ) then
    raise exception 'Dream Track badge award unavailable' using errcode = '42501';
  end if;

  if p_reason is null or length(btrim(p_reason)) not between 10 and 500 then
    raise exception 'An award reason is required' using errcode = '22023';
  end if;

  select p.user_id into recipient
  from public.organization_people p
  join public.portal_account_links l on (l.organization_id, l.person_id, l.user_id)
     = (p.organization_id, p.id, p.user_id)
  join public.organization_staff_directory d on (d.organization_id, d.person_id, d.user_id)
     = (p.organization_id, p.id, p.user_id)
  join auth.users u on u.id = p.user_id
  where p.organization_id = p_organization_id and p.id = p_person_id and l.active
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and private.people_chain_staff_consistent(p_organization_id, p.user_id)
  for share of p, l, d, u;

  if recipient is null or recipient = actor then
    raise exception 'Dream Track badge recipient unavailable' using errcode = '42501';
  end if;

  insert into private.dream_track_badge_recognitions
    (organization_id, person_id, user_id, awarded_by, reason)
    values (p_organization_id, p_person_id, recipient, actor, btrim(p_reason))
    on conflict (organization_id, person_id) do nothing;

  select r.awarded_at into strict award_time
  from private.dream_track_badge_recognitions r
  where (r.organization_id, r.person_id, r.user_id) = (p_organization_id, p_person_id, recipient);

  return award_time;
end
$$;

create function private.own_dream_track_badge()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from private.dream_track_badge_recognitions r
    join public.organization_staff_directory d on (d.organization_id, d.person_id, d.user_id)
       = (r.organization_id, r.person_id, r.user_id)
    join auth.users u on u.id = r.user_id
    where r.user_id = auth.uid()
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
      and private.people_chain_staff_consistent(r.organization_id, r.user_id)
  )
$$;

create function public.award_dream_track_badge(p_organization_id uuid, p_person_id uuid, p_reason text)
returns timestamptz language sql security invoker set search_path = '' as $$
  select private.award_dream_track_badge(p_organization_id, p_person_id, p_reason)
$$;

create function public.own_dream_track_badge()
returns boolean language sql stable security invoker set search_path = '' as $$
  select private.own_dream_track_badge()
$$;

revoke all on function private.award_dream_track_badge(uuid, uuid, text), private.own_dream_track_badge(),
  public.award_dream_track_badge(uuid, uuid, text), public.own_dream_track_badge()
  from public, anon, authenticated, service_role;
grant execute on function private.award_dream_track_badge(uuid, uuid, text), private.own_dream_track_badge(),
  public.award_dream_track_badge(uuid, uuid, text), public.own_dream_track_badge() to authenticated;

notify pgrst, 'reload schema';

commit;
