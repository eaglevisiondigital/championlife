-- UNAPPLIED forward candidate. Generated with `supabase migration new
-- outreach_staff_access_v1` (20261202023643), then held outside historical SQL.
-- No subjects, grants, portal links, campaigns, mail or provider settings are seeded.
-- Existing owner/campaign paths stay intact. New organization-wide outreach
-- projection requires an independently reviewed, per-subject coordinator opt-in.
begin;
do $$declare r record; p pg_proc;begin
 if to_regclass('private.outreach_coordinator_grants') is not null or
    to_regprocedure('private.outreach_coordinator_now(uuid,uuid)') is not null or
    to_regprocedure('private.outreach_coordinator_access(uuid,text,jsonb)') is not null or
    to_regprocedure('public.outreach_coordinator_access(uuid,text,jsonb)') is not null then
  raise exception 'Outreach coordinator access already present or partial';
 end if;
 for r in select * from(values
  ('private.staff_assignment_active(uuid,uuid)','05149569926640f4d39bca2eda70169d','{postgres=X/postgres}'),
  ('private.has_staff_permission(uuid,text,uuid)','d9dd9b23e1eddefe8b0e6d863c149677','{postgres=X/postgres,authenticated=X/postgres}'),
  ('private.outreach_verified(uuid)','24578afbb6043b94775a556517b0ad45','{postgres=X/postgres}'),
  ('private.outreach_team_permission_now(uuid,text,uuid)','452afb890652820275bba50a2a4156d7','{postgres=X/postgres}'),
  ('private.outreach_volunteer_can(uuid)','45187a6ea07667ad4fcbed75b5f6f522','{postgres=X/postgres}'),
  ('private.outreach_team_can(uuid,text)','97e74a0873c8947a23ed058d78148da1','{postgres=X/postgres}'),
  ('private.outreach_admin(uuid,boolean)','2207e6880af32fa4b022837981cb6e93','{postgres=X/postgres}'),
  ('private.outreach_registration_can(uuid,text)','6aedc0813eab034a2751181d6b17480a','{postgres=X/postgres}'),
  ('private.outreach_registration_workspace(text,uuid,jsonb)','442aa8e7bb822de136f0126a93c02ba3','{postgres=X/postgres,authenticated=X/postgres}'),
  ('private.outreach_partner_workspace(uuid,text,jsonb)','9480520f1c1655d7712d94ce355c7c0f','{postgres=X/postgres,authenticated=X/postgres}'),
  ('private.outreach_team_workspace(text,uuid,jsonb)','52571205fafd007fa79653efce3527cc','{postgres=X/postgres,authenticated=X/postgres}')
 )v(signature,fingerprint,acl) loop
  select * into p from pg_proc where oid=to_regprocedure(r.signature);
  if p.oid is null or md5(pg_get_functiondef(p.oid)) is distinct from r.fingerprint or
     p.proacl::text is distinct from r.acl or p.proowner::regrole::text<>'postgres' then
   raise exception 'Outreach coordinator prerequisite drift: %',r.signature;
  end if;
 end loop;
 if not exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='banned_until') or
    not exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='deleted_at') then
  raise exception 'Outreach coordinator Auth state prerequisites missing';
 end if;
end $$;

create table private.outreach_coordinator_grants(
 organization_id uuid not null,
 user_id uuid not null,
 person_id uuid not null,
 active boolean not null,
 effective_at timestamptz not null,
 expires_at timestamptz,
 reason text not null check(length(btrim(reason)) between 10 and 500),
 revision integer not null default 1 check(revision>0),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,user_id),
 foreign key(organization_id,user_id) references public.organization_staff_directory(organization_id,user_id),
 foreign key(organization_id,person_id) references public.organization_people(organization_id,id),
 check(expires_at is null or expires_at>effective_at)
);
alter table private.outreach_coordinator_grants enable row level security;
revoke all on private.outreach_coordinator_grants from public,anon,authenticated,service_role;

create function private.outreach_coordinator_now(p_org uuid,p_user uuid)
returns boolean language sql volatile security definer set search_path='' as $$
 select private.staff_assignment_active(p_org,p_user) and exists(
  select 1 from private.outreach_coordinator_grants g
  join public.organization_staff_directory d on d.organization_id=g.organization_id and d.user_id=g.user_id and d.person_id=g.person_id
  join public.portal_account_links l on l.organization_id=g.organization_id and l.person_id=g.person_id and l.user_id=g.user_id and l.active
  join auth.users u on u.id=g.user_id
  where g.organization_id=p_org and g.user_id=p_user and g.active
   and g.effective_at<=clock_timestamp() and (g.expires_at is null or g.expires_at>clock_timestamp())
   and d.active and d.effective_at<=clock_timestamp() and (d.expires_at is null or d.expires_at>clock_timestamp())
   and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp()))
