// Draft is always held. The review page never requests real acknowledgments.
// Only the host can supply the verified, moderated feed. Ignore client intent events.
(() => {
  "use strict";
  const allow = /^(?:Thank you to an anonymous supporter of SowGo Outreach!|Thank you, \p{L}+(?:[-’']\p{L}+)?, for supporting SowGo Outreach!)$/u;
  function present(panel, row) {
    panel.replaceChildren();
    if (!row || Object.keys(row).sort().join(',') !== 'id,text' ||
        typeof row.text !== 'string' || row.text.length > 78 || !allow.test(row.text) ||
        !/^[a-f0-9-]{36}$/i.test(row.id)) return false;
    const label = document.createElement('span');
    label.textContent = row.text;
    panel.append(label);
    setTimeout(() => label.remove(), 8000);
    return true;
  }
  if (document.body.dataset.held === 'true') return;
  const feed = window.SoulFuelModeratedFeed;
  const slot = document.querySelector('[data-soul-fuel-slot]');
  const panel = document.querySelector('[data-soul-fuel-alert-panel]');
  if (!panel || !slot || !feed || !['soul-fuel','soul-partner','soul-thomas'].includes(slot.dataset.stream)) return;
  const stream = slot.dataset.stream;
  const seen = new Set();
  const stop = feed.subscribe(stream, page => {
    if (slot.dataset.stream !== stream || !Array.isArray(page?.acknowledgments)) return panel.replaceChildren();
    const row = page.acknowledgments.find(x => x && !seen.has(x.id));
    if (row && present(panel,row)) seen.add(row.id);
    if (!page.acknowledgments.length) panel.replaceChildren();
  });
  addEventListener('pagehide', () => { stop(); panel.replaceChildren(); }, {once:true});
})();
