-- Extend the existing private reader gate without changing the Storage policy or object.
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = 'app_private.can_read_king_kind()'::regprocedure
      AND md5(p.prosrc) = '47648412f0f6dfd56e97bafdcb4f37ba'
      AND pg_get_userbyid(p.proowner) = 'postgres'
      AND p.prosecdef
      AND p.provolatile = 's'
      AND p.proconfig = ARRAY['search_path=""']
      AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
      AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'King Kind eligibility function differs from the reviewed production baseline';
  END IF;
END
$migration$;

CREATE OR REPLACE FUNCTION app_private.can_read_king_kind()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users AS u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND (
        EXISTS (
          SELECT 1
          FROM public.outreach_registrations AS r
          WHERE lower(btrim(r.email)) = lower(btrim(u.email))
            AND r.consent = true
            AND r.source IN ('bessemer_al_2026', 'huntsville_al_2026')
        )
        OR EXISTS (
          SELECT 1
          FROM public.outreach_event_registrations AS r
          JOIN public.outreach_campaigns AS c
            ON c.id = r.campaign_id AND c.organization_id = r.organization_id
          JOIN public.organizations AS o ON o.id = c.organization_id
          WHERE lower(btrim(r.email)) = lower(btrim(u.email))
            AND o.slug = 'sowgo'
            AND c.code = 'minden_la_2026'
            AND c.public_slug = 'minden-2026'
            AND r.source IN ('public', 'walkup')
            AND r.status IN ('submitted', 'confirmed', 'checked_in')
            AND EXISTS (
              SELECT 1
              FROM public.outreach_event_attendees AS a
              WHERE a.campaign_id = r.campaign_id
                AND a.registration_id = r.id
                AND a.active
                AND a.attending
            )
        )
      )
  );
$function$;
