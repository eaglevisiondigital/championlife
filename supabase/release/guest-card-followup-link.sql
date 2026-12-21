-- Operator script for one reviewed staff identity. Supply the two settings
-- locally in the same transaction before the DO block. Keep addresses out
-- of source control. Only the audited Guest Team Access editor grants access.
begin;
set local lock_timeout = '2s';
do $$
declare
  org uuid;
  person uuid;
  key_name text := current_setting('guest_repair.roster_key',true);
  reviewed_email text := nullif(lower(btrim(current_setting('guest_repair.email',true))),'');
  expected_name text := case key_name
    when 'david-fowler' then 'david fowler'
    when 'lynn-breyfogle' then 'lynn breyfogle'
    when 'lauren-mulgrew' then 'lauren mulgrew' end;
begin
  if expected_name is null or reviewed_email is null then
    raise exception 'Supply one approved roster key and verified staff email';
  end if;
  select id into strict org from public.organizations where slug='champion-life';
  perform pg_advisory_xact_lock(hashtextextended(org::text,0));
  select p.id into strict person
    from public.organization_people p
    join auth.users u on u.id=p.user_id
    join public.organization_staff_directory d
      on (d.organization_id,d.person_id,d.user_id)=(p.organization_id,p.id,p.user_id)
    join public.portal_account_links l
      on (l.organization_id,l.person_id,l.user_id)=(p.organization_id,p.id,p.user_id)
    where p.organization_id=org and lower(btrim(u.email))=reviewed_email
      and lower(btrim(concat_ws(' ',p.first_name,p.last_name)))=expected_name
      and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
      and d.active and d.effective_at<=now() and (d.expires_at is null or d.expires_at>now())
      and l.active and private.people_chain_staff_consistent(org,u.id)
    for share of p,u,d,l;

  if exists (select 1 from private.guest_staff_roster
    where organization_id=org and person_id=person and roster_key=key_name) then return; end if;
  if exists (select 1 from public.organization_person_tags t
    join private.guest_staff_access_tags x on (x.organization_id,x.tag_id)=(t.organization_id,t.tag_id)
    where t.organization_id=org and t.person_id=person and x.access_key='guest_team') then
    raise exception 'Review the existing or removed tag before linking this identity';
  end if;
  -- Never release old mail simply because a previously missing route is filled.
  update private.guest_delivery_targets t
    set state='held', outcome='pre_enrollment_review'
    from private.guest_delivery_events e
    where e.id=t.event_id and e.organization_id=org and t.recipient_key=key_name
      and t.channel='email' and t.state='pending' and t.attempts=0
      and t.destination is null and t.first_attempt_at is null and t.lease_id is null;
  if exists (select 1 from private.guest_delivery_targets t
      join private.guest_delivery_events e on e.id=t.event_id
      where e.organization_id=org and t.recipient_key=key_name and t.state in ('pending','sending')) then
    raise exception 'Review in-progress delivery before enrollment';
  end if;
  insert into private.guest_staff_roster(organization_id,roster_key,person_id)
    values(org,key_name,person);
end
$$;
commit;
