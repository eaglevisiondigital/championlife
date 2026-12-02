-- Additive candidate: future volunteer applications -> approved organizational coordinator.
-- No routes, historical enqueue, staff grant, applicant-mail rewrite, scheduler or activation.
-- Apply only after checking the current hosted contract; this is not historical migration replay.
begin;

do $$begin
 if to_regclass('public.outreach_volunteer_applications') is null or
    to_regclass('private.outreach_volunteer_mail') is null then
  raise exception 'Current volunteer application/receipt contract required';
 end if;
 if not exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='banned_until') or
    not exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='deleted_at') then
  raise exception 'Current Auth account-status contract required';
 end if;
 -- Source hashes independently read from the active production functions on
 -- 2026-12-02 and reproduced against the applied operational SQL in local tests.
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('private.outreach_volunteer_gateway(jsonb,text)')) is distinct from '0b210042a2b7852b0345fb73f458dab9' or
    (select md5(prosrc) from pg_proc where oid=to_regprocedure('private.outreach_volunteer_delivery(text,uuid,uuid,jsonb)')) is distinct from 'fb350925924675be2edec04e479ca42c' then
  raise exception 'Volunteer intake/applicant receipt contract drift; reconcile before installation';
 end if;
end $$;

create table private.outreach_volunteer_coordinator_runtime (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 invoke_digest text check(invoke_digest ~ '^[a-f0-9]{64}$'),
 project_url text check(project_url ~ '^https://[a-z0-9]{20}\.supabase\.co$'),
 check(not enabled or (invoke_digest is not null and project_url is not null))
);
insert into private.outreach_volunteer_coordinator_runtime(singleton) values(true);

create table private.outreach_volunteer_coordinator_routes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 recipient_user_id uuid not null references auth.users(id),
 recipient_email text not null check(recipient_email=lower(btrim(recipient_email)) and length(recipient_email)<=254 and recipient_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 approval_reference text not null check(length(btrim(approval_reference)) between 10 and 1000),
 recorded_by_database_role text not null default current_user,
 created_at timestamptz not null default clock_timestamp(),
 enabled boolean not null default false
);
create unique index outreach_volunteer_coordinator_active_user on private.outreach_volunteer_coordinator_routes(organization_id,recipient_user_id) where enabled;
create unique index outreach_volunteer_coordinator_active_email on private.outreach_volunteer_coordinator_routes(organization_id,recipient_email) where enabled;

-- Routing is independently authorized by the operator's recorded instruction. It does
-- not create, imply or wait for staff-management/application access permissions.
create function private.outreach_volunteer_coordinator_recipient(p_user uuid,p_email text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user
  and lower(btrim(u.email))=p_email and u.email_confirmed_at is not null
  and not coalesce(u.is_anonymous,false) and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<=statement_timestamp()))
$$;
create function private.outreach_volunteer_coordinator_route_guard() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if tg_op='DELETE' then raise exception 'Coordinator routing evidence is retained';end if;
 if tg_op='UPDATE' and row(new.id,new.organization_id,new.recipient_user_id,new.recipient_email,new.approval_reference,new.recorded_by_database_role,new.created_at)
  is distinct from row(old.id,old.organization_id,old.recipient_user_id,old.recipient_email,old.approval_reference,old.recorded_by_database_role,old.created_at) then
  raise exception 'Coordinator routing identity and approval are immutable';
 end if;
 if tg_op='INSERT' then
  new.created_at:=clock_timestamp();new.recorded_by_database_role:=session_user;
 end if;
 if new.enabled and not private.outreach_volunteer_coordinator_recipient(new.recipient_user_id,new.recipient_email) then
  raise exception 'Route requires exact current verified Auth email';
 end if;
 return new;
end $$;
create trigger outreach_volunteer_coordinator_route_guard before insert or update or delete on private.outreach_volunteer_coordinator_routes
for each row execute function private.outreach_volunteer_coordinator_route_guard();

