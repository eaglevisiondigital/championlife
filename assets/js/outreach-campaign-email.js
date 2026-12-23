(() => {
  'use strict';

  const root = document.getElementById('outreach-campaign-email');
  if (!root) return;
  const { el } = window.OutreachUI;
  const auth = window.ChampionLifeAuth;
  const config = window.CHAMPION_LIFE_SUPABASE;
  const byId = name => document.getElementById('campaign-email-' + name);
  const workspace = byId('workspace');
  const picker = byId('campaign');
  const campaignContent = byId('campaign-content');
  const form = byId('draft');
  const subject = byId('subject');
  const body = byId('body');
  const html = byId('html');
  const preview = byId('preview');
  const previewFrame = byId('preview-frame');
  const renderButton = byId('render');
  const reviewButton = byId('review');
  const refreshButton = byId('refresh');
  const historyPanel = byId('history');
  const confirmation = byId('confirmation');
  const login = byId('sign-in');
  const error = byId('error');
  const status = byId('status');
  let generation = 0;
  let draftRevision = 0;
  let userId;
  let mode;
  let testRecipient;
  let audience;
  let draft;
  let sending = false;
  const deliveryReasons = {
    invalid_recipient: 'The recipient address is invalid.',
    recipient_outside_send_mode: 'The recipient is outside the allowed sending mode.',
    invalid_provider_key: 'The delivery reference is invalid.',
    invalid_message: 'The saved email could not be formatted.',
    provider_response_unconfirmed: 'The email provider did not confirm whether it accepted this message.',
    provider_outcome_unconfirmed: 'Processing ended before the provider outcome could be recorded.',
    retry_window_expired: 'The email provider retry window expired.',
    provider_http_429: 'The email provider is rate limiting requests.'
  };

  const active = value => root.isConnected && value === generation;
  const selectedName = () => picker.selectedOptions[0].textContent;
  const formatDate = value => value ? new Date(value).toLocaleString() : '';
  const recipients = count => `${count} recipient${count === 1 ? '' : 's'}`;
  const readableReason = value => {
    if (!value) return '';
    if (Object.hasOwn(deliveryReasons, value)) return deliveryReasons[value];
    const providerStatus = /^provider_http_(\d{3})$/.exec(value)?.[1];
    return providerStatus ? `The email provider returned HTTP ${providerStatus}.` : value;
  };

  function showError(message = '') {
    error.textContent = message;
    error.hidden = !message;
  }

  function clearPreview() {
    draftRevision++;
    draft = null;
    preview.hidden = true;
    previewFrame.removeAttribute('srcdoc');
    byId('preview-subject').textContent = '';
    reviewButton.disabled = true;
    if (confirmation.open) confirmation.close();
  }

  function hideWorkspace() {
    generation++;
    userId = null;
    audience = null;
    mode = null;
    testRecipient = null;
    subject.value = '';
    body.value = '';
    html.value = '';
    picker.replaceChildren(el('option', 'Choose a campaign', { value: '' }));
    historyPanel.replaceChildren();
    byId('audience').textContent = '';
    clearPreview();
    setSending(false);
    workspace.hidden = true;
    campaignContent.hidden = true;
    login.hidden = true;
    status.textContent = '';
  }

  function requireSignIn() {
    hideWorkspace();
    showError('Sign in with your SowGo staff account to open Campaign Email.');
    login.querySelector('a').href = 'outreach-login.html?next=' + encodeURIComponent(location.pathname + location.search);
    login.hidden = false;
  }

  function report(problem, version) {
    if (!active(version) || problem.stale) return;
    if (problem.status === 401) {
      requireSignIn();
    } else if (problem.status === 403) {
      hideWorkspace();
      showError('Your staff account does not have access to Campaign Email for this campaign.');
    } else {
      showError(problem.message);
    }
  }

  async function request(action, values, version) {
    const session = await auth.getSession();
    if (!active(version)) throw Object.assign(new Error('Workspace changed.'), { stale: true });
    if (!session?.access_token || session.user.id !== userId) {
      throw Object.assign(new Error('Sign in required.'), { status: 401 });
    }
    let response;
    try {
      response = await fetch(config.url + '/functions/v1/outreach-campaign-email', {
        method: 'POST',
        headers: {
          apikey: config.publishableKey,
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action, ...values }),
        signal: AbortSignal.timeout(45_000)
      });
    } catch {
      throw new Error('Campaign Email could not reach the server.');
    }
    const result = await response.json().catch(() => null);
    if (!active(version)) throw Object.assign(new Error('Workspace changed.'), { stale: true });
    if (!response.ok || !result) {
      throw Object.assign(new Error(result?.error || 'Campaign Email could not complete the request.'), { status: response.status });
    }
    return result;
  }

  function drawAudience(next) {
    audience = next;
    byId('audience').textContent = mode === 'test'
      ? `Preview sends one message to ${testRecipient}.`
      : `${recipients(next.eligible)} eligible from ${next.linked} linked registrations. ` +
        `${next.duplicates} duplicates removed and ${next.excluded} ineligible registrations excluded.`;
    reviewButton.disabled = !draft || !next.eligible || sending;
  }

  function deliveryTable(deliveries) {
    const wrapper = el('div', null, { class: 'campaign-email-table', tabindex: '0', role: 'region', 'aria-label': 'Recipient deliveries' });
    const table = el('table');
    const header = el('tr');
    for (const label of ['Recipient', 'Status', 'Provider Message ID', 'Reason', 'Updated']) {
      header.append(el('th', label, { scope: 'col' }));
    }
    const thead = el('thead');
    thead.append(header);
    table.append(thead);
    const tbody = el('tbody');
    for (const delivery of deliveries) {
      const row = el('tr');
      const state = delivery.state === 'sent' ? 'Accepted by email provider' : String(delivery.state).replaceAll('_', ' ');
      for (const value of [delivery.email, state, delivery.provider_id, readableReason(delivery.reason), formatDate(delivery.updated_at)]) {
        row.append(el('td', value || '—'));
      }
      tbody.append(row);
    }
    table.append(tbody);
    wrapper.append(table);
    return wrapper;
  }

  function drawHistory(batches, openBatch) {
    historyPanel.replaceChildren();
    if (!batches.length) {
      historyPanel.append(el('p', 'No campaign emails have been sent.', { class: 'campaign-muted' }));
      return;
    }
    for (const batch of batches) {
      const details = el('details', null, { class: 'campaign-email-batch' });
      details.open = batch.id === openBatch;
      const subjectLine = mode === 'test' ? 'Preview · ' + batch.subject : batch.subject;
      details.append(
        el('summary', `${subjectLine} · ${formatDate(batch.created_at)}`),
        el('p', `${recipients(batch.eligible)} · ${batch.sent} accepted by email provider · ${batch.failed} failed · ${batch.held} held · ${batch.pending} pending`),
        el('p', `Send ID ${batch.id}`)
      );
      if (batch.deliveries?.length) details.append(deliveryTable(batch.deliveries));
      if (batch.pending > 0) {
        const resume = el('button', 'Resume Send', { type: 'button', 'data-resume': batch.id });
        resume.disabled = sending;
        resume.addEventListener('click', () => runSend({ campaign_id: picker.value, batch_id: batch.id }));
        details.append(resume);
      }
      historyPanel.append(details);
    }
  }

  async function loadHistory(campaignId, version, openBatch) {
    const { batches } = await request('history', { campaign_id: campaignId }, version);
    drawHistory(batches, openBatch);
  }

  async function loadCampaign(campaignId) {
    const version = ++generation;
    audience = null;
    clearPreview();
    showError();
    status.textContent = '';
    renderButton.disabled = false;
    refreshButton.disabled = false;
    historyPanel.replaceChildren();
    campaignContent.hidden = !campaignId;
    if (!campaignId) return;
    byId('audience').textContent = 'Checking eligible recipients…';
    historyPanel.append(el('p', 'Loading delivery history…', { class: 'campaign-muted' }));
    const [audienceResult, historyResult] = await Promise.allSettled([
      request('audience', { campaign_id: campaignId }, version),
      loadHistory(campaignId, version)
    ]);
    if (!active(version)) return;
    if (audienceResult.status === 'fulfilled') {
      drawAudience(audienceResult.value);
    } else {
      byId('audience').textContent = 'Could not check recipients. Choose the campaign again to retry.';
      report(audienceResult.reason, version);
    }
    if (active(version) && historyResult.status === 'rejected') {
      historyPanel.replaceChildren(el('p', 'Could not load delivery history.', { class: 'campaign-muted' }));
      report(historyResult.reason, version);
    }
  }

  async function refreshHistory() {
    const version = generation;
    refreshButton.disabled = true;
    showError();
    try {
      await loadHistory(picker.value, version);
    } catch (problem) {
      report(problem, version);
    } finally {
      if (active(version)) refreshButton.disabled = false;
    }
  }

  function setSending(value) {
    sending = value;
    picker.disabled = value;
    renderButton.disabled = value;
    refreshButton.disabled = value;
    subject.disabled = value;
    body.disabled = value;
    html.disabled = value;
    reviewButton.disabled = value || !draft || !audience?.eligible;
    for (const button of historyPanel.querySelectorAll('[data-resume]')) button.disabled = value;
  }

  async function runSend(values) {
    if (sending || !values.campaign_id) return;
    const version = generation;
    const campaignId = values.campaign_id;
    let batchId = values.batch_id;
    setSending(true);
    showError();
    status.textContent = batchId ? 'Resuming campaign email…' : 'Saving campaign email…';
    try {
      if (!batchId) {
        ({ batch_id: batchId } = await request('send', values, version));
        if (!batchId) throw new Error('The server did not return a send ID.');
      }
      status.textContent = 'Processing campaign email…';
      let progress;
      do {
        progress = await request('process', { campaign_id: campaignId, batch_id: batchId }, version);
      } while (progress.more && progress.processed > 0);
      status.textContent = progress.more
        ? 'Processing paused. Use Resume Send in Delivery History to continue.'
        : 'Processing finished. Delivery History shows provider acceptance, failures and message IDs.';
    } catch (problem) {
      status.textContent = '';
      report(problem, version);
      if (active(version) && problem.status === 409) {
        clearPreview();
        try {
          drawAudience(await request('audience', { campaign_id: campaignId }, version));
        } catch (audienceError) {
          report(audienceError, version);
        }
      } else if (active(version)) {
        status.textContent = 'Check Delivery History for the saved send before trying again.';
      }
    } finally {
      if (active(version)) {
        try {
          await loadHistory(campaignId, version, batchId);
        } catch (problem) {
          report(problem, version);
        } finally {
          if (active(version)) setSending(false);
        }
      }
    }
  }

  picker.addEventListener('change', () => {
    const url = new URL(location.href);
    if (picker.value) url.searchParams.set('campaign', picker.value);
    else url.searchParams.delete('campaign');
    window.history.replaceState(null, '', url);
    void loadCampaign(picker.value);
  });
  form.addEventListener('input', clearPreview);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || renderButton.disabled || !picker.value) return;
    clearPreview();
    showError();
    const version = generation;
    const revision = draftRevision;
    const values = { campaign_id: picker.value, subject: subject.value, body: body.value };
    // A textarea maxlength would silently truncate a large pasted document.
    if (html.value.length > 90000) {
      showError('Shorten the HTML body to 90,000 characters or fewer before previewing.');
      html.focus();
      return;
    }
    if (html.value.trim()) values.html = html.value;
    renderButton.disabled = true;
    try {
      const result = await request('render', values, version);
      if (!active(version) || revision !== draftRevision) return;
      if (values.html && result.format !== 'html') {
        throw new Error('The server could not preview the HTML body. Sending is disabled until the HTML preview is available.');
      }
      if (typeof result.html !== 'string' || !result.html.trim()) throw new Error('The server returned an empty email preview.');
      draft = values;
      byId('preview-subject').textContent = values.subject;
      previewFrame.srcdoc = result.html;
      preview.hidden = false;
      reviewButton.disabled = !audience?.eligible;
    } catch (problem) {
      report(problem, version);
    } finally {
      if (active(version)) renderButton.disabled = false;
    }
  });

  reviewButton.addEventListener('click', () => {
    if (!draft || !audience?.eligible || sending) return;
    byId('confirmation-audience').textContent = mode === 'test'
      ? `Send one preview email to ${testRecipient}?`
      : `Send this email to ${recipients(audience.eligible)} in ${selectedName()}?`;
    byId('confirmation-subject').textContent = draft.subject;
    byId('send').textContent = mode === 'test' ? 'Send Preview Email' : 'Send to Registrants';
    confirmation.showModal();
  });
  byId('cancel').addEventListener('click', () => confirmation.close());
  byId('send').addEventListener('click', () => {
    if (!confirmation.open || !draft || !audience?.eligible || sending) return;
    const values = { ...draft, expected_count: audience.eligible, expected_snapshot: audience.snapshot };
    confirmation.close();
    void runSend(values);
  });
  refreshButton.addEventListener('click', refreshHistory);

  async function boot() {
    const version = ++generation;
    login.hidden = true;
    showError();
    status.textContent = 'Loading your workspace…';
    if (!auth || !config?.url || !config.publishableKey) {
      status.textContent = '';
      showError('The campaign email workspace is unavailable on this deployment.');
      return;
    }
    try {
      const user = await auth.getUser();
      if (!active(version)) return;
      if (!user || user.is_anonymous) {
        requireSignIn();
        return;
      }
      userId = user.id;
      const result = await request('campaigns', {}, version);
      if (!['test', 'live'].includes(result.mode) || (result.mode === 'test' && !result.test_recipient)) {
        throw new Error('The campaign email workspace has no configured sending mode.');
      }
      mode = result.mode;
      testRecipient = result.test_recipient;
      if (!result.campaigns.length) {
        status.textContent = 'No campaigns are available to this account.';
        return;
      }
      for (const campaign of result.campaigns) picker.append(el('option', campaign.name, { value: campaign.id }));
      workspace.hidden = false;
      const requested = new URLSearchParams(location.search).get('campaign')?.toLowerCase();
      picker.value = result.campaigns.some(campaign => campaign.id === requested) ? requested : '';
      await loadCampaign(picker.value);
    } catch (problem) {
      status.textContent = '';
      report(problem, version);
    }
  }

  auth?.client?.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (userId && userId !== session?.user?.id)) requireSignIn();
    if (event === 'SIGNED_IN' && !userId && !login.hidden) {
      setTimeout(() => {
        if (root.isConnected && !login.hidden) void boot();
      }, 0);
    }
  });
  window.addEventListener('pagehide', hideWorkspace);
  void boot();
})();
