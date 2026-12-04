-- A release is recorded even if the eligible roster is empty. One marker wins
-- if a publisher and scheduler overlap, and its recipient rows commit with it.
create table private.childrens_curriculum_releases (
  organization_id uuid not null,
  week_id uuid not null,
  released_at timestamptz not null,
  primary key (organization_id, week_id),
  foreign key (organization_id, week_id)
    references private.childrens_curriculum_weeks (organization_id, id) on delete cascade
);

create table private.childrens_curriculum_notice_deliveries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  week_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  person_id uuid not null,
  read_at timestamptz,
  email_state text not null default 'pending'
    check (email_state in ('pending', 'sent', 'skipped', 'failed')),
  email_ready_at timestamptz not null default statement_timestamp(),
  email_first_attempt_at timestamptz,
  email_address text,
  email_lease uuid,
  email_provider_id uuid,
  unique (organization_id, week_id, user_id),
  foreign key (organization_id, week_id)
    references private.childrens_curriculum_releases (organization_id, week_id) on delete cascade,
  foreign key (organization_id, person_id)
    references public.organization_people (organization_id, id) on delete cascade
);

create index childrens_curriculum_releases_inbox_idx
  on private.childrens_curriculum_releases (organization_id, released_at desc, week_id);
create index childrens_curriculum_deliveries_user_idx
  on private.childrens_curriculum_notice_deliveries (organization_id, user_id, week_id);
create index childrens_curriculum_deliveries_email_idx
  on private.childrens_curriculum_notice_deliveries (email_ready_at, id)
  where email_state = 'pending';

alter table private.childrens_curriculum_releases enable row level security;
alter table private.childrens_curriculum_notice_deliveries enable row level security;
revoke all on private.childrens_curriculum_releases, private.childrens_curriculum_notice_deliveries
  from public, anon, authenticated, service_role;

create function private.childrens_curriculum_enqueue_notice(p_org uuid, p_week uuid)
returns void language sql security definer set search_path = '' as $$
  with recorded as (
    insert into private.childrens_curriculum_releases (organization_id, week_id, released_at)
      select week.organization_id, week.id, week.release_at
      from private.childrens_curriculum_weeks week
      where week.organization_id = p_org and week.id = p_week
        and week.release_at <= statement_timestamp()
      on conflict (organization_id, week_id) do nothing
      returning organization_id, week_id
  )
  insert into private.childrens_curriculum_notice_deliveries
    (organization_id, week_id, user_id, person_id)
  select recorded.organization_id, recorded.week_id, roster.user_id, roster.person_id
  from recorded
  cross join lateral private.childrens_ministry_roster(recorded.organization_id) roster;
$$;

create function private.childrens_curriculum_notice_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.release_at <= statement_timestamp() then
    perform private.childrens_curriculum_enqueue_notice(new.organization_id, new.id);
  end if;
  return new;
end;
$$;

create trigger childrens_curriculum_notice_after_insert
  after insert on private.childrens_curriculum_weeks
  for each row execute function private.childrens_curriculum_notice_after_insert();

create function private.childrens_curriculum_release_due()
returns void language plpgsql security definer set search_path = '' as $$
declare
  due record;
begin
  for due in
    select week.organization_id, week.id
    from private.childrens_curriculum_weeks week
    where week.release_at <= statement_timestamp()
      and not exists (
        select 1 from private.childrens_curriculum_releases release
        where release.organization_id = week.organization_id and release.week_id = week.id
      )
    order by week.release_at, week.id
    limit 100
    for update of week skip locked
  loop
    perform private.childrens_curriculum_enqueue_notice(due.organization_id, due.id);
  end loop;
end;
$$;

create function private.childrens_curriculum_notifications(p_organization_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(notice) order by notice.released_at desc, notice.week_id), '[]'::jsonb)
  from (
    select d.week_id, series.title as series_title, week.title as week_title,
           release.released_at, d.read_at
    from private.childrens_curriculum_notice_deliveries d
    join private.childrens_curriculum_releases release
      on release.organization_id = d.organization_id and release.week_id = d.week_id
    join private.childrens_curriculum_weeks week
      on week.organization_id = d.organization_id and week.id = d.week_id
    join private.childrens_curriculum_series series
      on series.organization_id = week.organization_id and series.id = week.series_id
    where d.organization_id = p_organization_id and d.user_id = (select auth.uid())
      and d.person_id = (select private.childrens_ministry_person(p_organization_id, auth.uid()))
      and week.release_at <= statement_timestamp()
    order by release.released_at desc, d.week_id
    limit 100
  ) notice;
$$;

