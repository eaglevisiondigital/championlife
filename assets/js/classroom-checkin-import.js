const aliases = {
  household_id: ['household id', 'family id'],
  household_name: ['household name', 'household', 'family name'],
  child_id: ['child id', 'child person id', 'person id', 'people id', 'planning center id', 'id'],
  first_name: ['child first name', 'first name', 'given name'],
  last_name: ['child last name', 'last name', 'family last name'],
  birth_date: ['child birth date', 'birth date', 'birthday', 'date of birth'],
  grade: ['child grade', 'grade', 'school grade'],
  allergies: ['child allergies', 'allergies', 'allergy'],
  medical_notes: ['child medical notes', 'medical notes', 'medical note', 'medical'],
  emergency_note: ['parent emergency note', 'emergency note', 'emergency notes'],
  own_treats: ['own treats', 'own treats from home'],
  adult_first_name: ['guardian first name', 'parent first name', 'primary contact first name', 'adult first name'],
  adult_last_name: ['guardian last name', 'parent last name', 'primary contact last name', 'adult last name'],
  adult_email: ['guardian email', 'parent email', 'primary contact email', 'adult email'],
  adult_phone: ['guardian phone', 'parent phone', 'primary contact phone', 'adult phone'],
  relationship: ['household relationship', 'relationship', 'household role', 'household position'],
  child: ['child', 'is child'],
  primary: ['household primary contact', 'is primary contact', 'primary contact'],
  email: ['email', 'email address', 'primary email', 'primary email address'],
  phone: ['phone', 'phone number', 'mobile phone', 'mobile phone number', 'primary phone', 'primary phone number']
};
const adultRelationships = new Set(['adult', 'primary contact', 'head', 'head of household', 'spouse', 'parent', 'guardian']);
const childRelationships = new Set(['child', 'son', 'daughter']);

function csvRows(source) {
  const text = source.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let closed = false;

  function finishField() {
    row.push(field.trim());
    field = '';
    closed = false;
  }

  function finishRow() {
    const blank = !row.length && !field && !closed;
    finishField();
    if (!blank) rows.push(row);
    row = [];
  }

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character !== '"') field += character;
      else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (character === ',') finishField();
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++;
      finishRow();
    } else if (character === '"') {
      if (field || closed) throw new Error('A quoted CSV field has invalid quoting.');
      quoted = true;
    } else if (!closed) field += character;
    else if (!/\s/.test(character)) throw new Error('A quoted CSV field has unexpected text after it.');
  }

  if (quoted) throw new Error('A quoted CSV field never closes.');
  if (field || row.length || closed) finishRow();
  return rows;
}

function isoDate(value) {
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
  return value;
}

function reject(code, message) {
  throw Object.assign(new Error(message), { reason: code });
}

function parseBoolean(value, label) {
  if (!value) return undefined;
  if (/^(y|yes|1|true)$/i.test(value)) return true;
  if (/^(n|no|0|false)$/i.test(value)) return false;
  reject('invalid_flag', `Invalid ${label} value.`);
}

