const interests = [
  'Volunteering', 'Small Groups', 'Youth Ministry', "Children's Ministry",
  'Prayer Request', "I'm New", "Women's Ministry", "Men's Ministry"
];

const fieldLimits = {
  firstName: 100, lastName: 100, email: 320, phone: 40, street: 240,
  city: 100, state: 100, zip: 24, gender: 6, notes: 5000, localArea: 11, spouseName: 100
};
const requestIdPattern = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const tokenPattern = /^[a-f\d]{64}$/;
const syntheticEmail = /^guest-preview(?:[+.][a-z\d-]+)?@example\.invalid$/i;
const cookieName = '__Secure-champion_guest_return';
const cookiePath = '/.netlify/functions/guest-intake';
const maxBodyBytes = 16_384;
const encoder = new TextEncoder();

export function guestIntakeResponse(body, status = 200, extraHeaders = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extraHeaders }
  });
}

export function guestIntakeError(status, code, message, headers) {
  return guestIntakeResponse({ error: { code, message } }, status, headers);
}

export function guestIntakeUnavailable() {
  return guestIntakeError(503, 'unavailable', 'The Connection Card is temporarily unavailable. Please try again.');
}

export function hasPrayerRequest(notes) {
  return /\b(?:please|kindly|could you|can you|would you)\s+(?:be\s+)?pray(?:ing)?\b/i.test(notes)
    || /(?:^|[.!?;\n]\s*)(?:pray (?:for|that|with)\b|prayer requests?\s*[:\-–—])/i.test(notes)
    || /\b(?:need|request|asking for|appreciate|would like|would love)\s+(?:your\s+|some\s+|a\s+)?prayers?\b/i.test(notes)
    || /\b(?:keep|include|remember|put|add)\b[^.!?;\n]{0,120}\b(?:your prayers|the prayer list)\b/i.test(notes)
    || /(?:^|[.!?;\n]\s*)(?:healing|strength|peace|comfort|protection|provision) for\b/i.test(notes);
}

function normalizedSubmission(input) {
  if (typeof input.requestId !== 'string' || !requestIdPattern.test(input.requestId) || ![1, 2, 3].includes(input.visitNumber)) return null;

  const payload = { requestId: input.requestId.toLowerCase(), visitNumber: input.visitNumber };
  for (const [field, max] of Object.entries(fieldLimits)) {
    const value = input[field] ?? '';
    if (typeof value !== 'string' || value.trim().length > max || value.includes('\0')) return null;
    payload[field] = value.trim();
  }
  if (payload.visitNumber === 1 && (!payload.firstName || !payload.lastName)) {
    return { error: 'Please enter your first and last name.' };
  }
  if (payload.email && !/^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i.test(payload.email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!['', 'Male', 'Female'].includes(payload.gender) || !['', 'Yes', 'No', 'Moving Here'].includes(payload.localArea)) return null;

  payload.spouseName = payload.spouseName.replace(/\s+/g, ' ');
  if (payload.spouseName && !payload.spouseName.includes(' ')) {
    return { error: "Please enter your spouse's first and last name." };
  }
  const { kids = [], attendedClassToday = false } = input;
  if (!Array.isArray(kids) || kids.length > 20 || typeof attendedClassToday !== 'boolean') return null;
  payload.attendedClassToday = attendedClassToday;
  payload.kids = [];
  const seenChildren = new Set();
  for (const kid of kids) {
    const { firstName, age } = kid ?? {};
    if (typeof firstName !== 'string' || !firstName.trim() || firstName.trim().length > fieldLimits.firstName ||
        firstName.includes('\0') || !Number.isInteger(age) || age < 0 || age > 120) {
      return { error: 'Please enter a first name and a whole-number age from 0 to 120 for each child.' };
    }
    const name = firstName.trim();
    const key = `${age}:${name.toLowerCase()}`;
    if (seenChildren.has(key)) return { error: 'Please check for a repeated child name and age, or ask the guest team for help.' };
    seenChildren.add(key);
    payload.kids.push({ firstName: name, age });
  }

  const selected = input.interests ?? [];
  if (!Array.isArray(selected) || selected.length > interests.length || selected.some(item => !interests.includes(item))) return null;
  payload.interests = interests.filter(interest => selected.includes(interest));
  payload.wantsPrayer = payload.interests.includes('Prayer Request') || hasPrayerRequest(payload.notes);
  return payload;
}

function returnCookie(request) {
  const cookies = (request.headers.get('cookie') || '').split(';').map(cookie => cookie.trim());
  const candidates = cookies.filter(cookie => cookie.startsWith(`${cookieName}=`));
  if (candidates.length !== 1) return '';
  const token = candidates[0].slice(cookieName.length + 1);
  return tokenPattern.test(token) ? token : '';
}

const bytesToHex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
const hashToken = async token => bytesToHex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));

async function deriveReturnToken(key, requestId) {
  const secret = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const token = await crypto.subtle.sign('HMAC', secret, encoder.encode(`championlife-guest-return-v1:${requestId}`));
  return bytesToHex(token);
}

