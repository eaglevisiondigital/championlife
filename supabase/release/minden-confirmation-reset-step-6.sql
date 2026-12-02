-- Run only after both fixed Edge Functions are live. Use the exact Step 6 registration reference.
-- Clear the first-attempt timestamp so the claim RPC starts a fresh 22-hour retry window.
update private.outreach_registration_confirmations as q
set state = 'pending',
    lease = null,
    attempts = 0,
    first_attempt_at = null,
    available_at = now(),
    updated_at = now()
from public.outreach_event_registrations as r
where q.registration_id = r.id
  and r.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'::uuid
  and r.reference = 'REPLACE_WITH_STEP_6_REFERENCE'
  and q.state = 'held'
  and q.attempts = 5
  and q.provider_id is null
returning r.reference, q.state, q.attempts, q.lease, q.first_attempt_at, q.available_at;
