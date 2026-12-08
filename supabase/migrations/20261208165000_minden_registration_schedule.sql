do $$
declare
  campaign public.outreach_campaigns;
  on_site_registration constant text := '2026-12-19T11:30:00-06:00';
  profile constant jsonb := jsonb_build_object(
    'on_site_registration_at', on_site_registration,
    'confirmation_message', 'Thank you for pre-registering your household for Minden Family Fun Day on Saturday, December 19, at Victory Park. On-site registration opens at 11:30 AM CST. The event runs noon–2:00 PM CST.',
    'highlights', 'Saturday, December 19 · Registration 11:30 AM CST · Family Fun Day noon–2 PM CST · 100 Bicycles Being Given Away'
  );
  old_host constant text := 'Hosted by Champion Life Church and Living Word Church of Minden.';
  host constant text := 'Hosted by Champion Life + Living Word Minden.';
  changed boolean;
begin
  select c.* into campaign
  from public.outreach_campaigns c
  join public.organizations o on o.id = c.organization_id
  where o.slug = 'sowgo' and c.code = 'minden_la_2026' and c.public_slug = 'minden-2026'
  for update of c;

  if not found then
    return;
  end if;

  update public.outreach_campaigns
  set registration_start = on_site_registration::timestamptz, revision = revision + 1
  where id = campaign.id and registration_start is distinct from on_site_registration::timestamptz;
  changed := found;

  update public.outreach_registration_settings
  set event_profile = event_profile || profile,
      instructions = replace(instructions, old_host, host),
      revision = revision + 1
  where campaign_id = campaign.id and public_slug = campaign.public_slug
    and (not (event_profile @> profile) or strpos(instructions, old_host) > 0);

  if found or changed then
    perform private.outreach_audit(campaign.id, campaign.organization_id, 'registration.configured',
      campaign.id, jsonb_build_object('on_site_registration_at', on_site_registration));
  end if;
end
$$;
