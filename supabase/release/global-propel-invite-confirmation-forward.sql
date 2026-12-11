begin;

create table private.global_propel_invite_confirmations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  recipient_email text not null,
  state text not null default 'awaiting_password'
    check (state in ('awaiting_password', 'ready', 'sending', 'sent', 'held', 'failed')),
  eligible_at timestamptz,
  next_attempt_at timestamptz,
  first_attempt_at timestamptz,
  attempts integer not null default 0,
  lease uuid,
  lease_until timestamptz,
  payload jsonb,
  provider_id uuid,
  sent_at timestamptz
);

create index global_propel_invite_confirmations_due
  on private.global_propel_invite_confirmations (next_attempt_at, eligible_at)
  where state in ('ready', 'sending');

alter table private.global_propel_invite_confirmations enable row level security;
revoke all on private.global_propel_invite_confirmations from public, anon, authenticated, service_role;

create function private.track_global_propel_invite_completion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.invited_at is null or new.email_confirmed_at is null or new.deleted_at is not null
    or coalesce(new.is_anonymous, false) or nullif(btrim(new.email), '') is null then
    return new;
  end if;

  if old.email_confirmed_at is null then
    -- GoTrue verifies the invite after writing a temporary password. Wait for
    -- the next password write, which is when the invitee chooses a password.
    insert into private.global_propel_invite_confirmations (user_id, recipient_email)
    values (new.id, lower(btrim(new.email)))
    on conflict (user_id) do nothing;
  elsif nullif(new.encrypted_password, '') is not null
    and new.encrypted_password is distinct from old.encrypted_password
    and new.email_confirmed_at = old.email_confirmed_at then
    update private.global_propel_invite_confirmations
    set state = 'ready', eligible_at = now(), next_attempt_at = now()
    where user_id = new.id and recipient_email = lower(btrim(new.email))
      and state = 'awaiting_password';
  end if;
  return new;
end;
$$;
revoke all on function private.track_global_propel_invite_completion() from public, anon, authenticated, service_role;

create trigger global_propel_invite_completion
-- GoTrue UpdatePassword writes confirmation_sent_at even when it is null.
-- Hash re-encryption during sign-in only writes encrypted_password/updated_at.
after update of email_confirmed_at, confirmation_sent_at on auth.users
for each row execute function private.track_global_propel_invite_completion();

create function private.global_propel_invite_access(p_user uuid)
returns jsonb language sql stable set search_path = '' as $$
  with campaign_grants as (
    select c.id, c.name,
      case when 'registration.view' = any(a.capabilities) then a.capabilities
        else array(select capability from unnest(a.capabilities) as capability
          where capability not in ('registration.manage', 'registration.export', 'checkin.manage')) end as capabilities
    from public.outreach_campaign_assignments a
    join public.outreach_campaigns c on c.id = a.campaign_id
    where a.user_id = p_user and a.active and a.effective_at <= now()
      and (a.expires_at is null or a.expires_at > now()) and 'view' = any(a.capabilities)
    union all
    select c.id, c.name, case when a.capability = 'manage'
      then array['view', 'registration.view', 'registration.manage', 'registration.export', 'checkin.manage']
      else array['view', 'registration.view'] end
    from public.outreach_campaign_admins a join public.outreach_campaigns c on c.organization_id = a.organization_id
    where a.user_id = p_user and a.active and a.effective_at <= now()
      and (a.expires_at is null or a.expires_at > now()) and private.staff_assignment_active(a.organization_id, p_user)
  ), campaigns as (
    select id, name, array_agg(distinct capability order by capability) as capabilities
    from campaign_grants cross join lateral unnest(capabilities) as capability
    group by id, name
  ), staff_grants as (
    select g.organization_id, g.permission, g.department_ids,
      array(select d.name from public.organization_departments d
        where d.organization_id = g.organization_id and d.id = any(g.department_ids) and d.active
        order by d.name, d.id) as departments
    from public.organization_staff_permissions g
    where g.user_id = p_user and g.revoked_at is null and g.effective_at <= now()
      and (g.expires_at is null or g.expires_at > now())
      and private.staff_assignment_active(g.organization_id, p_user)
  ), organizations as (
    select o.id, o.name, jsonb_agg(
      jsonb_build_object('key', g.permission, 'departments', g.departments)
      order by g.permission) as permissions
    from staff_grants g join public.organizations o on o.id = g.organization_id
    where g.department_ids is null or cardinality(g.departments) > 0
    group by o.id, o.name
  )
  select jsonb_build_object(
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'capabilities', capabilities)
      order by name, id) from campaigns), '[]'::jsonb),
    'organizations', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'permissions', permissions)
      order by name, id) from organizations), '[]'::jsonb)
  );
$$;
revoke all on function private.global_propel_invite_access(uuid) from public, anon, authenticated, service_role;

