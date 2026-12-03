create table private.dream_team_applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  source_submission_id text not null check (source_submission_id ~ '^[a-zA-Z0-9_-]{1,100}$'),
  person_id uuid,
  first_name text not null check (length(first_name) between 1 and 100),
  last_name text not null check (length(last_name) between 1 and 100),
  email text not null check (length(email) <= 320 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  phone text not null check (length(phone) <= 40 and length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 15),
  serving_area text not null check (serving_area in (
    'Red Carpet / Connect','Ushers','Security','Altar Care','Champion Kids','Champion Youth','Worship',
    'Sound / Media / Production','6 AM Prayer','Outreach','Cafe / Hospitality','Events','Other / Not Sure Yet'
  )),
  comments text check (length(comments) <= 3000),
  submitted_at timestamptz not null default now(),
  linked_at timestamptz,
  linked_by uuid references auth.users(id),
  status text not null default 'submitted' check (status in ('submitted','in_review','accepted','declined')),
  status_changed_at timestamptz,
  status_changed_by uuid references auth.users(id),
  revision integer not null default 1,
  unique (organization_id,source_submission_id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  check ((person_id is null) = (linked_at is null))
);
alter table private.dream_team_applications enable row level security;
revoke all on private.dream_team_applications from public,anon,authenticated,service_role;
create index dream_team_applications_person_idx
  on private.dream_team_applications(organization_id,person_id,submitted_at desc) where person_id is not null;
create index dream_team_applications_pending_idx
  on private.dream_team_applications(organization_id,submitted_at,id) where person_id is null;

-- The verified Netlify form belongs to Champion Life. The form cannot nominate a tenant or person.
create function private.record_dream_team_application(p_submission text,p_fields jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  org uuid;
  person uuid;
  submitted_email text := lower(btrim(p_fields->>'email'));
  submitted_phone text := btrim(p_fields->>'phone');
  phone_key text := private.member_intake_phone(submitted_phone);
begin
  if jsonb_typeof(p_fields) is distinct from 'object'
    or coalesce(lower(btrim(p_fields->>'dream-track-understanding')),'') not in ('yes','on','true') then
    raise exception 'Dream Track acknowledgement required' using errcode='22023';
  end if;
  select id into strict org from public.organizations where slug='champion-life';

  -- The same tenant lock guards People workspace and member intake writes. Shared, missing,
  -- or conflicting identifiers go to staff for review; a form never changes canonical contact data.
  perform pg_advisory_xact_lock(hashtextextended(org::text,0));
  if exists(select 1 from private.dream_team_applications a where a.organization_id=org and a.source_submission_id=p_submission) then
    return;
  end if;
  select case when count(*)=1 then (array_agg(p.id) filter (
    where lower(btrim(p.email))=submitted_email and private.member_intake_phone(p.phone)=phone_key
  ))[1] end into person
  from public.organization_people p
  where p.organization_id=org and (
    (p.email is not null and lower(btrim(p.email))=submitted_email)
    or (p.phone is not null and private.member_intake_phone(p.phone)=phone_key)
  );

  insert into private.dream_team_applications(
    organization_id,source_submission_id,person_id,first_name,last_name,email,phone,serving_area,comments,linked_at
  ) values (
    org,p_submission,person,btrim(p_fields->>'first-name'),btrim(p_fields->>'last-name'),submitted_email,
    submitted_phone,btrim(p_fields->>'serve-area'),nullif(btrim(p_fields->>'comments'),''),
    case when person is not null then now() end
  );
end $$;

create function public.record_dream_team_application(p_submission text,p_fields jsonb) returns void
language sql security invoker set search_path='' as $$
  select private.record_dream_team_application(p_submission,p_fields)
$$;
revoke all on function private.record_dream_team_application(text,jsonb),public.record_dream_team_application(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.record_dream_team_application(text,jsonb),public.record_dream_team_application(text,jsonb) to service_role;

create function private.dream_team_applications_workspace(p_org uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  person uuid := (p_payload->>'person_id')::uuid;
  application uuid := (p_payload->>'application_id')::uuid;
  version integer := (p_payload->>'revision')::integer;
  result jsonb;
begin
  if actor is null or not private.people_chain_staff_consistent(p_org,actor) then
    raise exception 'Access denied' using errcode='42501';
  end if;

  if p_action='pending' then
    if not (private.has_staff_permission(p_org,'people.read')
      and private.has_staff_permission(p_org,'dream_team.application.read')
      and private.has_staff_permission(p_org,'dream_team.application.manage')) then
      raise exception 'Access denied' using errcode='42501';
    end if;
    return (select coalesce(jsonb_agg(to_jsonb(a) order by a.submitted_at,a.id),'[]') from (
      select id,first_name,last_name,email,phone,serving_area,submitted_at,revision
      from private.dream_team_applications where organization_id=p_org and person_id is null
      order by submitted_at,id limit 100
    ) a);
  end if;

  if not (private.person_permission(p_org,person,'people.read')
    and private.person_permission(p_org,person,'dream_team.application.read')) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  if p_action='list' then
    return (select coalesce(jsonb_agg(to_jsonb(a) order by a.submitted_at desc,a.id),'[]') from (
      select id,serving_area,status,submitted_at,revision,
        case when private.person_permission(p_org,person,'dream_team.application.restricted') then comments end as comments
      from private.dream_team_applications where organization_id=p_org and person_id=person
      order by submitted_at desc,id limit 100
    ) a);
  end if;

  if p_action='link' then
    if not (private.has_staff_permission(p_org,'people.read')
      and private.has_staff_permission(p_org,'dream_team.application.read')
      and private.has_staff_permission(p_org,'dream_team.application.manage')) then
      raise exception 'Access denied' using errcode='42501';
    end if;
    update private.dream_team_applications a
      set person_id=person,linked_at=now(),linked_by=actor,revision=a.revision+1
      where a.organization_id=p_org and a.id=application and a.person_id is null and a.revision=version
      returning jsonb_build_object('id',a.id,'person_id',a.person_id,'revision',a.revision) into result;
  elsif p_action='status' then
    if not private.person_permission(p_org,person,'dream_team.application.manage') then
      raise exception 'Access denied' using errcode='42501';
    end if;
    if coalesce(p_payload->>'status','') not in ('submitted','in_review','accepted','declined') then
      raise exception 'Invalid application status' using errcode='22023';
    end if;
    update private.dream_team_applications a
      set status=p_payload->>'status',status_changed_at=now(),status_changed_by=actor,revision=a.revision+1
      where a.organization_id=p_org and a.id=application and a.person_id=person and a.revision=version
      returning jsonb_build_object('id',a.id,'status',a.status,'revision',a.revision) into result;
  else
    raise exception 'Unknown application action' using errcode='22023';
  end if;

  if result is null then raise exception 'Application changed or is unavailable' using errcode='40001'; end if;
  return result;
end $$;

create function public.dream_team_applications_workspace(p_org uuid,p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$
  select private.dream_team_applications_workspace(p_org,p_action,p_payload)
$$;
revoke all on function private.dream_team_applications_workspace(uuid,text,jsonb),public.dream_team_applications_workspace(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.dream_team_applications_workspace(uuid,text,jsonb),public.dream_team_applications_workspace(uuid,text,jsonb) to authenticated;
