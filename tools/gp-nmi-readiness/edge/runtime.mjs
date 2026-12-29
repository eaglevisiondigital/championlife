// Only the acceptance package imports this module. No live or legacy account fallback.
export const organization = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
export const form = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
export const gateway = '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
export const merchant = '1376550';
export const queryBinding = 'GP_GIVING_1376550_QUERY_SECURITY_KEY';
const payment = 'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1';
const signature = 'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
export const pin = Object.freeze({name:'champion-life-nmi-giving-acceptance',project,origins:Object.freeze([origin])});

export function scoped(data) {
  if (data.action==='create') {
    if (!['USD','CAD'].includes(data.currency) || !['monthly','once'].includes(data.frequency) ||
        !Array.isArray(data.lines) || !data.lines.length || data.lines.length>6 ||
        data.frequency==='monthly' && data.lines.length!==1 ||
        data.lines.some(l=>!l || typeof l.fund_id!=='string' || typeof l.amount_minor!=='string' ||
          !/^[1-9][0-9]{0,12}$/.test(l.amount_minor) || Object.keys(l).some(k=>!['fund_id','amount_minor'].includes(k))) ||
        new Set(data.lines.map(l=>l.fund_id.toLowerCase())).size!==data.lines.length) return false;
  } else if (data.frequency!==undefined || data.currency!==undefined) return false;
  return data.organization_id===organization && data.starts_on===undefined &&
    (data.form_id===undefined || data.form_id===form) &&
    (data.gateway_id===undefined || data.gateway_id===gateway) &&
    !['recurring_create','recurring_pause'].includes(data.operation) &&
    (data.operation!=='recurring_cancel' || (data.action==='execute' && data.instruction_id && !data.payment_token));
}

// Static non-secret controls for the exact test project. Never inherit another preview's flags.
// A complete owner pass is necessary. Opening the database window is a separate mandatory step.
export function runtime(env, webhook=false) {
  const get = name => env.get(name) || '';
  const correct = get('SUPABASE_URL')===project;
  const recovery = correct && env.has(payment);
  const signed = recovery && env.has(signature);
  const ready = signed && env.has('NMI_GIVING_TURNSTILE_SECRET') && env.has('NMI_GIVING_NETWORK_PEPPER');
  const active = webhook ? signed : ready;
  const readSecret = name => correct &&
    (name===payment || name===queryBinding || (webhook && name===signature)) ? get(name) : '';
  const config = {
    acceptance_pin:pin,project:get('SUPABASE_URL'),origins:pin.origins,
    enabled:active,recoveryEnabled:!webhook && recovery,
    serviceKey:recovery ? get('SUPABASE_SERVICE_ROLE_KEY') : '',
    publicKey:!webhook && recovery ? get('SUPABASE_ANON_KEY') : '',
    turnstileSecret:!webhook && ready ? get('NMI_GIVING_TURNSTILE_SECRET') : '',
    pepper:!webhook && ready ? get('NMI_GIVING_NETWORK_PEPPER') : ''
  };
  if (!webhook && (!config.turnstileSecret || config.pepper.length<32)) config.enabled=false;
  return {config,readSecret};
}