async function callRpc({ url, key, fetcher }, rpc, parameters) {
  const response = await fetcher(new URL(`/rest/v1/rpc/${rpc}`, url), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(parameters)
  });
  return { ok: response.ok, result: await response.json() };
}

export function guestIntakeRequestError(request, expectedOrigin = new URL(request.url).origin) {
  if (request.method !== 'POST') {
    return guestIntakeError(405, 'method_not_allowed', 'Please submit the Connection Card using the form.', { Allow: 'POST' });
  }
  const origin = request.headers.get('origin');
  if ((origin && origin !== expectedOrigin) || request.headers.get('sec-fetch-site') === 'cross-site') {
    return guestIntakeError(403, 'form_origin', 'Please open the Connection Card on the Champion Life website.');
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return guestIntakeError(415, 'content_type', 'Please submit the Connection Card using the form.');
  }
  if (Number(request.headers.get('content-length')) > maxBodyBytes) {
    return guestIntakeError(413, 'submission_too_long', 'Please shorten your Connection Card and try again.');
  }
  return null;
}

export async function handleGuestIntake(request, {
  url, key, fetcher = fetch, expectedOrigin, syntheticOnly = false, syntheticProofEmail
}) {
  const requestError = guestIntakeRequestError(request, expectedOrigin);
  if (requestError) return requestError;
  const invalid = message => guestIntakeError(400, 'invalid_submission', message || 'Please check the form and try again.');
  let input;
  try {
    const body = await request.text();
    if (encoder.encode(body).byteLength > maxBodyBytes) {
      return guestIntakeError(413, 'submission_too_long', 'Please shorten your Connection Card and try again.');
    }
    input = JSON.parse(body);
  } catch {
    return invalid();
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid();
  if (input.website) return guestIntakeResponse({ ok: true });
  const isSyntheticEmail = email => typeof email === 'string' &&
    (syntheticEmail.test(email) || email.toLowerCase() === syntheticProofEmail);

  try {
    const token = returnCookie(request);
    const returnTokenHash = token ? await hashToken(token) : '';
    const backend = { url, key, fetcher };

    if (input.action === 'prefill') {
      if (!returnTokenHash) return guestIntakeResponse({ ok: true, details: null });
      const { ok, result } = await callRpc(backend, 'guest_intake_prefill', { p_token_hash: returnTokenHash });
      if (!ok) return guestIntakeUnavailable();
      const details = result && (!syntheticOnly || isSyntheticEmail(result.email)) ? Object.fromEntries(
        ['firstName', 'lastName', 'email', 'phone', 'street', 'city', 'state', 'zip', 'gender', 'localArea']
          .map(field => [field, typeof result[field] === 'string' ? result[field] : ''])
      ) : null;
      return guestIntakeResponse({ ok: true, details });
    }
    if (input.action !== undefined) return invalid();

    const payload = normalizedSubmission(input);
    if (!payload || payload.error) return invalid(payload?.error);
    if (syntheticOnly) {
      let email = payload.email;
      if (returnTokenHash && payload.visitNumber > 1) {
        const { ok, result } = await callRpc(backend, 'guest_intake_prefill', { p_token_hash: returnTokenHash });
        if (!ok) return guestIntakeUnavailable();
        if (!isSyntheticEmail(result?.email)) {
          return guestIntakeError(403, 'synthetic_preview', 'Use a synthetic guest in this preview.');
        }
        email ||= result.email;
      }
      if (!isSyntheticEmail(email)) {
        return guestIntakeError(403, 'synthetic_preview', 'Use a synthetic guest in this preview.');
      }
    }
    const newReturnToken = payload.visitNumber === 1 ? await deriveReturnToken(key, payload.requestId) : '';
    // A database without the family migration would silently ignore the new answers.
    const rpc = payload.spouseName || payload.kids.length || payload.attendedClassToday
      ? 'record_guest_card_family' : 'record_guest_intake';
    const { ok, result } = await callRpc(backend, rpc, { p_payload: {
      ...payload,
      returnTokenHash: returnTokenHash || null,
      newReturnTokenHash: newReturnToken ? await hashToken(newReturnToken) : null
    } });

    if (!ok) {
      if (result?.code === '42501' && result?.message === 'Guest family verification required') {
        return guestIntakeError(403, 'family_verification', 'Please ask the guest team for help recording your family.');
      }
      if (result?.code === '42501' && result?.message === 'Guest match required') {
        return guestIntakeError(404, 'guest_not_matched', 'We could not match your guest record. Please check your name and contact details or ask the guest team for help.');
      }
      if (result?.code === '23505') {
        return guestIntakeError(409, 'request_conflict', 'This submission was already used. Refresh the form and try again.');
      }
      if (result?.code === '22023' || result?.code === '22P02') return invalid();
      return guestIntakeUnavailable();
    }
    if (!result?.registrationId) return guestIntakeUnavailable();
    const headers = result.issueReturnToken && newReturnToken ? {
      'Set-Cookie': `${cookieName}=${newReturnToken}; Path=${cookiePath}; Max-Age=7776000; HttpOnly; Secure; SameSite=Strict`
    } : {};
    return guestIntakeResponse({ ok: true }, 200, headers);
  } catch {
    return guestIntakeUnavailable();
  }
}