$$;
revoke all on function private.outreach_coordinator_now(uuid,uuid) from public,anon,authenticated,service_role;

create function private.outreach_coordinator_access(p_org uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); target uuid; person uuid; enabled boolean; starts timestamptz; ends timestamptz;
 old_row private.outreach_coordinator_grants; saved private.outreach_coordinator_grants;
 key text; actor_grant public.organization_staff_permissions; target_export boolean; linked_account jsonb;
begin
 if actor is null or p_org is null or p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>4000 then
  raise exception 'Signed-in identity and valid request required' using errcode='42501';
 end if;
 if p_action='context' then
  if p_payload<>'{}'::jsonb then raise exception 'Context is for the current account only' using errcode='22023';end if;
  return jsonb_build_object('organization_id',p_org,'coordinator_active',private.outreach_coordinator_now(p_org,actor),
   'can_volunteer_review',private.has_staff_permission(p_org,'staff.manage') or
    (private.outreach_coordinator_now(p_org,actor) and private.outreach_team_permission_now(p_org,'outreach.view') and private.outreach_team_permission_now(p_org,'outreach.manage')));
 end if;
 if p_action is null or p_action not in('get','set') or (p_payload-'user_id'-'active'-'revision'-'reason'-'effective_at'-'expires_at')<>'{}'::jsonb then
  raise exception 'Unsupported coordinator operation or field' using errcode='22023';
 end if;
 if not private.outreach_team_permission_now(p_org,'staff.manage') or not exists(
  select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=clock_timestamp())) then
  raise exception 'Current organization staff administrator required' using errcode='42501';
 end if;
 target:=(p_payload->>'user_id')::uuid;
 if target is null then raise exception 'Exact target account required' using errcode='22023';end if;
 -- Account metadata is available only through an already reviewed same-org
 -- portal link, never by searching arbitrary Auth identities or email addresses.
 select case when count(*)=1 then jsonb_agg(jsonb_build_object('email',u.email,'person_id',l.person_id,
  'verified',u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false),
  'available',u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false) and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())))->0 else null end
 into linked_account from public.portal_account_links l join auth.users u on u.id=l.user_id
 where l.organization_id=p_org and l.user_id=target and l.active;
 if p_action='get' then
  if (p_payload-'user_id')<>'{}'::jsonb then raise exception 'Unsupported lookup field' using errcode='22023';end if;
  select * into old_row from private.outreach_coordinator_grants where organization_id=p_org and user_id=target;
  return jsonb_build_object('user_id',target,'revision',coalesce(old_row.revision,0),'grant',case when old_row.user_id is null then null else to_jsonb(old_row) end,'account',linked_account);
 end if;
 if target=actor then raise exception 'Self coordinator access changes prohibited' using errcode='42501';end if;
 if jsonb_typeof(p_payload->'active') is distinct from 'boolean' or jsonb_typeof(p_payload->'revision') is distinct from 'number' or
    jsonb_typeof(p_payload->'reason') is distinct from 'string' then
  raise exception 'Boolean active state, numeric revision and text reason required' using errcode='22023';
 end if;
 enabled:=(p_payload->>'active')::boolean;
 if enabled is null or p_payload->>'revision' is null or (p_payload->>'revision')::integer<0 or
    length(btrim(coalesce(p_payload->>'reason',''))) not between 10 and 500 then
  raise exception 'Explicit active state, revision and review reason required' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text,0));
 -- Recheck the actual actor after serialization; never manufacture an actor.
 if not private.outreach_team_permission_now(p_org,'staff.manage') or not exists(
  select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=clock_timestamp())) then
  raise exception 'Current organization staff administrator required' using errcode='42501';
 end if;
 select * into old_row from private.outreach_coordinator_grants where organization_id=p_org and user_id=target for update;
 if coalesce(old_row.revision,0)<>(p_payload->>'revision')::integer then raise exception 'Coordinator access changed; reload' using errcode='40001';end if;
 if enabled then
  select d.person_id into person from public.organization_staff_directory d
   join public.portal_account_links l on l.organization_id=d.organization_id and l.person_id=d.person_id and l.user_id=d.user_id and l.active
   join auth.users u on u.id=d.user_id
   where d.organization_id=p_org and d.user_id=target and d.person_id is not null
    and private.staff_assignment_active(p_org,target) and d.active and d.effective_at<=clock_timestamp() and (d.expires_at is null or d.expires_at>clock_timestamp())
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false) and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp());
  if person is null then raise exception 'Current reviewed account link and active verified staff assignment required' using errcode='42501';end if;
  if old_row.person_id is not null and old_row.person_id<>person then raise exception 'Coordinator identity requires independent reconciliation' using errcode='42501';end if;
  if (select count(*) from public.organization_staff_permissions g where g.organization_id=p_org and g.user_id=target
    and g.permission in('outreach.view','outreach.manage') and g.department_ids is null and g.revoked_at is null
    and g.effective_at<=clock_timestamp() and (g.expires_at is null or g.expires_at>clock_timestamp()))<>2 then
   raise exception 'Explicit current organization-wide outreach view and manage grants required' using errcode='42501';
  end if;
  if not(p_payload?'effective_at' and p_payload?'expires_at') then raise exception 'Explicit coordinator dates required' using errcode='22023';end if;
  starts:=coalesce((p_payload->>'effective_at')::timestamptz,clock_timestamp());ends:=(p_payload->>'expires_at')::timestamptz;
  if (ends is not null and ends<=starts) or (p_payload->>'effective_at' is not null and starts<clock_timestamp()) then
   raise exception 'Choose current or future valid coordinator dates' using errcode='22023';
  end if;
  select exists(select 1 from public.organization_staff_permissions g where g.organization_id=p_org and g.user_id=target and g.permission='people.export'
   and g.department_ids is null and g.revoked_at is null and g.effective_at<=clock_timestamp() and (g.expires_at is null or g.expires_at>clock_timestamp())) into target_export;
  foreach key in array (array['staff.manage','outreach.view','outreach.manage']||case when target_export then array['people.export'] else '{}'::text[] end) loop
   if not private.outreach_team_permission_now(p_org,key) then raise exception 'Cannot authorize unowned coordinator capability' using errcode='42501';end if;
   select * into actor_grant from public.organization_staff_permissions g where g.organization_id=p_org and g.user_id=actor and g.permission=key;
   if starts<actor_grant.effective_at or (actor_grant.expires_at is not null and (ends is null or ends>actor_grant.expires_at)) then
    raise exception 'Coordinator dates exceed authorizer authority' using errcode='42501';
   end if;
  end loop;
  if exists(select 1 from public.organization_staff_directory d where d.organization_id=p_org and d.user_id in(actor,target)
    and d.expires_at is not null and (ends is null or ends>d.expires_at)) then
   raise exception 'Coordinator dates exceed current staff assignment' using errcode='42501';
  end if;
 else
  if old_row.user_id is null then raise exception 'No coordinator access to revoke' using errcode='22023';end if;
  -- Revocation remains possible after target ban, link loss, or grant expiry.
  person:=old_row.person_id;starts:=old_row.effective_at;ends:=old_row.expires_at;
 end if;
 insert into private.outreach_coordinator_grants(organization_id,user_id,person_id,active,effective_at,expires_at,reason,updated_by)
 values(p_org,target,person,enabled,starts,ends,btrim(p_payload->>'reason'),actor)
 on conflict(organization_id,user_id) do update set active=excluded.active,effective_at=excluded.effective_at,expires_at=excluded.expires_at,
  reason=excluded.reason,revision=outreach_coordinator_grants.revision+1,updated_by=actor,updated_at=clock_timestamp() returning * into saved;
 insert into public.organization_admin_events(organization_id,actor_user_id,subject_id,kind,before_state,after_state)
 values(p_org,actor,person,'staff_access',case when old_row.user_id is null then null else to_jsonb(old_row) end,
  to_jsonb(saved)||jsonb_build_object('operation','outreach_coordinator_access'));
 return jsonb_build_object('user_id',target,'revision',saved.revision,'grant',to_jsonb(saved),'account',linked_account);