function participant(get) {
  const birthDate = isoDate(get('birth_date'));
  if (birthDate) {
    const date = new Date(`${birthDate}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate.startsWith('0000') || isNaN(date) ||
        date.toISOString().slice(0, 10) !== birthDate || date > new Date()) {
      reject('invalid_birth_date', 'Invalid date of birth.');
    }
  }
  if (!get('child_id') || get('child_id').length > 100) reject('invalid_child_id', 'Missing or invalid child ID.');
  if (!get('first_name') || !get('last_name') || get('first_name').length > 100 || get('last_name').length > 100) {
    reject('invalid_child_name', 'A child needs a first and last name of up to 100 characters each.');
  }
  if (get('grade').length > 40) reject('invalid_grade', 'Grade exceeds 40 characters.');
  const allergies = [...new Set(get('allergies').split(/[|;]/).map(entry => entry.trim()).filter(Boolean))];
  if (allergies.length > 30 || allergies.some(label => label.length > 120) || allergies.join('').length > 2000 ||
      get('medical_notes').length > 2000 || get('emergency_note').length > 2000) {
    reject('profile_limit', 'An allergy, medical or emergency field exceeds the profile limit.');
  }
  return {
    child_id: get('child_id'),
    first_name: get('first_name'),
    last_name: get('last_name'),
    birth_date: birthDate || undefined,
    grade: get('grade') || undefined,
    allergies,
    medical_notes: get('medical_notes') || undefined,
    emergency_note: get('emergency_note') || undefined,
    own_treats: parseBoolean(get('own_treats'), 'own treats')
  };
}

function primaryContact(get, isChild) {
  const prefix = isChild ? 'adult_' : '';
  const first_name = get(prefix + 'first_name');
  const last_name = get(prefix + 'last_name');
  const email = get(prefix + 'email').toLowerCase();
  const phone = get(prefix + 'phone');
  if (isChild && !first_name && !last_name && !email && !phone) return null;
  if (!first_name || !last_name || first_name.length > 100 || last_name.length > 100 || (!email && !phone) ||
      (email && (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
      (phone && (phone.length > 40 || !/^\+?\d{7,15}$/.test(phone.replace(/[^0-9+]/g, ''))))) {
    reject('invalid_adult_contact', 'A named adult needs a valid email address or phone number.');
  }
  return { first_name, last_name, email, phone };
}

// Keep a record number for every input, including adults and excluded rows. Only
// the household payload goes to the RPC. Never log source values in diagnostics.
export function reviewPlanningCenterRows(source) {
  const [header, ...rows] = csvRows(source);
  if (!header || !rows.length) throw new Error('Choose a CSV that contains at least one child.');

  const fields = new Map();
  const unmapped = [];
  let childColumns = false;
  for (const [index, name] of header.entries()) {
    const normalized = name.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const key = Object.keys(aliases).find(candidate => aliases[candidate].includes(normalized));
    if (!key) {
      unmapped.push(name || `Column ${index + 1}`);
      continue;
    }
    if (fields.has(key)) throw new Error(`The CSV has more than one column for ${aliases[key][0]}.`);
    fields.set(key, index);
    if (['child_id', 'first_name', 'last_name'].includes(key) && normalized.startsWith('child ')) childColumns = true;
  }
  for (const key of ['household_id', 'child_id', 'first_name', 'last_name']) {
    if (!fields.has(key)) throw new Error(`Add the ${aliases[key][0]} column to this export.`);
  }

  const households = new Map();
  const children = new Map();
  const invalidPrimary = new Set();
  const rejected = [];
  for (const [index, row] of rows.entries()) {
    const record = index + 1;
    const get = key => row[fields.get(key)] || '';
    const id = get('household_id');
    let primary = false;
    try {
      if (!row.some(Boolean)) reject('empty_row', 'Empty record.');
      if (row.length !== header.length) reject('column_count', 'Wrong number of columns.');
      if (!id || id.length > 100) reject('invalid_household_id', 'Missing or invalid household ID.');
      const relation = get('relationship').toLowerCase();
      const childFlag = parseBoolean(get('child'), 'child');
      const relationshipChild = childRelationships.has(relation) ? true : adultRelationships.has(relation) ? false : undefined;
      if (childFlag !== undefined && relationshipChild !== undefined && childFlag !== relationshipChild) {
        reject('conflicting_role', 'Found conflicting Child and Household Relationship values.');
      }
      const isChild = childFlag ?? relationshipChild ?? (childColumns ? true : undefined);
      if (isChild === undefined) reject('missing_role', 'Each person needs a Child value or a recognized Household Relationship.');
      primary = !isChild && (['primary contact', 'head', 'head of household'].includes(relation) ||
        parseBoolean(get('primary'), 'primary contact'));
      if (isChild) children.set(get('child_id'), (children.get(get('child_id')) || 0) + 1);
      const child = isChild ? participant(get) : null;
      const adult = primaryContact(get, isChild);
      if (!households.has(id)) households.set(id, []);
      households.get(id).push({ record, name: get('household_name'), child, adult, primary });
    } catch (error) {
      if (!error.reason) throw error;
      if (primary) invalidPrimary.add(id);
      rejected.push({ record, code: error.reason, message: error.message });
    }
  }

  const entries = [];
  const contacts = new Map();
  const conflicts = new Set();
  for (const [id, members] of households) {
    const unique = members.filter(member => {
      if (!member.child || children.get(member.child.child_id) === 1) return true;
      rejected.push({ record: member.record, code: 'duplicate_child_id', message: 'Each child needs a unique child ID.' });
      return false;
    });
    const participants = unique.filter(member => member.child);
    const adults = unique.filter(member => member.adult && !member.child);
    const primary = adults.filter(member => member.primary);
    const guardians = participants.filter(member => member.adult);
    const candidates = guardians.length || primary.length ? [...primary, ...guardians] : adults;
    const adult = candidates[0]?.adult;
    const names = new Set(unique.map(member => member.name).filter(Boolean));
    const name = [...names][0] || `${adult?.last_name} Household`;
    try {
      if (!participants.length) reject('no_child', 'No eligible child in this household.');
      if (participants.length > 100) reject('household_limit', 'More than 100 children in one household.');
      if (invalidPrimary.has(id)) reject('invalid_adult_contact', 'Correct the listed primary adult before importing this household.');
      if (!adult) reject('missing_adult', 'Household needs a named primary adult with an email address or phone number.');
      if (names.size > 1 || name.length > 150) reject('household_name', 'Conflicting household names or name over 150 characters.');
      if (candidates.some(({ adult: other }) =>
        adult.first_name.toLowerCase() !== other.first_name.toLowerCase() ||
        adult.last_name.toLowerCase() !== other.last_name.toLowerCase() ||
        adult.email !== other.email || adult.phone.replace(/\D/g, '') !== other.phone.replace(/\D/g, ''))) {
        reject('ambiguous_adult', 'Different adults or contact details. Identify one primary adult.');
      }
      // Check the entire export before partitioning. Do not let separate RPCs
      // create two homes for the same contact or link an ambiguous child ID.
      for (const contact of [adult.email, adult.phone.replace(/\D/g, '')].filter(Boolean)) {
        if (contacts.has(contact)) conflicts.add(contacts.get(contact)).add(id);
        contacts.set(contact, id);
      }
      for (const member of adults) {
        if (member.adult !== adult) {
          rejected.push({ record: member.record, code: 'additional_adult', message: 'Only the primary adult can be imported.' });
        }
      }
      const records = unique.filter(member => member.child || member.adult === adult).map(member => member.record);
      entries.push({ records, row: { household_id: id, name, adult, children: participants.map(member => member.child) } });
    } catch (error) {
      if (!error.reason) throw error;
      for (const { record } of unique) rejected.push({ record, code: error.reason, message: error.message });
    }
  }
  const accepted = entries.filter(({ row, records }) => {
    if (!conflicts.has(row.household_id)) return true;
    for (const record of records) rejected.push({ record, code: 'shared_contact', message: 'Adult contact belongs to multiple source households.' });
    return false;
  });
  return { total: rows.length, accepted, rejected: rejected.sort((a, b) => a.record - b.record), unmapped };
}

// Existing callers that don't consume diagnostics must never get a partial export.
export function planningCenterHouseholds(source) {
  const { accepted, rejected } = reviewPlanningCenterRows(source);
  if (rejected.length) {
    const reasons = rejected.map(({ record, message }) => `Record ${record} — ${message}`);
    throw Object.assign(new Error(reasons.join('\n')), { rejected });
  }
  return accepted.map(entry => entry.row);
}

function verifyImportResult(rows, result, confirmed) {
  const fields = ['households_matched', 'households_created', 'children_matched', 'children_created',
    'children_with_allergies', 'children_with_notes'];
  if (!result || !fields.every(field => Number.isSafeInteger(result[field]) && result[field] >= 0) ||
      result.households_matched + result.households_created !== rows.length ||
      result.children_matched + result.children_created !== rows.reduce((n, row) => n + row.children.length, 0) ||
      !Array.isArray(result.changes) || result.changes.some(entry => !Array.isArray(entry?.fields)) ||
      (confirmed ? result.confirmation !== null : typeof result.confirmation !== 'string' || !result.confirmation)) {
    throw new Error('The server did not verify the full batch. Run a new dry run.');
  }
}

// A review token covers one atomic RPC. Keep families intact, bound the size
// of each plan and review ALL batches before making confirmation available.
export async function planPlanningCenterImport(source, request) {
  const { accepted, ...review } = reviewPlanningCenterRows(source);
  const batches = [];
  async function plan(entries) {
    const rows = entries.map(entry => entry.row);
    const records = entries.flatMap(entry => entry.records);
    try {
      const result = await request(rows);
      verifyImportResult(rows, result, false);
      batches.push({ records, rows, result });
    } catch (error) {
      // Isolate a rejected family without bypassing a cross-household conflict.
      // Authorization, network and unexpected errors block the entire dry run.
      if (!['22023', '23505'].includes(error.code)) throw error;
      if (entries.length > 1 && !error.message.includes('Source IDs or contact records overlap')) {
        const split = Math.floor(entries.length / 2);
        await plan(entries.slice(0, split));
        await plan(entries.slice(split));
        return;
      }
      const code = error.code === '23505' ? 'staff_reconciliation' : 'server_validation';
      for (const record of records) review.rejected.push({ record, code, message: error.message });
    }
  }
  let batch = [];
  let bytes = 0;
  let children = 0;
  const encoder = new TextEncoder();
  for (const entry of accepted) {
    const size = encoder.encode(JSON.stringify(entry.row)).length;
    if (batch.length && (batch.length >= 100 || bytes + size > 1_500_000 || children + entry.row.children.length > 150)) {
      await plan(batch);
      batch = [];
      bytes = children = 0;
    }
    batch.push(entry);
    bytes += size;
    children += entry.row.children.length;
  }
  if (batch.length) await plan(batch);
  review.rejected.sort((a, b) => a.record - b.record);
  return { ...review, batches };
}

export async function confirmPlanningCenterImport(review, request) {
  const saved = [];
  for (const { records, rows, result } of review.batches) {
    try {
      const data = await request(rows, result.confirmation);
      verifyImportResult(rows, data, true);
      saved.push({ records, result: data });
    } catch (error) {
      // A timeout can mean the write succeeded. Do not retry a consumed token
      // or describe the other batches as saved. Require a fresh dry run.
      return { ...review, batches: saved, failed: error };
    }
  }
  return { ...review, batches: saved };
}

const workspace = typeof document === 'undefined' ? null : document.getElementById('planning-center-workspace');
if (workspace) mountImporter(workspace);

function mountImporter(workspace) {
  const auth = window.ChampionLifeAuth;
  const status = document.getElementById('planning-center-status');
  const form = document.getElementById('planning-center-form');
  const organization = document.getElementById('planning-center-org');
  const file = document.getElementById('planning-center-file');
  const report = document.getElementById('planning-center-report');
  const review = document.getElementById('planning-center-review');
  const apply = document.getElementById('planning-center-apply');
  const signIn = document.getElementById('planning-center-sign-in');
  const requestedOrg = new URLSearchParams(location.search).get('org');
  const path = '/staff-classroom-import.html';
  const next = requestedOrg ? `${path}?org=${encodeURIComponent(requestedOrg)}` : path;
  let pending;
  let revision = 0;
  let actor;

  async function rpc(p_org, p_rows, p_confirmation = null) {
    const { data, error } = await auth.client.rpc('classroom_planning_center_import', { p_org, p_rows, p_confirmation });
    if (error) throw error;
    return data;
  }

  function clearReport() {
    revision++;
    pending = null;
    apply.hidden = true;
    report.hidden = true;
    report.replaceChildren();
  }

  function paragraph(text) {
    const node = document.createElement('p');
    node.textContent = text;
    return node;
  }

  function showResult(review, confirmed) {
    const { batches, rejected, unmapped, total, failed } = review;
    const count = key => batches.reduce((sum, { result }) => sum + result[key], 0);
    const saved = batches.reduce((sum, { records }) => sum + records.length, 0);
    const title = document.createElement('h2');
    title.textContent = failed ? 'Import interrupted' : confirmed ? 'Import complete' : 'Dry run';
    report.replaceChildren(title,
      paragraph(`Source records ${total}. ${confirmed ? 'Confirmed' : 'Ready'} ${saved}. Excluded ${rejected.length}.`),
      paragraph(`Households matched ${count('households_matched')}, created ${count('households_created')}.`),
      paragraph(`Children matched ${count('children_matched')}, created ${count('children_created')}.`),
      paragraph(`Children with allergies in this export ${count('children_with_allergies')}. Children with medical or emergency notes ${count('children_with_notes')}.`));
    if (unmapped.length) report.append(paragraph(`Unmapped columns — ${unmapped.join(', ')}.`));
    if (rejected.length) {
      const heading = document.createElement('h3');
      heading.textContent = 'Excluded records (first data record is 1)';
      report.append(heading);
      const groups = new Map();
      for (const { record, code, message } of rejected) {
        const label = `${code} — ${message}`;
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(record);
      }
      for (const [label, records] of groups) report.append(paragraph(`${label} (${records.length}) Records ${records.join(', ')}.`));
    }
    if (!confirmed && batches.length > 1) {
      report.append(paragraph(`Confirmation saves ${batches.length} separate batches. If one fails, earlier batches remain saved. Run a new dry run to reconcile them.`));
    }
    if (failed) {
      const verified = new Set([...batches.flatMap(batch => batch.records), ...rejected.map(item => item.record)]);
      const unconfirmed = Array.from({ length: total }, (_, i) => i + 1).filter(record => !verified.has(record));
      report.append(paragraph(`Save unconfirmed or not attempted for records ${unconfirmed.join(', ')}. Run a new dry run before retrying.`));
    }
    const changes = document.createElement('ul');
    for (const entry of batches.flatMap(({ result }) => result.changes)) {
      const item = document.createElement('li');
      item.textContent = `${entry.label} — ${entry.fields.join(', ')}`;
      changes.append(item);
    }
    const changeHeading = document.createElement('h3');
    changeHeading.textContent = confirmed ? 'Existing fields changed' : 'Existing fields that would change';
    report.append(changeHeading, changes.childElementCount ? changes : paragraph('None.'));
    report.hidden = false;
  }

  function safeError(error) {
    if (!error?.code) return error?.message || 'This request could not be completed.';
    if (['22023', '23505', '40001'].includes(error.code)) return error.message;
    if (error.code === '42501') return 'Classroom administrator access is required.';
    return 'The import is temporarily unavailable. Run a new dry run and try again.';
  }

  async function run(confirm) {
    const operation = revision;
    const org = organization.value;
    const request = async (rows, confirmation) => {
      if (operation !== revision || organization.value !== org) throw new Error('The import has changed.');
      return rpc(org, rows, confirmation);
    };
    review.disabled = apply.disabled = organization.disabled = file.disabled = true;
    try {
      if (!confirm) {
        const csv = file.files[0];
        if (!csv || csv.size > 2_000_000) throw new Error('Choose a CSV file under 2 MB.');
        const data = await planPlanningCenterImport(await csv.text(), request);
        if (operation !== revision) return;
        showResult(data, false);
        if (!data.batches.length) {
          status.textContent = 'No eligible records. Correct the exclusions and run a new dry run.';
          return;
        }
        pending = { org, data };
        apply.hidden = false;
        status.textContent = data.rejected.length
          ? 'Review the exclusions. Confirmation will save only the eligible records.'
          : 'Review the dry run before confirming this import.';
      } else if (pending?.org === org) {
        const { data } = pending;
        pending = null;
        const result = await confirmPlanningCenterImport(data, request);
        if (operation !== revision) return;
        clearReport();
        showResult(result, true);
        status.textContent = result.failed ? safeError(result.failed) : 'Import saved.';
      }
    } catch (error) {
      if (operation === revision) {
        status.textContent = safeError(error);
        pending = null;
        apply.hidden = true;
      }
    } finally {
      review.disabled = apply.disabled = organization.disabled = file.disabled = false;
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    clearReport();
    void run(false);
  });
  apply.addEventListener('click', () => void run(true));
  organization.addEventListener('change', clearReport);
  file.addEventListener('change', clearReport);
  window.addEventListener('pagehide', () => {
    clearReport();
    form.reset();
    workspace.hidden = true;
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });

  async function start() {
    if (!auth?.client) {
      status.textContent = 'Sign-in is temporarily unavailable.';
      return;
    }
    try {
      const user = await auth.getUser();
      if (!user) {
        signIn.href = '/discipleship-login.html?next=' + encodeURIComponent(next);
        signIn.hidden = false;
        status.textContent = 'Sign in with your Check-In administrator account.';
        return;
      }
      actor = user.id;
      auth.client.auth.onAuthStateChange((_event, session) => {
        if (session?.user?.id === actor) return;
        clearReport();
        form.reset();
        workspace.hidden = true;
        status.textContent = 'Sign in again to continue.';
        signIn.href = '/discipleship-login.html?next=' + encodeURIComponent(next);
        signIn.hidden = false;
      });
      const operation = revision;
      const data = await rpc(null, null);
      if (operation !== revision) return;
      if (!data.organizations.length) {
        status.textContent = 'Classroom administrator access is required.';
        return;
      }
      for (const item of data.organizations) {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.name;
        organization.append(option);
      }
      if (data.organizations.some(item => item.id === requestedOrg)) organization.value = requestedOrg;
      status.textContent = '';
      workspace.hidden = false;
    } catch (error) {
      status.textContent = safeError(error);
    }
  }
  void start();
}