create table private.outreach_volunteer_coordinator_outbox (
 id uuid primary key,
 application_id uuid not null references public.outreach_volunteer_applications(id),
 organization_id uuid not null references public.organizations(id),
 route_id uuid not null references private.outreach_volunteer_coordinator_routes(id),
 recipient_user_id uuid not null references auth.users(id),
 recipient_email text not null,
 application_snapshot jsonb not null,
 payload_json text not null check(octet_length(payload_json)<=50000),
 payload_digest text not null check(payload_digest ~ '^[a-f0-9]{64}$'),
 provider_key text not null unique,
 state text not null default 'pending' check(state in ('pending','leased','sending','retry','accepted','failed','held','cancelled')),
 attempts integer not null default 0 check(attempts between 0 and 12),
 first_attempt_at timestamptz,
 next_attempt_at timestamptz not null default clock_timestamp(),
 lease uuid, leased_until timestamptz, attempt_id uuid,
 provider_id uuid unique, accepted_at timestamptz,
 last_code text,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 unique(application_id,recipient_user_id),
 check(provider_key='outreach-volunteer-coordinator-v1/'||id::text),
 check((state='accepted')=(provider_id is not null and accepted_at is not null))
);
create index outreach_volunteer_coordinator_due on private.outreach_volunteer_coordinator_outbox(next_attempt_at,created_at)
where state in ('pending','leased','sending','retry');
create table private.outreach_volunteer_coordinator_attempts (
 id uuid primary key,
 outbox_id uuid not null references private.outreach_volunteer_coordinator_outbox(id),
 lease uuid not null, attempt_number integer not null,
 payload_digest text not null, provider_key text not null,
 started_at timestamptz not null default clock_timestamp(),
 finished_at timestamptz, result text, provider_id uuid,
 unique(outbox_id,attempt_number)
);
create function private.outreach_volunteer_coordinator_frozen() returns trigger language plpgsql set search_path='' as $$begin
 if tg_op='DELETE' then raise exception 'Coordinator deduplication evidence is retained';end if;
 if row(new.id,new.application_id,new.organization_id,new.route_id,new.recipient_user_id,new.recipient_email,new.application_snapshot,new.payload_json,new.payload_digest,new.provider_key,new.created_at)
  is distinct from row(old.id,old.application_id,old.organization_id,old.route_id,old.recipient_user_id,old.recipient_email,old.application_snapshot,old.payload_json,old.payload_digest,old.provider_key,old.created_at) then
  raise exception 'Coordinator notification payload is immutable';
 end if;
 if old.first_attempt_at is not null and new.first_attempt_at is distinct from old.first_attempt_at then
  raise exception 'Coordinator idempotency window is immutable';
 end if;
 if old.state in ('accepted','failed','held','cancelled') and new is distinct from old then
  raise exception 'Terminal coordinator notification is immutable';
 end if;
 return new;
end $$;
create trigger outreach_volunteer_coordinator_frozen before update or delete on private.outreach_volunteer_coordinator_outbox
for each row execute function private.outreach_volunteer_coordinator_frozen();