end $$;
create function public.outreach_coordinator_access(p_org uuid,p_action text,p_payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$select private.outreach_coordinator_access(p_org,p_action,p_payload)$$;
revoke all on function private.outreach_coordinator_access(uuid,text,jsonb),public.outreach_coordinator_access(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.outreach_coordinator_access(uuid,text,jsonb),public.outreach_coordinator_access(uuid,text,jsonb) to authenticated;

create or replace function private.outreach_volunteer_can(c uuid)
returns boolean language sql volatile security definer set search_path='' as $$
 select private.outreach_verified(auth.uid()) and exists(select 1 from public.outreach_campaigns x where x.id=c and
  (private.has_staff_permission(x.organization_id,'staff.manage') or
   (private.outreach_coordinator_now(x.organization_id,auth.uid()) and
    private.outreach_team_permission_now(x.organization_id,'outreach.view') and private.outreach_team_permission_now(x.organization_id,'outreach.manage'))))
$$;

create or replace function private.outreach_team_can(c uuid,cap text)
returns boolean language sql volatile security definer set search_path='' as $$
 select cap in('team.view','team.manage','team.export','travel.view','travel.manage','travel.export')
 and private.outreach_verified(auth.uid()) and exists(select 1 from public.outreach_campaigns x where x.id=c and
 private.staff_assignment_active(x.organization_id,auth.uid()) and
 exists(select 1 from public.organization_staff_directory d where d.organization_id=x.organization_id and d.user_id=auth.uid() and d.active
  and d.effective_at<=clock_timestamp() and (d.expires_at is null or d.expires_at>clock_timestamp())) and
 (private.outreach_team_permission_now(x.organization_id,'staff.manage') or exists(
  select 1 from public.outreach_campaign_assignments a where a.campaign_id=c and a.user_id=auth.uid() and a.active
  and a.effective_at<=clock_timestamp() and (a.expires_at is null or a.expires_at>clock_timestamp())
  and 'view'=any(a.capabilities) and cap=any(a.capabilities)) or
  (private.outreach_coordinator_now(x.organization_id,auth.uid()) and private.outreach_team_permission_now(x.organization_id,'outreach.view') and
   (cap in('team.view','travel.view') or
    (private.outreach_team_permission_now(x.organization_id,'outreach.manage') and
     (cap in('team.manage','travel.manage') or private.outreach_team_permission_now(x.organization_id,'people.export')))))))
$$;

-- Campaign configuration is operational outreach authority. Permission
-- administration still has its unchanged independent staff.manage requirement.
create or replace function private.outreach_admin(p_org uuid,p_manage boolean default false)
returns boolean language sql volatile security definer set search_path='' as $$
 select private.staff_assignment_active(p_org,auth.uid()) and (
  exists(select 1 from public.outreach_campaign_admins a where a.organization_id=p_org and a.user_id=auth.uid() and a.active and a.effective_at<=now() and (a.expires_at is null or a.expires_at>now()) and (not p_manage or a.capability='manage'))
  or (private.outreach_coordinator_now(p_org,auth.uid()) and private.outreach_team_permission_now(p_org,'outreach.view') and
   (not p_manage or private.outreach_team_permission_now(p_org,'outreach.manage'))))
$$;

create or replace function private.outreach_registration_can(c uuid,cap text)
returns boolean language sql volatile security definer set search_path='' as $$
 select cap in ('registration.view','registration.manage','registration.export','checkin.manage') and private.outreach_verified(auth.uid()) and exists(select 1 from public.outreach_campaigns x where x.id=c and (
  (private.has_staff_permission(x.organization_id,'registrations.view') and (
   cap='registration.view' or (cap='registration.export' and private.has_staff_permission(x.organization_id,'people.export')) or
   (cap in ('registration.manage','checkin.manage') and private.has_staff_permission(x.organization_id,'registrations.manage'))))
  or (private.outreach_admin(x.organization_id,cap<>'registration.view') and
   (cap<>'registration.export' or private.outreach_team_permission_now(x.organization_id,'people.export') or exists(
    select 1 from public.outreach_campaign_admins a where a.organization_id=x.organization_id and a.user_id=auth.uid() and a.active
     and a.effective_at<=now() and (a.expires_at is null or a.expires_at>now()) and a.capability='manage')))
  or exists(select 1 from public.outreach_campaign_assignments a where a.campaign_id=c and a.user_id=auth.uid() and a.active and a.effective_at<=now() and (a.expires_at is null or a.expires_at>now()) and 'view'=any(a.capabilities) and 'registration.view'=any(a.capabilities) and cap=any(a.capabilities))))
$$;

-- The exact guarded function is retained, changing only its existing Minden
-- application-review presentation boolean; all operational/audit logic is kept.
do $$declare src text; needle text:='''application_review_allowed'',private.outreach_team_permission_now(org,''staff.manage'') and exists';
 replacement text:='''application_review_allowed'',(private.outreach_team_permission_now(org,''staff.manage'') or (private.outreach_coordinator_now(org,auth.uid()) and private.outreach_team_permission_now(org,''outreach.view'') and private.outreach_team_permission_now(org,''outreach.manage''))) and exists';
begin
 src:=pg_get_functiondef('private.outreach_team_workspace(text,uuid,jsonb)'::regprocedure);
 if (length(src)-length(replace(src,needle,'')))/length(needle)<>1 then raise exception 'Team application-review context drift';end if;
 execute replace(src,needle,replacement);
end $$;
commit;
