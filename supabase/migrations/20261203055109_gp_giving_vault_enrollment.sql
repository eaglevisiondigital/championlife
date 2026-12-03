-- Private rehearsal vault bindings are independent of existing payment methods.
create table private.gp_giving_vaults (
  organization_id uuid not null,
  person_id uuid not null,
  household_id uuid,
  vault_reference text not null check (vault_reference ~ '^[A-Za-z][A-Za-z0-9:_-]{7,255}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, person_id),
  unique (organization_id, vault_reference),
  foreign key (organization_id, person_id) references public.organization_people (organization_id, id),
  foreign key (organization_id, household_id) references public.households (organization_id, id)
);
create index gp_giving_vaults_household_idx
  on private.gp_giving_vaults (organization_id, household_id) where household_id is not null;
alter table private.gp_giving_vaults enable row level security;
revoke all on private.gp_giving_vaults from public, anon, authenticated, service_role;

-- A reviewed household wins. Otherwise use a sole active membership, or no household.
create function private.gp_giving_household(p_org uuid, p_person uuid, p_preferred uuid default null)
returns uuid language sql stable set search_path = '' as $$
  select coalesce(
    (array_agg(h.id) filter (where h.id = p_preferred))[1],
    case when count(*) = 1 then (array_agg(h.id))[1] end
  )
  from public.household_members m
  join public.households h on h.organization_id = m.organization_id and h.id = m.household_id
  where m.organization_id = p_org and m.person_id = p_person and m.active and h.status = 'active'
$$;

create function private.gp_giving_enrollment(p_action text, p_org uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := (p_payload->>'actor_id')::uuid;
  v_person uuid;
  v_household uuid;
  v_preferred_household uuid;
  v_bound_household uuid;
  v_setup_hash text := p_payload->>'setup_hash';
  v_request uuid := (p_payload->>'request_key')::uuid;
  v_vault text;
  v_setup private.gp_giving_sms_setup%rowtype;
begin
  if p_org is null or p_action is null or p_action not in ('lookup', 'prepare', 'complete') then
    raise exception 'Unsupported giving enrollment action' using errcode = '22023';
  end if;

  if p_action = 'lookup' then
    perform private.giving_payload(p_payload, array['actor_id', 'person_id']);
    if (v_actor is null) = ((p_payload->>'person_id') is null) then
      raise exception 'One giving identity is required' using errcode = '42501';
    end if;
    v_person := (p_payload->>'person_id')::uuid;
  else
    perform private.giving_payload(p_payload,
      case when p_action = 'prepare' then array['actor_id', 'setup_hash', 'request_key']
        else array['actor_id', 'setup_hash', 'request_key', 'person_id', 'vault_reference'] end);
    if (v_actor is null) = (v_setup_hash is null) or v_request is null then
      raise exception 'Giving enrollment unavailable' using errcode = '42501';
    end if;
  end if;

  if v_actor is not null and private.outreach_verified(v_actor) then
    select l.person_id, l.verified_household_id into v_person, v_preferred_household
    from private.giving_donor_account_links l
    where l.organization_id = p_org and l.user_id = v_actor and l.active
    for share;
  elsif v_setup_hash is not null then
    select * into v_setup from private.gp_giving_sms_setup
    where organization_id = p_org and token_hash = v_setup_hash;
    v_person := v_setup.person_id;
  end if;

  -- Serialize enrollment for the person before rechecking and consuming a setup link.
  if p_action = 'complete' then
    perform 1 from public.organization_people
    where organization_id = p_org and id = v_person for no key update;
  else
    perform 1 from public.organization_people where organization_id = p_org and id = v_person;
  end if;
  if v_person is null or not found or
    (p_action = 'complete' and v_person is distinct from (p_payload->>'person_id')::uuid) then
    raise exception 'Giving enrollment unavailable' using errcode = '42501';
  end if;

  if v_setup_hash is not null then
    if p_action = 'complete' then
      select * into v_setup from private.gp_giving_sms_setup
      where organization_id = p_org and token_hash = v_setup_hash for update;
    end if;
    if v_setup.person_id is distinct from v_person or v_setup.expires_at <= clock_timestamp()
      or (v_setup.consumed_at is not null and v_setup.request_key is distinct from v_request)
      or not exists (
        select 1 from public.organization_people where organization_id = p_org and id = v_person
          and private.gp_giving_phone_e164(phone) = v_setup.phone_e164
      )
      or exists (
        select 1 from public.organization_people where organization_id = p_org and id <> v_person
          and private.gp_giving_phone_e164(phone) = v_setup.phone_e164
      ) then
      raise exception 'Giving enrollment unavailable' using errcode = '42501';
    end if;
  end if;

  select vault_reference, household_id into v_vault, v_bound_household from private.gp_giving_vaults
  where organization_id = p_org and person_id = v_person;
  v_household := private.gp_giving_household(p_org, v_person, coalesce(v_preferred_household, v_bound_household));

  if p_action = 'lookup' then
    return jsonb_build_object('person_id', v_person, 'household_id', v_household, 'vault_reference', v_vault);
  end if;
  if p_action = 'prepare' then
    return jsonb_build_object('person_id', v_person, 'needs_preauthorization', v_vault is null);
  end if;

  if v_vault is null then
    insert into private.gp_giving_vaults (organization_id, person_id, household_id, vault_reference)
    values (p_org, v_person, v_household, p_payload->>'vault_reference');
  end if;
  if v_setup_hash is not null and v_setup.consumed_at is null then
    insert into private.gp_giving_sms_bindings (organization_id, person_id, phone_e164)
    values (p_org, v_person, v_setup.phone_e164)
    on conflict (organization_id, person_id)
    do update set phone_e164 = excluded.phone_e164, bound_at = now();

    update private.gp_giving_sms_setup
    set consumed_at = now(), request_key = v_request
    where organization_id = p_org and token_hash = v_setup_hash;
  end if;

  return jsonb_build_object('enrolled', true);
end
$$;

create function public.gp_giving_enrollment_service(p_action text, p_org uuid, p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.gp_giving_enrollment(p_action, p_org, p_payload)
$$;

revoke all on function private.gp_giving_household(uuid, uuid, uuid),
  private.gp_giving_enrollment(text, uuid, jsonb),
  public.gp_giving_enrollment_service(text, uuid, jsonb)
from public, anon, authenticated, service_role;
grant execute on function private.gp_giving_enrollment(text, uuid, jsonb),
  public.gp_giving_enrollment_service(text, uuid, jsonb) to service_role;