create function private.outreach_volunteer_coordinator_enqueue() returns trigger language plpgsql security definer set search_path='' as $$
declare r private.outreach_volunteer_coordinator_routes; c public.outreach_campaigns; notice uuid; snapshot jsonb; body text; payload text; event_date date;
begin
 if not (select enabled from private.outreach_volunteer_coordinator_runtime where singleton) then return new;end if;
 select * into strict c from public.outreach_campaigns where id=new.campaign_id and organization_id=new.organization_id;
 select s.event_date into event_date from public.outreach_volunteer_settings s where s.campaign_id=new.campaign_id;
 -- This INSERT trigger is the sole producer. Duplicate requests, review updates,
 -- applicant confirmation retries and route activation never enqueue historical rows.
 for r in select * from private.outreach_volunteer_coordinator_routes where organization_id=new.organization_id and enabled loop
  notice:=gen_random_uuid();
  snapshot:=jsonb_build_object('version',1,'reference',new.reference,'submitted_at',new.submitted_at,
   'campaign_id',c.id,'campaign_code',c.code,'campaign_name',c.name,'event_date',event_date,
   'city',c.city,'state_province',c.state_province,'country',c.country,'status_at_submission',new.status,
   'answers',new.request_snapshot);
  body:='A new volunteer application was received.'||E'\n\n'||
   'Campaign: '||c.name||E'\n'||'Campaign code: '||c.code||E'\n'||
   'Event date: '||coalesce(event_date::text,'Not specified')||E'\n'||
   'Location: '||concat_ws(', ',c.city,c.state_province,c.country)||E'\n'||
   'Application reference: '||new.reference||E'\n'||
   'Submitted (UTC): '||to_char(new.submitted_at at time zone 'UTC','YYYY-MM-DD HH24:MI:SS')||' UTC'||E'\n'||
   'Status at submission: '||new.status||E'\n\n'||
   'First name: '||new.first_name||E'\n'||'Last name: '||new.last_name||E'\n'||
   'Email: '||new.email||E'\n'||'Phone: '||coalesce(nullif(new.phone,''),'Not provided')||E'\n'||
   'Would like to attend the outreach: '||coalesce(new.attendance,'Not answered')||E'\n'||
   'Experience driving an RV or Big Rig: '||coalesce(new.rv_experience,'Not answered')||E'\n'||
   'Travel choice: '||case new.travel_choice when 'ride_with_team' then 'I would like to ride with the team' when 'drive_self' then 'I will be driving myself' else 'Not answered' end||E'\n'||
   'Passenger names: '||coalesce(nullif(new.passenger_names,''),'Not provided')||E'\n\n'||
   'Additional information:'||E'\n'||coalesce(nullif(new.additional_information,''),'Not provided')||E'\n\n'||
   'Review applications after signing in: https://championlifefwb.com/staff-outreach-volunteers.html'||E'\n'||
   'This receipt does not approve team membership or a vehicle assignment.';
  payload:=jsonb_build_object('from','SOWGO Outreach <outreach@auth.championlifefwb.com>',
   'to',jsonb_build_array(r.recipient_email),
   'subject','New volunteer application: '||regexp_replace(c.name,E'[\r\n]+',' ','g')||' — '||new.reference,
   'text',body,'tags',jsonb_build_array(jsonb_build_object('name','notice_id','value',notice::text),jsonb_build_object('name','kind','value','volunteer_coordinator_v1')))::text;
  insert into private.outreach_volunteer_coordinator_outbox(id,application_id,organization_id,route_id,recipient_user_id,recipient_email,application_snapshot,payload_json,payload_digest,provider_key)
  values(notice,new.id,new.organization_id,r.id,r.recipient_user_id,r.recipient_email,snapshot,payload,encode(sha256(convert_to(payload,'UTF8')),'hex'),'outreach-volunteer-coordinator-v1/'||notice::text);
 end loop;
 return new;
end $$;
create trigger outreach_volunteer_coordinator_enqueue after insert on public.outreach_volunteer_applications
for each row execute function private.outreach_volunteer_coordinator_enqueue();

