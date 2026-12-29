-- Local fixture only. The hosted project already has these DT-confirmed mappings.
do $fixture$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
begin
  if not exists (select from private.payments_nmi_accounts where gateway_id=gw
    and organization_id=org and not enabled and environment='sandbox' and merchant_reference='1376550')
     or exists (select from private.payments_nmi_routes where gateway_id=gw)
  then raise exception 'Expected fresh local held fixture'; end if;
  insert into private.payments_nmi_routes(organization_id,gateway_id,route_id,processor_id,proof_reference)
    values(org,gw,'7fd20a07-1839-40fb-a852-3a99dd2cbb21','ccprocessora','DT-20261217-NMI-1376550-8548094'),
          (org,gw,'7fd20a07-1839-40fb-a852-3a99dd2cbb24','ccprocessorb','DT-20261217-NMI-1376550-8548095');
  update public.giving_processor_routes r set processor_reference=n.processor_id,
    external_processor_id=n.processor_id, revision=revision+1
    from private.payments_nmi_routes n where r.id=n.route_id and r.organization_id=org and n.gateway_id=gw;
  update public.giving_destinations set processor_route_id='7fd20a07-1839-40fb-a852-3a99dd2cbb21',revision=revision+1
    where gateway_id=gw and organization_id=org and purpose in ('youth','kids');
end
$fixture$;
