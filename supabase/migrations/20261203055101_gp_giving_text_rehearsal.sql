-- Private SMS rehearsal records. Only the service-role fake ingress can issue challenges.
create table private.gp_giving_sms_setup (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  organization_id uuid not null,
  person_id uuid not null,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  request_key uuid,
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  check ((consumed_at is null) = (request_key is null))
);

create table private.gp_giving_sms_bindings (
  organization_id uuid not null,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  person_id uuid not null,
  bound_at timestamptz not null default now(),
  primary key (organization_id,phone_e164),
  unique (organization_id,person_id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id)
);

create table private.gp_giving_sms_events (
  organization_id uuid not null references public.organizations(id),
  message_id text not null check (message_id ~ '^[A-Za-z0-9:_-]{1,96}$'),
  request_id uuid not null default gen_random_uuid() unique,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  command text not null check (command in ('usage','give','amount')),
  amount_minor integer,
  action text not null check (action in ('usage','amount','setup','charge','unavailable')),
  person_id uuid,
  household_id uuid,
  fund_id uuid,
  setup_hash text references private.gp_giving_sms_setup(token_hash),
  created_at timestamptz not null default now(),
  primary key (organization_id,message_id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  foreign key (organization_id,household_id) references public.households(organization_id,id),
  foreign key (organization_id,fund_id) references public.giving_funds(organization_id,id),
  check ((command = 'amount' and amount_minor between 1 and 99999999 and amount_minor is not null)
      or (command <> 'amount' and amount_minor is null)),
  check ((action = 'setup') = (setup_hash is not null)),
  check ((action = 'charge') = (fund_id is not null))
);

alter table private.gp_giving_sms_setup enable row level security;
alter table private.gp_giving_sms_bindings enable row level security;
alter table private.gp_giving_sms_events enable row level security;
revoke all on private.gp_giving_sms_setup,private.gp_giving_sms_bindings,private.gp_giving_sms_events from public,anon,authenticated;
grant select,insert,update on private.gp_giving_sms_setup,private.gp_giving_sms_bindings to service_role;
grant select,insert on private.gp_giving_sms_events to service_role;

create function private.gp_giving_phone_e164(p_phone text) returns text
language sql immutable strict set search_path='' as $$
  with normalized as (select regexp_replace(btrim(p_phone),'[ .()-]','','g') as phone)
  select case
    when phone ~ '^\+[1-9][0-9]{7,14}$' then phone
    when phone ~ '^[2-9][0-9]{9}$' then '+1' || phone
    when phone ~ '^1[2-9][0-9]{9}$' then '+' || phone
  end
  from normalized
$$;
revoke all on function private.gp_giving_phone_e164(text) from public,anon,authenticated;
grant execute on function private.gp_giving_phone_e164(text) to service_role;

create function public.gp_giving_text_begin(
  p_org uuid, p_message_id text, p_phone text, p_command text,
  p_amount integer, p_fund uuid, p_setup_hash text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  event private.gp_giving_sms_events;
  person uuid;
  household uuid;
  matches integer;
  action text;
  enrollment jsonb;
  vault text;
  receipt_email text;
  active_setup boolean;
begin
  if p_org is null or p_message_id is null or p_message_id !~ '^[A-Za-z0-9:_-]{1,96}$'
    or p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$'
    or p_command is null or p_command not in ('usage','give','amount')
    or (p_command='amount' and (p_amount is null or p_amount not between 1 and 99999999))
    or (p_command<>'amount' and p_amount is not null)
    or p_fund is null or p_setup_hash is null or p_setup_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rehearsal text event' using errcode='22023';
  end if;

  -- An ingress replay preserves its original intent even if a vault was enrolled since.
  perform pg_advisory_xact_lock(hashtextextended('gp-giving-sms:' || p_org::text || ':' || p_message_id,0));
  select * into event from private.gp_giving_sms_events where organization_id=p_org and message_id=p_message_id;
  if found then
    if (event.phone_e164,event.command,event.amount_minor)
      is distinct from (p_phone,p_command,p_amount) then
      raise exception 'Message ID already used' using errcode='23505';
    end if;
  else
    action:='usage';
    if p_command<>'usage' then
      select count(*),min(p.id::text)::uuid
        into matches,person
        from public.organization_people p
        where p.organization_id=p_org and p.phone is not null and private.gp_giving_phone_e164(p.phone)=p_phone;
      if matches<>1 then
        action:='unavailable';
        person:=null;
      else
        if exists (
          select 1 from private.gp_giving_sms_bindings b
          where b.organization_id=p_org and b.phone_e164=p_phone and b.person_id=person
        ) then
          enrollment:=public.gp_giving_enrollment_service('lookup',p_org,jsonb_build_object('person_id',person));
          vault:=enrollment->>'vault_reference';
          household:=(enrollment->>'household_id')::uuid;
        end if;
        if vault is null then
          action:='setup';
          insert into private.gp_giving_sms_setup(token_hash,organization_id,person_id,phone_e164,expires_at)
          values (p_setup_hash,p_org,person,p_phone,clock_timestamp()+interval '15 minutes');
        elsif p_command='give' then
          action:='amount';
        else
          action:='charge';
        end if;
      end if;
    end if;
    insert into private.gp_giving_sms_events(
      organization_id,message_id,phone_e164,command,amount_minor,action,person_id,household_id,fund_id,setup_hash
    ) values (
      p_org,p_message_id,p_phone,p_command,p_amount,action,person,household,
      case when action='charge' then p_fund end,case when action='setup' then p_setup_hash end
    ) returning * into event;
  end if;

  case event.action
    when 'setup' then
      select exists(
        select 1 from private.gp_giving_sms_setup s
        where s.token_hash=event.setup_hash and s.token_hash=p_setup_hash
          and s.consumed_at is null and s.expires_at>clock_timestamp()
      ) into active_setup;
      if not active_setup then
        return jsonb_build_object('kind','setup_inactive','requestId',event.request_id);
      end if;
    when 'charge' then
      -- Recheck the current binding and authoritative phone before acting on any replay.
      select btrim(p.email) into receipt_email
        from private.gp_giving_sms_bindings b
        join public.organization_people p on p.organization_id=b.organization_id and p.id=b.person_id
        where b.organization_id=p_org and b.phone_e164=p_phone and b.person_id=event.person_id
          and private.gp_giving_phone_e164(p.phone)=p_phone
          and not exists (
            select 1 from public.organization_people other
            where other.organization_id=p_org and other.id<>p.id
              and other.phone is not null and private.gp_giving_phone_e164(other.phone)=p_phone
          );
      enrollment:=public.gp_giving_enrollment_service('lookup',p_org,jsonb_build_object('person_id',event.person_id));
      vault:=enrollment->>'vault_reference';
      if vault is null or receipt_email is null or receipt_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
        return jsonb_build_object('kind','unavailable','requestId',event.request_id);
      end if;
      return jsonb_build_object(
        'kind','charge','requestId',event.request_id,'personId',event.person_id,'householdId',event.household_id,
        'fundId',event.fund_id,'amountCents',event.amount_minor,'vaultReference',vault,'email',receipt_email
      );
    else
      null;
  end case;
  return jsonb_build_object('kind',event.action,'requestId',event.request_id);
end
$$;
revoke all on function public.gp_giving_text_begin(uuid,text,text,text,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.gp_giving_text_begin(uuid,text,text,text,integer,uuid,text) to service_role;