create function private.claim_global_propel_invite_confirmation(p_login_origin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  job private.global_propel_invite_confirmations;
  first_name text;
  invite_brand text;
  access_snapshot jsonb;
  snapshot jsonb;
begin
  if p_login_origin is null or p_login_origin !~ '^https://[a-z0-9][a-z0-9.-]{0,250}\.[a-z]{2,63}$' then
    raise exception 'Invalid login origin' using errcode = '22023';
  end if;

  -- Resend retains keys for 24 hours. Hold ambiguous, expired work instead of
  -- sending after that window. A fresh lease never changes the provider key.
  update private.global_propel_invite_confirmations
  set state = 'held', lease = null, lease_until = null, payload = null
  where state in ('ready', 'sending') and (lease_until is null or lease_until <= now())
    and (attempts >= 3 or first_attempt_at <= now() - interval '23 hours');

  select * into job from private.global_propel_invite_confirmations
  where state in ('ready', 'sending') and next_attempt_at <= now()
    and (lease_until is null or lease_until <= now())
  order by next_attempt_at, eligible_at, user_id limit 1 for update skip locked;
  if not found then return null; end if;

  select coalesce(
    (select nullif(btrim(p.first_name), '') from public.portal_account_links l
      join public.organization_people p on p.id = l.person_id and p.organization_id = l.organization_id
      where l.user_id = job.user_id and l.active
      order by l.organization_id, l.person_id limit 1),
    (select nullif(btrim(p.first_name), '') from public.organization_people p
      where p.user_id = job.user_id order by p.organization_id, p.id limit 1),
    (select nullif(btrim(p.first_name), '') from public.profiles p where p.user_id = job.user_id),
    case when jsonb_typeof(u.raw_user_meta_data->'first_name') = 'string'
      then nullif(btrim(u.raw_user_meta_data->>'first_name'), '') end),
    case u.raw_app_meta_data->>'gp_invite_brand'
      when 'champion-life' then 'champion-life'
      when 'sowgo' then 'sowgo'
    end
  into first_name, invite_brand from auth.users u
  where u.id = job.user_id and u.email_confirmed_at is not null and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
    and not coalesce(u.is_anonymous, false) and lower(btrim(u.email)) = job.recipient_email;
  if not found or (job.payload is not null and job.payload->>'login_origin' is distinct from p_login_origin) then
    update private.global_propel_invite_confirmations set state = 'held', payload = null,
      lease = null, lease_until = null where user_id = job.user_id;
    return null;
  end if;

  snapshot := job.payload;
  if snapshot is null then
    access_snapshot := private.global_propel_invite_access(job.user_id);
    -- Administrator-set app metadata controls the theme. For earlier Dashboard
    -- invites, derive it from effective campaign access.
    invite_brand := coalesce(invite_brand, case when jsonb_array_length(access_snapshot->'campaigns') > 0
      then 'sowgo' else 'champion-life' end);
    snapshot := access_snapshot || jsonb_build_object(
      'id', job.user_id, 'email', job.recipient_email, 'first_name', left(first_name, 100),
      'login_origin', p_login_origin, 'brand', invite_brand);
  end if;
  update private.global_propel_invite_confirmations
  set state = 'sending', attempts = attempts + 1, first_attempt_at = coalesce(first_attempt_at, now()),
    lease = gen_random_uuid(), lease_until = now() + interval '2 minutes', payload = snapshot
  where user_id = job.user_id returning * into job;
  return snapshot || jsonb_build_object('lease', job.lease);
end;
$$;
revoke all on function private.claim_global_propel_invite_confirmation(text) from public, anon, authenticated, service_role;

create function private.finish_global_propel_invite_confirmation(p_id uuid, p_lease uuid, p_state text, p_provider_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_state is null or p_state not in ('sent', 'retry', 'held', 'failed')
    or ((p_state = 'sent') <> (p_provider_id is not null)) then
    raise exception 'Invalid delivery result' using errcode = '22023';
  end if;
  update private.global_propel_invite_confirmations
  set state = case when p_state = 'retry' and attempts < 3 then 'ready'
      when p_state = 'retry' then 'held' else p_state end,
    lease = null, lease_until = null, next_attempt_at = now() + interval '2 minutes',
    payload = case when p_state = 'retry' and attempts < 3 then payload end,
    provider_id = p_provider_id, sent_at = case when p_state = 'sent' then now() end
  where user_id = p_id and lease = p_lease and state = 'sending';
  return found;
end;
$$;
revoke all on function private.finish_global_propel_invite_confirmation(uuid, uuid, text, uuid) from public, anon, authenticated, service_role;

create function public.global_propel_invite_confirmation_claim(p_login_origin text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.claim_global_propel_invite_confirmation(p_login_origin);
$$;
create function public.global_propel_invite_confirmation_finish(p_id uuid, p_lease uuid, p_state text, p_provider_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select private.finish_global_propel_invite_confirmation(p_id, p_lease, p_state, p_provider_id);
$$;
revoke all on function public.global_propel_invite_confirmation_claim(text),
  public.global_propel_invite_confirmation_finish(uuid, uuid, text, uuid) from public, anon, authenticated, service_role;
grant usage on schema private to service_role;
grant execute on function private.claim_global_propel_invite_confirmation(text),
  private.finish_global_propel_invite_confirmation(uuid, uuid, text, uuid),
  public.global_propel_invite_confirmation_claim(text),
  public.global_propel_invite_confirmation_finish(uuid, uuid, text, uuid) to service_role;

commit;
