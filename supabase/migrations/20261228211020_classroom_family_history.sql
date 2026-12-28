-- Family context has already checked access to every participant on this receipt.
-- Keep pickup times on completed visits without returning a closed tag or code.
create or replace function private.classroom_family_receipt(p_receipt jsonb, p_session_name text)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_receipt->'id', 'session_id', p_receipt->'session_id', 'household_id', p_receipt->'household_id',
    'session_name', p_session_name,
    'print_mode', p_receipt->'print_mode', 'created_at', p_receipt->'created_at', 'printed_at', p_receipt->'printed_at',
    'labels_collected_at', p_receipt->'labels_collected_at', 'state', p_receipt->'state',
    'participants', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', child->'id', 'participant_id', child->'participant_id', 'name', child->'name', 'room_name', child->'room_name',
      'status', child->'status', 'checked_in_at', child->'checked_in_at', 'checked_out_at', child->'checked_out_at'
    )), '[]'::jsonb) from jsonb_array_elements(p_receipt->'participants') child)
  ) || case when p_receipt->>'state' in ('prechecked', 'checked_in')
    then jsonb_build_object('security_code', p_receipt->'security_code', 'scan_token', p_receipt->'scan_token')
    else '{}'::jsonb end
$$;