create function private.outreach_volunteer_coordinator_delivery(p_action text,p_id uuid default null,p_lease uuid default null,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare m private.outreach_volunteer_coordinator_outbox; r private.outreach_volunteer_coordinator_routes; stamp timestamptz:=clock_timestamp(); result_state text; code text; delay_seconds integer; requested_application uuid;
begin
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>2000 then raise exception 'Invalid coordinator worker input';end if;
 if p_action='authorize' then
  if p_id is not null or p_lease is not null or p_data->>'digest' is null or p_data->>'digest'!~'^[a-f0-9]{64}$' or
   p_data->>'project_url' is null or p_data->>'project_url'!~'^https://[a-z0-9]{20}\.supabase\.co$' or
   exists(select 1 from jsonb_object_keys(p_data) k where k<>all(array['digest','project_url'])) then raise exception 'Invalid coordinator authorization envelope';end if;
  return jsonb_build_object('authorized',exists(select 1 from private.outreach_volunteer_coordinator_runtime
   where singleton and enabled and invoke_digest=p_data->>'digest' and project_url=p_data->>'project_url'));
 end if;
 if p_action='claim' then
  if p_id is not null or p_lease is not null or exists(select 1 from jsonb_object_keys(p_data) k where k<>'application_id') then raise exception 'Invalid claim envelope';end if;
  if not (select enabled from private.outreach_volunteer_coordinator_runtime where singleton) then return jsonb_build_object('state','disabled');end if;
  requested_application:=(p_data->>'application_id')::uuid;
  select * into m from private.outreach_volunteer_coordinator_outbox
   where state in ('pending','retry','leased','sending') and next_attempt_at<=stamp
    and (leased_until is null or leased_until<=stamp)
    and (requested_application is null or application_id=requested_application)
   order by next_attempt_at,created_at,id for update skip locked limit 1;
  if not found then return jsonb_build_object('state','empty');end if;
  select * into strict r from private.outreach_volunteer_coordinator_routes where id=m.route_id for share;
  stamp:=clock_timestamp();
  if not (select enabled from private.outreach_volunteer_coordinator_runtime where singleton) then return jsonb_build_object('state','disabled');end if;
  if not r.enabled or not private.outreach_volunteer_coordinator_recipient(r.recipient_user_id,r.recipient_email) then
   update private.outreach_volunteer_coordinator_outbox set state='cancelled',leased_until=null,last_code='recipient_no_longer_authorized',updated_at=stamp where id=m.id;
   return jsonb_build_object('state','cancelled');
  end if;
  if m.attempts>=12 or m.first_attempt_at<=stamp-interval '23 hours' then
   update private.outreach_volunteer_coordinator_outbox set state='held',leased_until=null,last_code='retry_window_exhausted',updated_at=stamp where id=m.id;
   return jsonb_build_object('state','held');
  end if;
  update private.outreach_volunteer_coordinator_outbox set state='leased',lease=gen_random_uuid(),leased_until=stamp+interval '2 minutes',updated_at=stamp where id=m.id returning * into m;
  return jsonb_build_object('state','leased','id',m.id,'lease',m.lease,'key',m.provider_key,'digest',m.payload_digest);
 end if;
 if p_id is null or p_lease is null then raise exception 'Coordinator lease required';end if;
 select * into strict m from private.outreach_volunteer_coordinator_outbox where id=p_id for update;
 stamp:=clock_timestamp();
 if m.lease is distinct from p_lease then raise exception 'Stale coordinator lease';end if;
 if p_action='start' then
  if p_data<>'{}'::jsonb or m.state<>'leased' then raise exception 'Stale coordinator start';end if;
  select * into strict r from private.outreach_volunteer_coordinator_routes where id=m.route_id for share;
  stamp:=clock_timestamp();
  if m.leased_until<=stamp then raise exception 'Stale coordinator start';end if;
  if not (select enabled from private.outreach_volunteer_coordinator_runtime where singleton) then
   update private.outreach_volunteer_coordinator_outbox set state='retry',leased_until=null,updated_at=stamp where id=m.id;
   return jsonb_build_object('state','disabled');
  end if;
  if not r.enabled or not private.outreach_volunteer_coordinator_recipient(r.recipient_user_id,r.recipient_email) then
   update private.outreach_volunteer_coordinator_outbox set state='cancelled',leased_until=null,last_code='recipient_no_longer_authorized',updated_at=stamp where id=m.id;
   return jsonb_build_object('state','cancelled');
  end if;
  if m.attempts>=12 or m.first_attempt_at<=stamp-interval '23 hours' then
   update private.outreach_volunteer_coordinator_outbox set state='held',leased_until=null,last_code='retry_window_exhausted',updated_at=stamp where id=m.id;
   return jsonb_build_object('state','held');
  end if;
  update private.outreach_volunteer_coordinator_outbox set state='sending',attempts=attempts+1,first_attempt_at=coalesce(first_attempt_at,stamp),attempt_id=gen_random_uuid(),leased_until=stamp+interval '2 minutes',updated_at=stamp where id=m.id returning * into m;
  insert into private.outreach_volunteer_coordinator_attempts(id,outbox_id,lease,attempt_number,payload_digest,provider_key,started_at)
  values(m.attempt_id,m.id,m.lease,m.attempts,m.payload_digest,m.provider_key,stamp);
  return jsonb_build_object('state','sending','attempt_id',m.attempt_id,'payload_json',m.payload_json,'digest',m.payload_digest,'key',m.provider_key);
 elsif p_action='result' then
  if m.state<>'sending' or m.attempt_id is distinct from (p_data->>'attempt_id')::uuid then raise exception 'Stale coordinator result';end if;
  if exists(select 1 from jsonb_object_keys(p_data) k where k<>all(array['attempt_id','state','provider_id','code','retry_after'])) then raise exception 'Invalid result envelope';end if;
  result_state:=p_data->>'state';code:=p_data->>'code';
  if result_state is null or result_state not in ('accepted','retry','failed','held') or coalesce(code,'')!~'^[a-z0-9_]{0,80}$' then raise exception 'Invalid coordinator result';end if;
  if result_state='accepted' and (p_data->>'provider_id') is null then raise exception 'Provider receipt required';end if;
  if result_state<>'accepted' and p_data ? 'provider_id' then raise exception 'Unconfirmed provider receipt';end if;
  if result_state='retry' and (m.attempts>=12 or m.first_attempt_at<=stamp-interval '23 hours') then result_state:='held';code:='retry_window_exhausted';end if;
  delay_seconds:=greatest(60,least(3600,coalesce((p_data->>'retry_after')::integer,0)),least(1800,(60*power(2,m.attempts-1))::integer));
  update private.outreach_volunteer_coordinator_attempts set finished_at=stamp,result=result_state,provider_id=(p_data->>'provider_id')::uuid where id=m.attempt_id;
  update private.outreach_volunteer_coordinator_outbox set state=result_state,provider_id=(p_data->>'provider_id')::uuid,
   accepted_at=case when result_state='accepted' then stamp end,leased_until=null,
   next_attempt_at=stamp+make_interval(secs=>delay_seconds),last_code=code,updated_at=stamp where id=m.id;
  return jsonb_build_object('state',result_state);
 end if;
 raise exception 'Unknown coordinator worker action';
end $$;
create function public.outreach_volunteer_coordinator_delivery(p_action text,p_id uuid default null,p_lease uuid default null,p_data jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$select private.outreach_volunteer_coordinator_delivery(p_action,p_id,p_lease,p_data)$$;

alter table private.outreach_volunteer_coordinator_runtime enable row level security;
alter table private.outreach_volunteer_coordinator_routes enable row level security;
alter table private.outreach_volunteer_coordinator_outbox enable row level security;
alter table private.outreach_volunteer_coordinator_attempts enable row level security;
revoke all on private.outreach_volunteer_coordinator_runtime,private.outreach_volunteer_coordinator_routes,private.outreach_volunteer_coordinator_outbox,private.outreach_volunteer_coordinator_attempts from public,anon,authenticated,service_role;
do $$declare f regprocedure;begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('public','private') and p.proname like 'outreach_volunteer_coordinator_%' loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
end $$;
grant execute on function public.outreach_volunteer_coordinator_delivery(text,uuid,uuid,jsonb),private.outreach_volunteer_coordinator_delivery(text,uuid,uuid,jsonb) to service_role;
commit;
