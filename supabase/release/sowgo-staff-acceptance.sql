-- TEST only. Run by hand in champion-life-unified-outreach-acceptance.
-- A run binds one assigned coordinator, two synthetic participants and one test delivery address.
begin;
create table private.sowgo_test_runs (
  campaign_id uuid primary key references public.outreach_campaigns,
  staff_id uuid unique not null references auth.users,
  volunteer_id uuid unique not null references auth.users,
  student_id uuid unique not null references auth.users,
  inbox text not null check (inbox ~ '^[a-zA-Z0-9._+%-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]+$'),
  expires_at timestamptz not null,
  check (staff_id <> student_id and staff_id <> volunteer_id and student_id <> volunteer_id)
);
create table private.sowgo_invitations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references private.sowgo_test_runs,
  registration_id uuid unique not null references public.outreach_registrations,
  email_key text not null check (email_key = lower(btrim(email_key))),
  status text not null default 'pending' check (status in ('pending','sending','accepted','held')),
  provider_id uuid unique,
  created_at timestamptz not null default now(),
  unique(campaign_id,email_key)
);
alter table private.sowgo_test_runs enable row level security;
alter table private.sowgo_invitations enable row level security;
revoke all on private.sowgo_test_runs, private.sowgo_invitations from public, anon, authenticated;

create function private.sowgo_queue_invitation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.consent is true and new.source ~ '^test_sowgo_' then
    insert into private.sowgo_invitations(campaign_id,registration_id,email_key)
    select c.id,new.id,lower(btrim(new.email))
    from public.outreach_campaigns c
    join public.organizations org on org.id=c.organization_id and org.slug='sowgo'
    join public.organizations h on h.id=c.host_organization_id and h.kind='church'
    join private.sowgo_test_runs f on f.campaign_id=c.id and f.expires_at>now()
    join auth.users u on u.id=f.student_id and u.id=new.user_id and u.email=lower(btrim(new.email))
    where c.code=new.source and c.status='completed' and c.event_end<=now()
      and c.settings->'sowgo_invitation'='true'::jsonb
      and (c.settings->>'service_at')::timestamptz>now()
      and nullif(btrim(c.settings->>'service_address'),'') is not null
      and u.email like '%@example.test'
    on conflict(campaign_id,email_key) do nothing;
  end if;
  return new;
end $$;
revoke all on function private.sowgo_queue_invitation() from public,anon,authenticated;
create trigger sowgo_test_invitation after insert on public.outreach_registrations
for each row when (new.consent is true and new.source ~ '^test_sowgo_')
execute function private.sowgo_queue_invitation();

