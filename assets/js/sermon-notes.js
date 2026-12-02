import {loadBookletCatalog} from '/worship/public-bridge.mjs';

const date = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC'
});
const archiveDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC'
});
const services = {
  sunday: {name: 'Sunday Worship', description: 'Sunday worship’s interactive sermon booklet, preserved for you to revisit.'},
  wednesday: {name: 'Wednesday Worship', description: 'Wednesday evening’s interactive sermon booklet, preserved for you to revisit.'}
};
const byId = id => document.getElementById(id);

function archiveCard(booklet) {
  const card = document.createElement('article');
  card.className = 'sermon-archive-card';
  const label = document.createElement('small');
  label.textContent = archiveDate.format(new Date(booklet.serviceDate));
  const title = document.createElement('h3');
  title.textContent = booklet.title;
  const description = document.createElement('p');
  description.textContent = services[booklet.serviceType].description;
  const link = document.createElement('a');
  link.href = booklet.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Open ' + booklet.title;
  card.append(label, title, description, link);
  return card;
}

function showStatus(message) {
  const status = byId('sermon-notes-status');
  status.textContent = message;
  status.hidden = false;
}

try {
  const {current, archive} = await loadBookletCatalog();
  if (current) {
    const serviceDate = date.format(new Date(current.serviceDate));
    byId('sermon-notes-title').textContent = current.title + ' · ' + serviceDate;
    byId('sermon-notes-byline').textContent = current.speaker + ' · ' + services[current.serviceType].name;
    const frame = byId('sermon-booklet');
    frame.title = current.title + ' — ' + serviceDate + ' sermon booklet';
    frame.src = current.href;
    for (const link of document.querySelectorAll('[data-sermon-booklet-link]')) link.href = current.href;
    for (const element of document.querySelectorAll('[data-sermon-current]')) element.hidden = false;
  } else {
    showStatus('No current sermon booklet has been published yet.');
  }
  if (archive.length) {
    const list = byId('sermon-archive');
    list.replaceChildren(...archive.map(archiveCard));
    list.closest('section').hidden = false;
  }
} catch {
  showStatus('Sermon notes could not be loaded. Please try again in a moment.');
}
