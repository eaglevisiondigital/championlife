// Extend only the copied acceptance pages. Production source pages and both release manifests stay unchanged.
const surfaces = {
  'staff-people.html': 'assets/js/outreach-people.js',
  'staff-guests.html': 'assets/js/staff-guests.js',
  'staff-outreach-partners.html': 'assets/js/staff-outreach-partners.js'
};
export const communicationsAssets = ['assets/js/contact-communications.js', 'assets/css/contact-communications.css'];
export const communicationsSurfaces = new Set([...Object.keys(surfaces), ...Object.values(surfaces)]);

function before(source, anchor, code) {
  const index = source.indexOf(anchor);
  if (index === -1 || index !== source.lastIndexOf(anchor)) throw Error('Review the contact communications integration before building this preview.');
  return source.slice(0, index) + code + '\n' + source.slice(index);
}

export function renderCommunications(file, source) {
  if (Object.hasOwn(surfaces, file)) {
    const html = before(source, '</head>', ' <link rel="stylesheet" href="assets/css/contact-communications.css">');
    return before(html, '<script src="' + surfaces[file] + '"></script>', '<script src="assets/js/contact-communications.js"></script>');
  }
  if (file === surfaces['staff-people.html']) {
    return before(source, "  if(!tenantPreview)content.append(personLink('staff-serving.html','Serving Schedule',id));",
      "  if(p.id===id)window.ContactCommunications?.mount(content,{org,personId:p.id,userId:user.id,name:[p.first_name,p.last_name].filter(Boolean).join(' ')});");
  }
  if (file === surfaces['staff-outreach-partners.html']) {
    return before(source, " if(r.person_id){if(can('people.read'))",
      " if(r.person_id&&can('people.read'))window.ContactCommunications?.mount(content,{org,personId:r.person_id,userId:user.id,taskId:r.followup_task_id,workflowKey:'partner-follow-up'});");
  }
  if (file === surfaces['staff-guests.html']) {
    const guest = before(source, '    let followupRequest;',
      "    window.ContactCommunications?.mount(card,{org:context.org,personId,userId,name,workflowKey:'guest-follow-up',collapsed:true});");
    // Replace the old send and welcome resend buttons on both card types. No delivery queue in this preview.
    return before(guest, "      const button = el('button', label, { type: 'button' });",
      "      if (kind === 'followup' || kind === 'resend') return document.createDocumentFragment();");
  }
  throw Error('Unknown contact communications surface.');
}
