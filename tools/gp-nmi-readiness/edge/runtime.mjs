// Only the acceptance package imports this module. No live or legacy account fallback.
export const organization = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
export const form = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
export const gateway = '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
export const merchant = '1376550';
const payment = 'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1';
const signature = 'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
export const pin = Object.freeze({name:'champion-life-nmi-giving-acceptance',project,origins:Object.freeze([origin])});

export function scoped(data) {
  return data.organization_id===organization &&
    (data.form_id===undefined || data.form_id===form) &&
    (data.gateway_id===undefined || data.gateway_id===gateway) &&
    (data.frequency===undefined || data.frequency==='once') &&
    !['recurring_create','recurring_cancel','recurring_pause'].includes(data.operation);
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
  const readSecret = name => correct && (name===payment || (webhook && name===signature)) ? get(name) : '';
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