-- Lock one opted-in delivery. Ambiguous provider results stay held for review.
create function private.sowgo_claim_invitation(p_campaign uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare item jsonb;
begin
  select jsonb_build_object('id',q.id,'inbox',f.inbox,'first',r.first_name,
    'host',h.name,'address',c.settings->>'service_address','service',c.settings->>'service_at',
    'zone',c.timezone,'code',c.code)
  into item
  from private.sowgo_invitations q
  join private.sowgo_test_runs f on f.campaign_id=q.campaign_id and f.expires_at>now()
  join public.outreach_campaigns c on c.id=f.campaign_id
  join public.organizations h on h.id=c.host_organization_id and h.kind='church'
  join public.outreach_registrations r on r.id=q.registration_id and r.user_id=f.student_id
  where q.campaign_id=p_campaign and q.status='pending'
    and r.consent is true and lower(btrim(r.email))=q.email_key and r.source=c.code
    and c.code ~ '^test_sowgo_' and c.status='completed' and c.event_end<=now()
    and c.settings->'sowgo_invitation'='true'::jsonb and (c.settings->>'service_at')::timestamptz>now()
    and not exists (select 1 from public.outreach_registrations v
      where v.source=r.source and v.user_id=f.student_id and lower(btrim(v.email))=q.email_key
        and v.created_at>=r.created_at and v.consent is not true)
  order by q.created_at limit 1 for update of q skip locked;
  if item is not null then
    update private.sowgo_invitations set status='sending' where id=(item->>'id')::uuid;
  end if;
  return item;
end $$;
revoke all on function private.sowgo_claim_invitation(uuid) from public,anon,authenticated;

create or replace function private.sowgo_staff_outreach(p_campaign uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.outreach_campaigns;
  f private.sowgo_test_runs;
  v public.outreach_team_members;
  r public.outreach_registrations;
  t public.outreach_campaign_followups;
  course public.courses;
  person uuid;
  signup uuid;
  next_service timestamptz;
  lessons int;
  email_key text := lower(btrim(p_payload->>'email'));
  first text := btrim(p_payload->>'first_name');
  last_name_value text := btrim(p_payload->>'last_name');
begin
  select * into f from private.sowgo_test_runs where campaign_id=p_campaign
    and staff_id=auth.uid() and expires_at>now();
  if not found or not private.outreach_registration_can(p_campaign,'registration.manage')
     or not exists (select from public.outreach_campaign_assignments a
       where a.campaign_id=p_campaign and a.user_id=auth.uid() and a.active
       and a.effective_at<=now() and a.expires_at>now()
       and a.capabilities @> array['view','registration.view','registration.manage','team.manage','decision.manage','followup']) then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  select x.* into strict c from public.outreach_campaigns x
    join public.organizations o on o.id=x.organization_id and o.slug='sowgo'
    where x.id=p_campaign and x.code ~ '^test_sowgo_' and x.timezone='America/Chicago'
      and x.status='completed' and x.event_end<=now() for update of x;
  select * into strict course from public.courses where slug='getting-a-grip-on-the-basics';
  if p_action in ('register','volunteer') then
    if c.host_organization_id is null or coalesce(length(first),0) not between 1 and 100
       or coalesce(length(last_name_value),0) not between 1 and 100 or not exists (
         select from auth.users u where u.id=case when p_action='volunteer' then f.volunteer_id else f.student_id end
         and u.email=email_key and u.email like '%@example.test') then
      raise exception 'Check your test participant';
    end if;
  end if;
  if p_action='church' then
    next_service := (p_payload->>'service_at')::timestamp at time zone c.timezone;
    if c.host_organization_id is not null or coalesce(length(btrim(p_payload->>'address')),0) not between 1 and 250
       or next_service is null or not isfinite(next_service) or next_service<=now() then
      raise exception 'Check the address and next service';
    end if;
    insert into public.organizations(slug,name,kind)
      values ('sowgo-test-'||c.id,btrim(p_payload->>'name'),'church') returning id into person;
    update public.outreach_campaigns set host_organization_id=person, revision=revision+1,
      settings=settings||jsonb_build_object('service_at',next_service,'service_address',btrim(p_payload->>'address'),
                                          'sowgo_invitation',true)
      where id=c.id returning * into c;
  elsif p_action='volunteer' then
    insert into public.outreach_team_signups(campaign_id,organization_id,applicant_user_id,party_label)
      values (c.id,c.organization_id,f.volunteer_id,'TEST volunteer') returning id into signup;
    insert into public.outreach_team_members(campaign_id,signup_id,organization_id,primary_applicant,
      first_name,last_name,email,relationship,age,attending,volunteering,status)
      values(c.id,signup,c.organization_id,true,first,last_name_value,email_key,'self',25,true,true,'applied');
  elsif p_action not in ('read','register','lesson','followup') or p_action is null then
    raise exception 'Invalid action';
  end if;
  select m.* into v from public.outreach_team_members m
    join public.outreach_team_signups s on s.id=m.signup_id and s.applicant_user_id=f.volunteer_id
    where m.campaign_id=c.id and m.primary_applicant and m.volunteering;
  if p_action='register' then
    if v.id is null or p_payload->'consent' is distinct from 'true'::jsonb then
      raise exception 'Record the volunteer and verify consent first';
    end if;
    insert into public.outreach_registrations(source,first_name,last_name,email,phone,decision,consent,user_id)
      values(c.code,first,last_name_value,btrim(p_payload->>'email'),'',p_payload->>'decision',true,f.student_id);
    insert into public.course_enrollments(user_id,course_id) values(f.student_id,course.id)
      on conflict(user_id,course_id) do nothing;
  end if;
  select * into r from public.outreach_registrations
    where source=c.code and user_id=f.student_id and consent is true order by created_at,id limit 1;
  if r.id is not null then
    select id into strict person from public.outreach_campaign_registrants
      where campaign_id=c.id and legacy_registration_id=r.id;
    select * into t from public.outreach_campaign_followups
      where campaign_id=c.id and registrant_id=person and assigned_user_id=auth.uid() order by created_at limit 1;
    if p_action='register' and t.id is null then
      insert into public.outreach_campaign_followups(campaign_id,registrant_id,assigned_user_id,title,status)
        values (c.id,person,auth.uid(),'Check in after the first lesson','open') returning * into t;
    end if;
  end if;
  select count(*) into lessons from public.lesson_progress
    where user_id=f.student_id and course_id=course.id and status='completed';
  if p_action='lesson' then
    if r.id is null or (p_payload->>'lesson')::int is distinct from lessons+1 or lessons>=course.total_lessons then
      raise exception 'Check the next lesson';
    end if;
    lessons := lessons+1;
    insert into public.lesson_progress(user_id,course_id,lesson_number,status,completed_at)
      values(f.student_id,course.id,lessons,'completed',now());
    if lessons=course.total_lessons then
      update public.course_enrollments set completed_at=now() where user_id=f.student_id and course_id=course.id;
    end if;
  elsif p_action='followup' then
    if t.status is distinct from 'open' or lessons=0 or coalesce(length(btrim(p_payload->>'note')),0) not between 1 and 2000 then
      raise exception 'Check the lesson and outcome';
    end if;
    update public.outreach_campaign_followups set status='completed',note=btrim(p_payload->>'note'),
      updated_at=now(),revision=revision+1 where id=t.id returning * into t;
  end if;
  return jsonb_build_object(
    'host',(select jsonb_build_object('name',h.name,'address',c.settings->>'service_address',
      'service_at',c.settings->>'service_at') from public.organizations h where h.id=c.host_organization_id),
    'volunteer',case when v.id is not null then jsonb_build_object('first_name',v.first_name,'last_name',v.last_name,
      'email',v.email,'reference',upper(left(v.signup_id::text,8))) end,
    'decision',case when r.id is not null then jsonb_build_object('first_name',r.first_name,'last_name',r.last_name,
      'email',r.email,'decision',r.decision,'lessons',lessons,'total',course.total_lessons) end,
    'task',case when t.id is not null then jsonb_build_object('status',t.status,'note',t.note) end,
    'invitation',(select status from private.sowgo_invitations q where q.campaign_id=c.id and q.email_key=lower(btrim(r.email))));
end $$;
revoke all on function private.sowgo_staff_outreach(uuid,text,jsonb) from public,anon;
grant execute on function private.sowgo_staff_outreach(uuid,text,jsonb) to authenticated;
create or replace function public.sowgo_staff_outreach(p_campaign uuid,p_action text,p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.sowgo_staff_outreach(p_campaign,p_action,p_payload)
$$;
revoke all on function public.sowgo_staff_outreach(uuid,text,jsonb) from public,anon;
grant execute on function public.sowgo_staff_outreach(uuid,text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
