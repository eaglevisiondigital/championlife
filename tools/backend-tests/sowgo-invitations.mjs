import { messageHtml } from '../../supabase/functions/outreach-campaign-email/worker.mjs';

// The worker owns the test destination. No browser-supplied recipient, subject or HTML.
export function invitation(item, allowedInbox, now = new Date()) {
  const { id, code, first, host, address, service, zone, inbox } = item;
  if (!/^test_sowgo_[a-z0-9_]+$/.test(code) || !/^[a-f0-9-]{36}$/.test(id) ||
      !allowedInbox || inbox !== allowedInbox || !/^[a-z0-9._+%-]+@[a-z0-9.-]+[.][a-z]+$/i.test(inbox) ||
      zone !== 'America/Chicago' || !(new Date(service) > now) ||
      ![first, host, address].every(s => typeof s === 'string' && s.trim() &&
        !/[\p{Cc}\u2028\u2029]|\[FIRST NAME\]/u.test(s))) {
    throw new Error('Check the test address, host and service time.');
  }
  const time = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'long', month: 'long',
    day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  }).format(new Date(service));
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const subject = '[TEST] Join us for the next service at ' + host;
  const html = messageHtml(subject, [
    '<p style="margin:0 0 16px;">Hi ' + escape(first) + ',</p>',
    '<p style="margin:0 0 16px;">Thank you for joining us at the outreach. We hope to see you again.</p>',
    '<p style="margin:0 0 16px;">Please join us for the next service at ' + escape(host) + ' on ' + time + '.<br>' +
      escape(address) + '</p>',
    '<p style="margin:0 0 16px;">Join us for 6 AM prayer on the Watch page, Tuesday through Friday, Central time.</p>',
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">' +
      '<tr><td bgcolor="#963a20" style="border-radius:6px;">' +
      '<a href="https://championlifefwb.com/watch" style="display:inline-block;padding:12px 18px;color:#fff;font-weight:bold;text-decoration:none;">' +
      'Join us for prayer</a></td></tr></table>',
    '<p style="margin:0;">The SowGo Team</p>'
  ].join(''));
  if (!html.includes('alt="SowGo Outreach"') || !html.includes('href="https://championlifefwb.com/watch"')) {
    throw new Error('The branded email is incomplete.');
  }
  return { from: 'SowGo Outreach <outreach@auth.championlifefwb.com>', to: [inbox],
    subject, html, idempotencyKey: 'sowgo-test-invite/' + id };
}

export async function deliverNext({ claim, send, finish, allowedInbox }) {
  const item = await claim();
  if (!item) return null;
  let providerId;
  try {
    const delivery = await send(invitation(item, allowedInbox));
    if (!/^[a-f0-9-]{36}$/.test(delivery?.id)) throw new Error('No provider receipt.');
    providerId = delivery.id;
  } catch (error) {
    await finish(item.id, 'held', null);
    throw error;
  }
  await finish(item.id, 'accepted', providerId);
  return providerId;
}

// Resend's connector requires text for direct sends. Use a published HTML template
// that has been checked against the exact rendered invitation for this run.
export function templateSender(template, sendTemplate) {
  return async message => {
    if (!template?.id || template.text || template.html !== message.html ||
        template.subject !== message.subject || template.from !== message.from ||
        template.reply_to?.length || template.variables?.length) {
      throw new Error('The TEST template must match the invitation exactly.');
    }
    return sendTemplate({from:message.from, to:message.to,
      idempotencyKey:message.idempotencyKey, template:{id:template.id}});
  };
}

export function testCampaignWorker({ db, campaign, allowedInbox, template, sendTemplate }) {
  const send = templateSender(template, sendTemplate);
  const claim = async () => {
    const result = await db.query('select private.sowgo_claim_invitation($1) as item',[campaign]);
    return result.rows[0].item;
  };
  const finish = async (id, status, providerId) => {
    const result = await db.query(
      "update private.sowgo_invitations set status=$2,provider_id=$3 where id=$1 and campaign_id=$4 and status='sending' returning id",
      [id,status,providerId,campaign]);
    if (result.rows.length !== 1) throw new Error('Check the provider receipt before retrying.');
  };
  return () => deliverNext({claim, send, finish, allowedInbox});
}
