-- Read only, on verified acceptance project rypmibgtfdynbxcrdtvc. No key values.
-- The staging guard deliberately rejects any prior window or session.
-- After closing, require both original routes to allow recovery only.
select
  private.gp_test_bindings_ok('1376550', private.gp_test_manifest(), false) as ready_before_entry,
  private.gp_test_bindings_ok('1376550', private.gp_test_manifest(), true) as staged_held,
  (private.gp_test_layout_ok(false, true)
   and count(*) = 4
   and bool_and(private.nmi_giving_route_ok(r.organization_id, r.id) is false)
   and bool_and(private.nmi_giving_recovery_route_ok(r.organization_id, r.id)
                is not distinct from (r.id in ('7fd20a07-1839-40fb-a852-3a99dd2cbb21',
                                               '7fd20a07-1839-40fb-a852-3a99dd2cbb24'))))
    as closed_after_open
from public.giving_processor_routes r
where r.organization_id = '7fd20a07-1839-40fb-a852-3a99dd2cbb10'
  and r.gateway_id = '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
