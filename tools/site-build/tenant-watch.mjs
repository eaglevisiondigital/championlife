import { escapeHtml, renderTenantPage } from './tenant-page.mjs';
import { normalizeTenantWatch } from '../../worship/tenant-config.mjs';
import { sermonBlockTags } from '../../worship/sermon-blocks.mjs';

export const validateTenantWatch = normalizeTenantWatch;

export const tenantWatchAssets = [
  'worship/bible.mjs',
  'worship/config.mjs',
  'worship/core.mjs',
  'worship/engagement.mjs',
  'worship/sermon-blocks.mjs',
  'worship/tenant-config.mjs',
  'worship/tenant-watch.css',
  'worship/tenant-watch.mjs',
  'worship/viewer.mjs',
  'worship/worship.css'
];

export function renderTenantWatch(tenant) {
  const base = `/tenants/${tenant.slug}/`;
  const settings = normalizeTenantWatch(tenant.watch);
  const config = JSON.stringify({ slug: tenant.slug, name: tenant.name, settings }).replaceAll('<', '\\u003c');
  return renderTenantPage(tenant, {
    title: 'Watch Live',
    active: 'watch',
    styles: ['/assets/css/grip-course.css', '/worship/worship.css', '/worship/tenant-watch.css'],
    scripts: ['/worship/tenant-watch.mjs'],
    content: `
    <div class="worship tenant-watch">
      <div class="intro"><h1>Watch Live</h1></div>
      <div id="worship-workspace" class="grip-workspace worship-workspace" data-layout="worship">
        <section class="grip-video-panel left-workspace" aria-label="Worship viewing workspace">
          <div class="video-stage">
            <div class="provider-picker" role="group" aria-label="Broadcast platform">
              <button id="provider-youtube" type="button" aria-pressed="true">YouTube</button>
              <button id="provider-facebook" type="button" aria-pressed="false">Facebook</button>
              <button id="watch-tv" type="button" aria-expanded="false" aria-controls="tv-guidance">TV Options</button>
              <span id="broadcast-state" role="status">Checking broadcast</span>
            </div>
            <div class="grip-video-shell" id="player-shell">
              <div id="waiting-design">
                <div class="waiting-copy">
                  <span id="waiting-label">${escapeHtml(tenant.name)}</span>
                  <strong id="waiting-title">Watch Live</strong><span id="waiting-detail"></span>
                </div>
              </div>
              <iframe id="worship-player" title="YouTube broadcast" hidden allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
              <iframe id="facebook-player" title="Facebook broadcast" hidden allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
              <div id="facebook-mobile-handoff" class="facebook-mobile-handoff" hidden>
                <h2>Watch on Facebook</h2>
                <p>Open the broadcast in Facebook if the embedded player is unavailable.</p>
                <a id="facebook-mobile-link" target="_blank" rel="noopener noreferrer">Open Facebook broadcast ↗</a>
              </div>
            </div>
          </div>
          <section class="native-conversation" aria-label="Viewing options">
            <div class="viewing-mode-picker" role="group" aria-label="Viewing mode" aria-describedby="viewing-mode-help">
              <button id="watch-only" type="button" aria-pressed="true" aria-controls="conversation-panel">Watch Only</button>
              <button id="watch-participate" type="button" aria-pressed="false" aria-controls="conversation-panel">Watch &amp; Participate</button>
            </div>
            <p id="viewing-mode-help" role="status"></p>
            <div id="conversation-panel" hidden>
              <h3 id="conversation-title">Live Chat</h3>
              <div id="conversation-scroll" class="conversation-scroll" role="region" aria-label="Live chat" tabindex="0" hidden>
                <iframe id="conversation-frame" title="Official YouTube live chat" hidden referrerpolicy="strict-origin-when-cross-origin"></iframe>
              </div>
              <p id="chat-help" role="status"></p>
              <a class="native-conversation-link" id="youtube-chat-link" target="_blank" rel="noopener noreferrer" hidden>Open YouTube</a>
              <a class="native-conversation-link" id="facebook-chat-link" target="_blank" rel="noopener noreferrer" hidden>Open Facebook</a>
            </div>
          </section>
          <div class="video-support">
            <details id="facebook-recovery" class="video-details" hidden>
              <summary>Watch on Facebook</summary>
              <p>You can continue on Facebook if this embedded player fails. Your notes and Bible stay on this page.</p>
              <button id="reload-facebook" type="button" hidden disabled>Reload Facebook Video</button>
              <p id="facebook-recovery-status" role="status"></p>
              <a id="facebook-recovery-link" class="native-conversation-link" target="_blank" rel="noopener noreferrer">Open Facebook ↗</a>
            </details>
            <div class="grip-video-meta"><h2 id="gathering-name">Gather with us</h2><p id="broadcast-message" role="status">Checking broadcast availability…</p></div>
            <div class="grip-video-tools">
              <button class="btn" id="fullscreen" type="button">Full Screen</button>
              <button class="btn" id="share" type="button">Share Gathering</button>
              <a class="btn outline" id="open-broadcast" aria-describedby="broadcast-message" target="_blank" rel="noopener noreferrer" hidden>Open broadcast ↗</a>
              <a class="btn gold" href="${base}give.html">${escapeHtml(tenant.givingLabel)}</a>
            </div>
            <p id="viewport-help" class="viewport-help" role="status" hidden>Enlarge the window or close the keyboard to reach all controls.</p>
            <details class="video-details" id="tv-guidance">
              <summary>Watch on TV / Screen Sharing</summary>
              <p id="tv-provider-help"></p>
              <a id="tv-platform-link" class="native-conversation-link" target="_blank" rel="noopener noreferrer" hidden>Open broadcast</a>
              <p>Use the provider app’s AirPlay or casting controls when available. Screen mirroring may show your notes.</p>
              <a href="https://support.google.com/youtube/answer/7640706" target="_blank" rel="noopener noreferrer">YouTube TV and casting help ↗</a>
            </details>
            <p class="pip-help">Use your browser or video player controls for Picture-in-Picture when available.</p>
          </div>
        </section>
        <aside class="grip-form-card worship-notebook" aria-label="Service reading and notes">
          <div class="notebook-head">
            <span class="eyebrow" id="workspace-eyebrow">YOUR SERVICE WORKSPACE</span>
            <h2 id="workspace-title">Notes and Scripture</h2>
          </div>
          <div class="notebook-scroll" id="service-content">
            <section id="pastor" class="workspace-section" aria-labelledby="pastor-title">
              <h3 id="pastor-title">Published Sermon Notes</h3><div id="published-booklet-host"></div>
            </section>
            <section id="personal" class="workspace-section" aria-labelledby="personal-title">
              <h3 id="personal-title">My Personal Notes</h3>
              <div class="grip-notes-block">
                <p id="guest-status" role="status">Temporary notes stay in this page. Copy them before leaving.</p>
                <label id="guest-label" for="guest-notes">My Temporary Notes</label>
                <textarea id="guest-notes" maxlength="20000" autocomplete="off"></textarea>
                <button id="copy-notes" type="button">Copy Temporary Notes</button>
              </div>
            </section>
            <section id="bible" class="workspace-section" aria-labelledby="bible-title">
              <h3 id="bible-title">Bible / Scripture Reader</h3>
              <p class="reader-edition">World English Bible · Public domain</p>
              <form id="bible-form">
                <div class="bible-controls">
                  <label>Book<select id="bible-book" aria-label="Bible Book" disabled></select></label>
                  <label>Chapter<input id="bible-chapter" aria-label="Bible Chapter" type="number" min="1" max="150" value="1" inputmode="numeric" required></label>
                  <button type="submit" id="bible-read" disabled>Read Passage</button>
                </div>
              </form>
              <p id="bible-status" role="status">Opening the Scripture reader…</p>
              <article id="bible-passage" tabindex="0" aria-label="Bible passage"></article>
              <div class="bible-navigation">
                <button id="bible-previous" type="button" disabled>Previous Chapter</button>
                <button id="bible-next" type="button" disabled>Next Chapter</button>
              </div>
              <a class="scripture-credit" href="https://ebible.org/engwebp/copyright.htm" target="_blank" rel="noopener noreferrer">About this public-domain translation ↗</a>
            </section>
          </div>
          <div class="notebook-footer"><a href="${base}sermon-notes.html">Browse sermon notes</a></div>
        </aside>
      </div>
      <section class="gatherings" id="gatherings">
        <div><h2>Gathering Schedule</h2><p>${settings.schedule.length ? 'Loading gathering times…' : 'No gatherings have been scheduled.'}</p></div>
        <div class="schedule-grid"></div>
      </section>
    </div>
    <script type="application/json" id="tenant-watch-settings">${config}</script>`
  });
}

function renderBlock(block) {
  const text = escapeHtml(block.text);
  if (block.type === 'blank') return `<label>${text}<input type="text" maxlength="1000" autocomplete="off" placeholder="Reflect here (temporary)"></label>`;
  const tag = block.type === 'heading' ? 'h3' : sermonBlockTags[block.type];
  return `<${tag}>${text}</${tag}>`;
}

export function renderTenantSermonNotes(tenant) {
  const { sermonNotes } = normalizeTenantWatch(tenant.watch);
  const list = sermonNotes.map(note => `
      <article id="${note.id}">
        <h2>${escapeHtml(note.title)}</h2>
        <p><time datetime="${note.date}">${note.date}</time></p>
        ${note.blocks.map(renderBlock).join('\n        ')}
      </article>`).join('');
  return renderTenantPage(tenant, {
    title: 'Sermon Notes',
    active: 'notes',
    styles: ['/worship/tenant-watch.css'],
    content: `
    <section class="tenant-sermon-notes">
      <h1>Sermon Notes</h1>
      ${list || '<p>No sermon notes have been published.</p>'}
      <a href="/tenants/${tenant.slug}/watch.html">Open Watch Live</a>
    </section>`
  });
}
