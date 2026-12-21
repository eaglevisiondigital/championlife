-- Forward candidate after 20261220175613. Application approval is independent
-- of Team selection, Person linking, travel, and message delivery.
begin;
set local lock_timeout = '5s';

alter table public.outreach_volunteer_applications
 drop constraint outreach_volunteer_applications_status_check,
 add constraint outreach_volunteer_applications_status_check
 check (status in ('pending','under_review','waitlisted','not_selected','cancelled','application_approved'));

-- Extend the same workspace behind the existing campaign and authorization
-- checks. Both write paths run after the row lock and access recheck.
do $change$
declare
 src text := pg_get_functiondef('private.outreach_volunteer_workspace(text,jsonb)'::regprocedure);
 actions constant text := $a$'settings','review','mail_authorize'$a$;
 list_fields constant text := $b$'intake_control_available',has_public_intake,$b$;
 old_review constant text := $old$ if p_action='review' then
  if a.revision is distinct from (p_data->>'revision')::int or p_data->>'status' is null
   or p_data->>'status' not in ('pending','under_review','waitlisted','not_selected','cancelled')
   or length(coalesce(p_data->>'note',''))>2000 then
   raise exception 'Invalid or stale review';
  end if;
  update public.outreach_volunteer_applications
  set status=p_data->>'status',review_note=coalesce(p_data->>'note',''),revision=revision+1
  where id=a.id;
  perform private.outreach_audit(c.id,c.organization_id,'volunteer.application.review',a.id,
   jsonb_build_object('before',a.status,'after',p_data->>'status','note',p_data->>'note'));$old$;
 new_review constant text := $new$ if p_action in ('review','decision') then
  if a.revision is distinct from (p_data->>'revision')::int or p_data->>'status' is null
   or p_data->>'status' not in ('pending','under_review','waitlisted','not_selected','cancelled','application_approved')
   or length(coalesce(p_data->>'note',''))>2000 then
   raise exception 'Invalid or stale review';
  end if;
  if p_action='decision' and (a.status='cancelled'
    or p_data->>'status' not in ('application_approved','not_selected')
    or (p_data-array['campaign_id','id','revision','status'])<>'{}'::jsonb) then
   raise exception 'Invalid application decision' using errcode='22023';
  end if;
  update public.outreach_volunteer_applications
  set status=p_data->>'status',revision=revision+1,
      review_note=case when p_action='decision' then a.review_note else coalesce(p_data->>'note','') end
  where id=a.id;
  perform private.outreach_audit(c.id,c.organization_id,'volunteer.application.review',a.id,
   jsonb_build_object('before',a.status,'after',p_data->>'status','note',p_data->>'note'));
  if p_action='decision' then
   return jsonb_build_object('campaign_id',c.id,'id',a.id,'status',p_data->>'status','revision',a.revision+1);
  end if;$new$;
 expected text;
begin
 foreach expected in array array[actions,list_fields,old_review] loop
  if length(src)-length(replace(src,expected,''))<>length(expected) then
   raise exception 'Unexpected volunteer workspace definition. Reconcile before installing.';
  end if;
 end loop;
 src := replace(src,actions,$a$'settings','review','decision','mail_authorize'$a$);
 src := replace(src,list_fields,list_fields||$b$'application_decisions',true,$b$);
 execute replace(src,old_review,new_review);
end
$change$;
commit;
