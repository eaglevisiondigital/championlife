-- Held finance metadata for the canonical SowGo organization. No evidence is seeded.
begin;

create table private.sowgo_nonprofit_identity_revisions (
  organization_id uuid not null references public.organizations(id),
  revision integer not null check (revision > 0),
  identity jsonb check (identity is null or jsonb_typeof(identity) = 'object'),
  reason text not null check (length(reason) between 1 and 500),
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default clock_timestamp(),
  primary key (organization_id, revision)
);

alter table private.sowgo_nonprofit_identity_revisions enable row level security;
revoke all on private.sowgo_nonprofit_identity_revisions from public, anon, authenticated, service_role;
create trigger sowgo_nonprofit_identity_immutable
  before update or delete on private.sowgo_nonprofit_identity_revisions
  for each row execute function private.giving_immutable();

create function private.sowgo_nonprofit_identity(
  p_org uuid, p_action text, p_payload jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  latest private.sowgo_nonprofit_identity_revisions;
  evidence jsonb;
  reason text;
begin
  if not exists (select 1 from public.organizations where id = p_org and slug = 'sowgo')
      or not private.giving_authorized(p_org, 'finance.merchant.configure') then
    raise exception 'SowGo finance access denied' using errcode = '42501';
  end if;

  -- Use the same organization lock and current-capability recheck as Giving.
  perform private.giving_lock(p_org);
  if not private.giving_authorized(p_org, 'finance.merchant.configure') or not exists (
    select 1 from auth.users
    where id = auth.uid() and deleted_at is null
      and (banned_until is null or banned_until <= clock_timestamp())
  ) then
    raise exception 'SowGo finance access denied' using errcode = '42501';
  end if;

  if p_action is null or p_action not in ('get', 'record', 'withdraw')
      or jsonb_typeof(p_payload) is distinct from 'object'
      or octet_length(p_payload::text) > 4096 then
    raise exception 'Invalid identity request' using errcode = '22023';
  end if;

  select * into latest from private.sowgo_nonprofit_identity_revisions
  where organization_id = p_org order by revision desc limit 1;

  if p_action = 'get' then
    if p_payload <> '{}'::jsonb then
      raise exception 'Unexpected identity request field' using errcode = '22023';
    end if;
  else
    if exists (
        select 1 from jsonb_object_keys(p_payload) as field
        where field not in ('revision', 'reason', 'identity')
      ) or jsonb_typeof(p_payload->'revision') is distinct from 'number'
      or jsonb_typeof(p_payload->'reason') is distinct from 'string' then
      raise exception 'Identity revision and review reason are required' using errcode = '22023';
    end if;
    if p_payload->'revision' <> to_jsonb(coalesce(latest.revision, 0)) then
      raise exception 'Identity changed. Reload before saving.' using errcode = '40001';
    end if;

    reason := btrim(p_payload->>'reason');
    if length(reason) not between 1 and 500 or reason ~ '[[:cntrl:]]' then
      raise exception 'Invalid identity review reason' using errcode = '22023';
    end if;

    if p_action = 'record' then
      evidence := p_payload->'identity';
      if jsonb_typeof(evidence) is distinct from 'object' then
        raise exception 'Reviewed legal and receipt identity is required' using errcode = '22023';
      end if;
      if exists (
        select 1 from jsonb_object_keys(evidence) as field
        where field not in ('legal_name', 'receipt_name', 'registration_jurisdiction', 'registration_reference', 'evidence_reference')
      ) or exists (
        select 1 from unnest(array['legal_name', 'receipt_name', 'registration_jurisdiction', 'registration_reference', 'evidence_reference']) as field
        where jsonb_typeof(evidence->field) is distinct from 'string'
          or length(btrim(evidence->>field)) not between 1 and 200
          or evidence->>field ~ '[[:cntrl:]]'
      ) then
        raise exception 'Incomplete or invalid identity evidence' using errcode = '22023';
      end if;
      select jsonb_object_agg(key, btrim(value)) into evidence from jsonb_each_text(evidence);
    elsif p_payload ? 'identity' or latest.identity is null then
      raise exception 'No current identity to withdraw' using errcode = '22023';
    end if;

    insert into private.sowgo_nonprofit_identity_revisions
      (organization_id, revision, identity, reason, reviewed_by)
    values (p_org, coalesce(latest.revision, 0) + 1, evidence, reason, auth.uid())
    returning * into latest;

    perform private.giving_audit_event(p_org, 'sowgo_nonprofit_identity.' || p_action,
      p_org, jsonb_build_object('revision', latest.revision));
  end if;

  return jsonb_build_object(
    'organization_id', p_org,
    'revision', coalesce(latest.revision, 0),
    'status', case when latest.revision is null then 'unrecorded'
      when latest.identity is null then 'withdrawn' else 'review_recorded' end,
    'identity', latest.identity,
    'reason', latest.reason,
    'reviewed_at', latest.reviewed_at
  );
end;
$$;

create function public.sowgo_nonprofit_identity(
  p_org uuid, p_action text, p_payload jsonb default '{}'::jsonb
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.sowgo_nonprofit_identity(p_org, p_action, p_payload);
$$;

revoke all on function private.sowgo_nonprofit_identity(uuid, text, jsonb),
  public.sowgo_nonprofit_identity(uuid, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function private.sowgo_nonprofit_identity(uuid, text, jsonb),
  public.sowgo_nonprofit_identity(uuid, text, jsonb) to authenticated;

commit;
