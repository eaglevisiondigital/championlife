-- Acceptance rypmibgtfdynbxcrdtvc only. Retire the report, keeping every financial record.
do $guard$
begin
 if not exists(select from private.payments_nmi_accounts where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
   and gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and merchant_reference='1376550' and environment='sandbox')
 then raise exception 'TEST account required'; end if;
end $guard$;
drop function public.gp_test_giving_report();
drop function private.gp_test_giving_report();
drop function private.gp_test_report_data();
