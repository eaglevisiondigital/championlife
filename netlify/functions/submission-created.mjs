// Netlify's reserved event function runs after the platform verifies the event
// signature. Keep this on the event route so browser requests cannot call it.
export async function handler(event) {
  if (event.httpMethod !== 'POST') return { statusCode: 405 };

  let submission;
  try {
    submission = JSON.parse(event.body).payload;
  } catch {
    return { statusCode: 400 };
  }
  if (submission?.form_name !== 'dream-team-signup') return { statusCode: 204 };
  if (typeof submission.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(submission.id)
    || !submission.data || typeof submission.data !== 'object' || Array.isArray(submission.data)) {
    return { statusCode: 400 };
  }

  const env = globalThis.Netlify?.env;
  const url = env?.get('SUPABASE_URL') ?? process.env.SUPABASE_URL;
  const key = env?.get('SUPABASE_SERVICE_ROLE_KEY') ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Dream Team application database configuration is unavailable');

  const fields = {};
  for (const name of ['first-name','last-name','email','phone','serve-area','comments','dream-track-understanding']) {
    if (typeof submission.data[name] === 'string') fields[name] = submission.data[name];
  }
  const response = await fetch(new URL('/rest/v1/rpc/record_dream_team_application', url), {
    method: 'POST',
    redirect: 'error',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ p_submission: submission.id, p_fields: fields })
  });
  if (!response.ok) throw new Error(`Dream Team application write failed (${response.status})`);
  return { statusCode: 204 };
}
