-- Apply only in a preview with the canonical Giving ledger and People serving foundation.
-- This adds read authority only. Fund configuration and payment routing are independent.
begin;

create table private.youth_giving_view_grants (
  organization_id uuid not null,
  user_id uuid not null references auth.users(id),
  person_id uuid not null,
  fund_id uuid not null,
  approval_reference text not null check (length(btrim(approval_reference)) between 10 and 500),
  granted_at timestamptz not null default now(),
  expires_at timestamptz check (expires_at > granted_at),
  revoked_at timestamptz check (revoked_at >= granted_at),
  primary key (organization_id, user_id, fund_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  foreign key (organization_id, fund_id) references public.giving_funds(organization_id, id)
);

alter table private.youth_giving_view_grants enable row level security;
revoke all on private.youth_giving_view_grants from public, anon, authenticated, service_role;

-- This is also the operator's effective-grant readback. A legacy directory
-- row without a Person cannot match the explicit grant's Person ID.
create function private.youth_giving_scope(p_org uuid, p_user uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.fund_id
  from private.youth_giving_view_grants g
  join public.organization_staff_directory d
    on (d.organization_id, d.user_id, d.person_id) = (g.organization_id, g.user_id, g.person_id)
  join public.giving_funds f on (f.organization_id, f.id) = (g.organization_id, g.fund_id)
  join auth.users u on u.id = g.user_id
  where g.organization_id = p_org and g.user_id = p_user and f.code = 'youth'
    and g.granted_at <= now() and g.revoked_at is null
    and (g.expires_at is null or g.expires_at > now())
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and private.people_chain_staff_consistent(p_org, p_user)
$$;

create function private.staff_youth_giving_access(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.youth_giving_scope(p_org, auth.uid()) is not null
$$;

create function private.staff_youth_giving(
  p_org uuid, p_before_at timestamptz, p_before_id uuid, p_limit integer
)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  youth_fund uuid := private.youth_giving_scope(p_org, auth.uid());
  result jsonb;
begin
  if youth_fund is null then
    raise exception 'Youth giving access is unavailable' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100
    or (p_before_at is null) <> (p_before_id is null)
    or (p_before_at is not null and not isfinite(p_before_at)) then
    raise exception 'Invalid transaction page' using errcode = '22023';
  end if;

  -- Ledger rows represent posted fund allocations. The payment leg and
  -- payment session can include other funds even if they share a MID.
  with ledger_page as (
    select l.id, l.gift_at, l.kind, l.amount_minor::text as amount_minor, l.currency,
      case when l.anonymous_public then null
        else nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), '') end as donor_name
    from public.giving_ledger l
    left join public.organization_people p
      on (p.organization_id, p.id) = (l.organization_id, l.person_id)
    where l.organization_id = p_org and l.fund_id = youth_fund
      and (p_before_at is null or (l.gift_at, l.id) < (p_before_at, p_before_id))
    order by l.gift_at desc, l.id desc
    limit p_limit + 1
  ), visible_page as (
    select * from ledger_page order by gift_at desc, id desc limit p_limit
  )
  select jsonb_build_object(
    'transactions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.gift_at desc, t.id desc), '[]')
                     from visible_page t),
    'has_more', (select count(*) > p_limit from ledger_page),
    'minor_unit_scale', coalesce((select c.minor_unit_scale from public.giving_organization_config c
                                  where c.organization_id = p_org), 2)
  ) into result;
  return result;
end;
$$;

create function public.staff_youth_giving(
  p_org uuid, p_before_at timestamptz default null, p_before_id uuid default null, p_limit integer default 50
)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.staff_youth_giving(p_org, p_before_at, p_before_id, p_limit)
$$;

create function public.staff_youth_giving_access(p_org uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select private.staff_youth_giving_access(p_org)
$$;

revoke all on function private.youth_giving_scope(uuid, uuid),
  private.staff_youth_giving_access(uuid), public.staff_youth_giving_access(uuid),
  private.staff_youth_giving(uuid, timestamptz, uuid, integer),
  public.staff_youth_giving(uuid, timestamptz, uuid, integer)
from public, anon, authenticated, service_role;

grant execute on function private.staff_youth_giving_access(uuid), public.staff_youth_giving_access(uuid),
  private.staff_youth_giving(uuid, timestamptz, uuid, integer),
  public.staff_youth_giving(uuid, timestamptz, uuid, integer) to authenticated;

commit;