create function private.childrens_curriculum_read_notification(p_organization_id uuid, p_week_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update private.childrens_curriculum_notice_deliveries d
  set read_at = coalesce(d.read_at, statement_timestamp())
  where d.organization_id = p_organization_id and d.week_id = p_week_id and d.user_id = (select auth.uid())
    and d.person_id = (select private.childrens_ministry_person(p_organization_id, auth.uid()))
    and exists (
      select 1 from private.childrens_curriculum_weeks week
      where week.organization_id = d.organization_id and week.id = d.week_id
        and week.release_at <= statement_timestamp()
    );
  return found;
end;
$$;

create function public.childrens_curriculum_notifications(p_organization_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.childrens_curriculum_notifications(p_organization_id);
$$;

create function public.childrens_curriculum_read_notification(p_organization_id uuid, p_week_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select private.childrens_curriculum_read_notification(p_organization_id, p_week_id);
$$;

-- An email lease rechecks the current linked identity before exposing its
-- verified address. Retries reuse a frozen address and the provider key within
-- Resend's 24-hour idempotency window. Expired uncertainty is held as failed.
create function public.childrens_curriculum_claim_email()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  delivery private.childrens_curriculum_notice_deliveries%rowtype;
  verified_email text;
begin
  select d.* into delivery
  from private.childrens_curriculum_notice_deliveries d
  where d.email_state = 'pending' and d.email_ready_at <= statement_timestamp()
  order by d.email_ready_at, d.id
  limit 1
  for update skip locked;
  if not found then return jsonb_build_object('state', 'empty'); end if;

  if delivery.email_first_attempt_at <= statement_timestamp() - interval '23 hours' then
    update private.childrens_curriculum_notice_deliveries
    set email_state = 'failed', email_address = null, email_lease = null
    where id = delivery.id;
    return jsonb_build_object('state', 'failed');
  end if;

  select roster.email into verified_email
  from private.childrens_ministry_roster(delivery.organization_id) roster
  join private.childrens_curriculum_weeks week
    on week.organization_id = delivery.organization_id and week.id = delivery.week_id
  where roster.person_id = delivery.person_id and roster.user_id = delivery.user_id
    and week.release_at <= statement_timestamp();
  if verified_email is null or
    (delivery.email_address is not null and delivery.email_address is distinct from verified_email) then
    update private.childrens_curriculum_notice_deliveries
    set email_state = 'skipped', email_address = null, email_lease = null
    where id = delivery.id;
    return jsonb_build_object('state', 'skipped');
  end if;

  update private.childrens_curriculum_notice_deliveries
  set email_lease = gen_random_uuid(), email_address = verified_email,
      email_first_attempt_at = coalesce(email_first_attempt_at, statement_timestamp()),
      email_ready_at = statement_timestamp() + interval '5 minutes'
  where id = delivery.id
  returning * into delivery;
  return jsonb_build_object(
    'state', 'leased', 'id', delivery.id, 'lease', delivery.email_lease,
    'organization_id', delivery.organization_id, 'week_id', delivery.week_id, 'email', verified_email
  );
end;
$$;

create function public.childrens_curriculum_record_email(
  p_id uuid, p_lease uuid, p_status text, p_provider_id uuid
)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_status is null or p_status not in ('sent', 'failed', 'retry')
    or (p_status = 'sent') is distinct from (p_provider_id is not null) then
    raise exception 'Invalid email delivery result' using errcode = '22023';
  end if;
  update private.childrens_curriculum_notice_deliveries
  set email_state = case when p_status = 'retry' then 'pending' else p_status end,
      email_address = case when p_status = 'retry' then email_address end,
      email_lease = null,
      email_provider_id = p_provider_id
  where id = p_id and email_lease = p_lease and email_state = 'pending';
  return found;
end;
$$;

revoke all on function private.childrens_curriculum_enqueue_notice(uuid, uuid),
  private.childrens_curriculum_notice_after_insert(), private.childrens_curriculum_release_due(),
  private.childrens_curriculum_notifications(uuid), private.childrens_curriculum_read_notification(uuid, uuid),
  public.childrens_curriculum_notifications(uuid), public.childrens_curriculum_read_notification(uuid, uuid),
  public.childrens_curriculum_claim_email(), public.childrens_curriculum_record_email(uuid, uuid, text, uuid)
  from public, anon, authenticated, service_role;

grant execute on function private.childrens_curriculum_notifications(uuid),
  private.childrens_curriculum_read_notification(uuid, uuid),
  public.childrens_curriculum_notifications(uuid), public.childrens_curriculum_read_notification(uuid, uuid)
  to authenticated;
grant execute on function public.childrens_curriculum_claim_email(),
  public.childrens_curriculum_record_email(uuid, uuid, text, uuid)
  to service_role;

-- Hosted platforms with the existing pg_cron extension install this during the
-- migration. Bare previews can use the scheduler release companion.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('childrens-curriculum-release', '* * * * *',
      'select private.childrens_curriculum_release_due()');
  end if;
end;
$$;

notify pgrst, 'reload schema';
