const aliases = {
  household_id: ['household id', 'family id'],
  household_name: ['household name', 'household', 'family name'],
  child_id: ['child id', 'child person id', 'person id', 'planning center id', 'id'],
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
  email: ['email', 'email address'],
  phone: ['phone', 'phone number', 'mobile phone']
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
    finishField();
    if (row.some(Boolean)) rows.push(row);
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

function parseBoolean(value, label, row) {
  if (!value) return undefined;
  if (/^(y|yes|1|true)$/i.test(value)) return true;
  if (/^(n|no|0|false)$/i.test(value)) return false;
  throw new Error(`Record ${row} has an invalid ${label} value.`);
}

export function planningCenterHouseholds(source) {
  const [header, ...rows] = csvRows(source);
  if (!header || !rows.length) throw new Error('Choose a CSV that contains at least one child.');
  if (rows.length > 1500) throw new Error('Upload at most 1,500 records per file.');

  const fields = new Map();
  let childColumns = false;
  for (const [index, name] of header.entries()) {
    const normalized = name.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const key = Object.keys(aliases).find(candidate => aliases[candidate].includes(normalized));
    if (!key) continue;
    if (fields.has(key)) throw new Error(`The CSV has more than one column for ${aliases[key][0]}.`);
    fields.set(key, index);
    if (['child_id', 'first_name', 'last_name'].includes(key) && normalized.startsWith('child ')) childColumns = true;
  }

  for (const key of ['household_id', 'child_id', 'first_name', 'last_name']) {
    if (!fields.has(key)) throw new Error(`Add the ${aliases[key][0]} column to this export.`);
  }

  const households = new Map();
  const children = new Set();
  for (const [index, row] of rows.entries()) {
    const record = index + 1;
    if (row.length !== header.length) throw new Error(`Record ${record} has the wrong number of columns.`);
    const get = key => row[fields.get(key)] || '';
    const externalId = get('household_id');
    if (!externalId) throw new Error(`Record ${record} needs a household ID.`);
    const household = households.get(externalId) ?? { household_id: externalId, name: '', adult: null, children: [] };
    const name = get('household_name');
    if (name && household.name && name !== household.name) {
      throw new Error(`Record ${record} lists a different name for the same household ID.`);
    }
    household.name ||= name;
    households.set(externalId, household);

    const relation = get('relationship').toLowerCase();
    const childFlag = parseBoolean(get('child'), 'child', record);
    let relationshipChild;
    if (childRelationships.has(relation)) relationshipChild = true;
    if (adultRelationships.has(relation)) relationshipChild = false;
    if (childFlag !== undefined && relationshipChild !== undefined && childFlag !== relationshipChild) {
      throw new Error(`Record ${record} has conflicting Child and Household Relationship values.`);
    }
    const isChild = childFlag ?? relationshipChild ?? (childColumns ? true : undefined);
    if (isChild === undefined) {
      throw new Error(`Record ${record} needs a Child value or a recognized Household Relationship.`);
    }
    const isAdult = !isChild;
    const adult = isAdult ? {
      first_name: get('first_name'), last_name: get('last_name'), email: get('email'), phone: get('phone')
    } : {
      first_name: get('adult_first_name'), last_name: get('adult_last_name'),
      email: get('adult_email'), phone: get('adult_phone')
    };
    if ((adult.email || adult.phone) && adult.first_name && adult.last_name) {
      const isPrimary = ['primary contact', 'head', 'head of household'].includes(relation);
      if (isAdult) {
        if (!household.adult || isPrimary) household.adult = adult;
      } else {
        const prior = household.adult;
        if (prior && (prior.email.toLowerCase() !== adult.email.toLowerCase() ||
            (!prior.email && prior.phone.replace(/\D/g, '') !== adult.phone.replace(/\D/g, '')))) {
          throw new Error(`Record ${record} lists a different primary adult for the same household.`);
        }
        household.adult = adult;
      }
    }
    if (isAdult) continue;

    const childId = get('child_id');
    if (!childId || children.has(childId) || !get('first_name') || !get('last_name')) {
      throw new Error(`Record ${record} needs a unique child ID and the child's first and last name.`);
    }
    children.add(childId);
    household.children.push({
      child_id: childId,
      first_name: get('first_name'),
      last_name: get('last_name'),
      birth_date: isoDate(get('birth_date')) || undefined,
      grade: get('grade') || undefined,
      allergies: [...new Set(get('allergies').split(/[|;]/).map(entry => entry.trim()).filter(Boolean))],
      medical_notes: get('medical_notes') || undefined,
      emergency_note: get('emergency_note') || undefined,
      own_treats: parseBoolean(get('own_treats'), 'own treats', record)
    });
  }

  const result = [...households.values()].filter(household => household.children.length);
  if (!result.length) throw new Error('The export does not contain any children.');
  for (const household of result) {
    if (!household.adult) throw new Error('Each imported household needs a named primary adult with an email address or phone number.');
    household.name ||= `${household.adult.last_name} Household`;
  }
  return result;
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

  function showResult(data, confirmed) {
    const title = document.createElement('h2');
    title.textContent = confirmed ? 'Import complete' : 'Dry run';
    report.replaceChildren(title,
      paragraph(`Households matched ${data.households_matched}, created ${data.households_created}.`),
      paragraph(`Children matched ${data.children_matched}, created ${data.children_created}.`),
      paragraph(`Children with allergies in this export ${data.children_with_allergies}. Children with medical or emergency notes ${data.children_with_notes}.`));
    const changes = document.createElement('ul');
    for (const entry of data.changes) {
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
    review.disabled = apply.disabled = true;
    try {
      if (!confirm) {
        const csv = file.files[0];
        if (!csv || csv.size > 2_000_000) throw new Error('Choose a CSV file under 2 MB.');
        const rows = planningCenterHouseholds(await csv.text());
        if (operation !== revision) return;
        const data = await rpc(organization.value, rows);
        if (operation !== revision) return;
        pending = { organization: organization.value, rows, confirmation: data.confirmation };
        showResult(data, false);
        apply.hidden = false;
        status.textContent = 'Review the dry run before confirming this import.';
      } else if (pending) {
        const data = await rpc(pending.organization, pending.rows, pending.confirmation);
        if (operation !== revision) return;
        clearReport();
        showResult(data, true);
        status.textContent = 'Import saved.';
      }
    } catch (error) {
      if (operation === revision) {
        status.textContent = safeError(error);
        pending = null;
        apply.hidden = true;
      }
    } finally {
      review.disabled = apply.disabled = false;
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
