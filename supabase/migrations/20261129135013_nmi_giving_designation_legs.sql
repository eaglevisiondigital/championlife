-- Freeze each one-time NMI designation into its own operation, even on a shared MID.
-- Preserve the existing route grouping for the verified-default-MID recurring flow.
do $migration$
declare
  definition text := pg_get_functiondef('private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure);
  original text := $source$
  for row in select value from jsonb_array_elements(p->'lines')loop
   select ff.purpose into purpose$source$;
  replacement text := $source$
  for row in select value || jsonb_build_object('line_number', ordinality) from jsonb_array_elements(p->'lines') with ordinality loop
   select ff.purpose into purpose$source$;
  original_key text := $source$frozen,frozen->>'processor_route_id',form.currency)$source$;
  replacement_key text := $source$frozen,case when coalesce(p->>'frequency','once')='once' then concat(frozen->>'processor_route_id',':',row->>'line_number') else frozen->>'processor_route_id' end,form.currency)$source$;
  view_definition text := pg_get_functiondef('private.nmi_giving_view(uuid,uuid)'::regprocedure);
  original_projection text := $source$'id',l.id,'amount_minor'$source$;
  replacement_projection text := $source$'id',l.id,'fund_id',l.route_snapshot->>'fund_id','amount_minor'$source$;
begin
  if cardinality(string_to_array(definition, original)) <> 2
    or cardinality(string_to_array(definition, original_key)) <> 2
    or cardinality(string_to_array(view_definition, original_projection)) <> 2 then
    raise exception 'Unexpected NMI checkout definition';
  end if;
  execute replace(replace(definition, original, replacement), original_key, replacement_key);
  execute replace(view_definition, original_projection, replacement_projection);
end
$migration$;
