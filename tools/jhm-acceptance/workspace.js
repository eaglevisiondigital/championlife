(() => {
  'use strict';
  const auth = window.ChampionLifeAuth;
  const slug = 'jim-hockaday-ministries';
  const page = location.pathname.split('/').at(-1) || 'index.html';
  const workspace = document.querySelector('#workspace');
  const logout = document.querySelector('#logout');
  const nav = document.querySelector('nav');
  const heading = document.querySelector('h1');
  let generation = 0;
  let currentUser;
  let recheckPeople;

  function node(tag, text, attrs = {}) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
    return item;
  }
  function field(form, label, name, attrs = {}) {
    const item = node('label', label);
    const input = node('input', '', {name, ...attrs});
    item.append(input);
    form.append(item);
    return input;
  }
  function button(label, action) {
    const item = node('button', label, {type:'button'});
    item.addEventListener('click', action);
    return item;
  }
  function clear() {
    generation++;
    nav.replaceChildren();
    workspace.replaceChildren();
    logout.hidden = true;
    currentUser = null;
    recheckPeople = null;
    workspace.hidden = false;
  }
  function signIn() {
    clear();
    heading.textContent = 'Sign in';
    const form = node('form');
    const email = field(form, 'Acceptance account', 'email', {type:'email',autocomplete:'username',required:''});
    email.pattern = '[^@ ]+@example[.](test|invalid)';
    email.title = 'Use the approved synthetic acceptance account.';
    const password = field(form, 'Password', 'password', {type:'password',autocomplete:'current-password',required:''});
    const submit = node('button','Sign in',{type:'submit'});
    const status = node('p','',{role:'status'});
    form.append(submit, status);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        const {error} = await auth.client.auth.signInWithPassword({email:email.value.trim(), password:password.value});
        if (error) throw error;
        if (form.isConnected) await load();
      } catch {
        status.textContent = 'Sign-in failed. Check the acceptance account and password.';
      } finally {
        password.value = '';
        submit.disabled = false;
      }
    });
    workspace.replaceChildren(form);
  }

  function giving(data) {
    if (!data || data.payments_enabled !== false || data.frequencies?.join() !== 'monthly,once' ||
        data.currency !== 'USD' || data.label !== 'Partner Giving') {
      workspace.textContent = 'Giving configuration is unavailable.';
      return;
    }
    const form = node('form');
    const label = node('label', 'Frequency');
    const frequency = node('select');
    frequency.append(node('option','Monthly',{value:'monthly'}),node('option','Once',{value:'once'}));
    label.append(frequency);
    form.append(label);
    const amount = field(form, 'Amount in USD', 'amount',
      {type:'number',min:'0.01',step:'0.01',inputmode:'decimal',required:''});
    const summary = node('p','',{role:'status'});
    form.append(node('button','Preview gift',{type:'submit'}),summary);
    form.addEventListener('input', () => { summary.textContent = ''; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const value = new Intl.NumberFormat('en-US',{style:'currency',currency:data.currency}).format(amount.valueAsNumber);
      summary.textContent = value + ' ' + frequency.value + ' to Jim Hockaday Ministries. No payment or schedule was created.';
    });
    workspace.replaceChildren(node('p','Partner Only'),form);
  }

  async function people(org, grants, userId, token) {
    const allowed = permission => grants.some(g => g.organization_id === org && g.permission === permission && !g.department_ids);
    let request = 0;
    let selectedContact;
    const permissions = rows => rows.filter(g => g.organization_id === org && !g.department_ids)
      .map(g => g.permission).sort().join(',');
    // Keep unsaved text when a staff member changes tabs and returns with the same access.
    recheckPeople = async () => {
      const session = await auth.getSession();
      if (session?.user?.id !== userId || generation !== token) return false;
      const {data,error} = await auth.client.rpc('staff_workspace_context');
      if (error || !data?.organizations.some(item => item.id === org && item.slug === slug) ||
          permissions(data.grants) !== permissions(grants)) return false;
      if (selectedContact) {
        const latest = await rpc('detail',{person_id:selectedContact.id});
        if (latest.person?.organization_id !== org || latest.person?.updated_at !== selectedContact.updated_at) return false;
      }
      return true;
    };
    const active = revision => generation === token && request === revision;
    const start = () => {
      selectedContact = null;
      workspace.textContent = 'Loading contacts…';
      return ++request;
    };
    const rpc = async (action, payload) => {
      const {data,error} = await auth.client.rpc('people_workspace', {p_org:org,p_action:action,p_payload:payload});
      if (error || !data) throw Error('People unavailable');
      return data;
    };
    function unavailable(revision) {
      if (active(revision)) workspace.replaceChildren(node('p','Contact unavailable.'),button('Refresh', () => load()));
    }
    function editor(parent, person) {
      const form = node('form');
      const fields = {};
      for (const [key, label, type, max] of [
        ['first_name','First name','text',100],['last_name','Last name','text',100],
        ['email','Email','email',320],['phone','Phone','tel',40]
      ]) {
        const input = field(form,label,key,{type,maxlength:max});
        input.required = key.endsWith('_name');
        input.value = person?.[key] || '';
        fields[key] = input;
      }
      const submit = node('button',person ? 'Save changes' : 'Create contact',{type:'submit'});
      const status = node('p','',{role:'status'});
      form.append(submit,status);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled || !form.isConnected || generation !== token) return;
        const contact = Object.fromEntries(Object.entries(fields).map(([key,input]) => [key,input.value.trim()]));
        if (!contact.email && !contact.phone) {
          status.textContent = 'Enter an email or phone.';
          return;
        }
        submit.disabled = true;
        try {
          const {data,error} = await auth.client.rpc('jhm_save_contact',{
            p_organization_id:org,p_contact:contact,p_person_id:person?.id || null,p_updated_at:person?.updated_at || null
          });
          if (error || !data) throw error || Error();
          if (form.isConnected && generation === token) await detail(data);
        } catch (error) {
          status.textContent = error.code === '23505' ? 'Matching details found. Search People and review the existing contact.'
            : error.code === '40001' ? 'Someone changed this record. Reopen the contact before editing.'
            : 'Could not save. Check your access and the contact details.';
        } finally { submit.disabled = false; }
      });
      parent.append(form);
    }
    async function partnerTag(parent, person, revision) {
      if (!['tags.read','tags.manage','portal.manage'].every(allowed)) return;
      const status = node('p','',{role:'status'});
      parent.append(status);
      try {
        const {data:tag,error} = await auth.client.from('organization_tags').select('id')
          .eq('organization_id',org).eq('name','Partner').eq('active',true).single();
        if (!active(revision)) return;
        if (error || !tag) throw Error();
        const {data:current,error:readError} = await auth.client.from('organization_person_tags')
          .select('id,active,revision').eq('organization_id',org).eq('person_id',person.id).eq('tag_id',tag.id).maybeSingle();
        if (!active(revision)) return;
        if (readError) throw Error();
        status.textContent = current?.active ? 'Partner tag assigned.' : 'No Partner tag assigned.';
        const change = button(current?.active ? 'Remove Partner tag' : 'Assign Partner tag', async () => {
          if (!active(revision) || change.disabled) return;
          change.disabled = true;
          try {
            const table = auth.client.from('organization_person_tags');
            const result = current
              ? table.update({active:!current.active}).eq('organization_id',org).eq('person_id',person.id)
                .eq('id',current.id).eq('tag_id',tag.id).eq('revision',current.revision)
              : table.insert({organization_id:org,person_id:person.id,tag_id:tag.id});
            const {data,error} = await result.select('id').single();
            if (error || !data) throw Error();
            if (active(revision)) await detail(person.id);
          } catch {
            status.textContent = 'The tag change could not be confirmed. Reopen this contact.';
          }
        });
        parent.append(change);
      } catch { status.textContent = 'Partner tag information unavailable.'; }
    }
    async function detail(id) {
      const revision = start();
      try {
        const record = await rpc('detail',{person_id:id});
        if (!active(revision)) return;
        const person = record.person;
        if (person.id !== id || person.organization_id !== org) throw Error();
        selectedContact = person;
        const name = person.first_name + ' ' + person.last_name;
        const contact = node('article');
        const messages = node('section');
        workspace.replaceChildren(button('Back to People',() => list()),node('h2',name),contact,messages);
        if (record.can_edit && allowed('people.update')) editor(contact,person);
        else contact.append(node('p',[person.email,person.phone].filter(Boolean).join(' · ')));
        contact.append(node('p',record.portal_active ? 'Account link reviewed.' : 'A reviewed account link is required for Partner access.'));
        void partnerTag(contact,person,revision);
        if (window.ContactCommunications) {
          window.ContactCommunications.mount(messages,{org,personId:id,userId,name});
        } else messages.textContent = 'Message history is unavailable.';
      } catch { unavailable(revision); }
    }
    async function list(search = '', offset = 0) {
      const revision = start();
      try {
        const rows = await rpc('list',{search,page:offset});
        if (!active(revision)) return;
        if (!Array.isArray(rows)) throw Error();
        const form = node('form');
        const query = field(form,'Find a contact','search',{type:'search',maxlength:100});
        query.value = search;
        form.append(node('button','Search',{type:'submit'}));
        form.addEventListener('submit',event => {event.preventDefault(); void list(query.value.trim());});
        workspace.replaceChildren(form);
        if (allowed('people.create')) workspace.append(button('New contact',() => {
          workspace.replaceChildren(button('Back to People',() => list(search,offset)));
          editor(workspace);
        }));
        if (!rows.length) workspace.append(node('p','No matching contacts.'));
        for (const person of rows.slice(0,25)) {
          const article = node('article');
          article.append(button(person.first_name + ' ' + person.last_name,() => detail(person.id)),
            node('p',[person.email,person.phone].filter(Boolean).join(' · ')));
          workspace.append(article);
        }
        if (offset) workspace.append(button('Previous', () => list(search,offset-1)));
        if (rows.length > 25) workspace.append(button('Next', () => list(search,offset+1)));
      } catch { unavailable(revision); }
    }
    await list();
  }

  async function load() {
    clear();
    const token = generation;
    workspace.textContent = 'Checking access…';
    try {
      const session = await auth.getSession();
      if (generation !== token) return;
      if (!session?.user?.id || session.user.is_anonymous) return signIn();
      currentUser = session.user.id;
      logout.hidden = false;
      const [partner,staff] = await Promise.all([
        window.PartnerPlatformAccess.context(auth),
        auth.client.rpc('staff_workspace_context')
      ]);
      if (generation !== token) return;
      const member = partner?.organizations.find(org => org.slug === slug);
      const team = !staff.error && staff.data?.organizations.find(org => org.slug === slug);
      const canRead = team && staff.data.grants.some(g => g.organization_id === team.id && !g.department_ids && g.permission === 'people.read');
      const links = [];
      if (member && partner.userId === currentUser) links.push(['partner.html','Partner Only'],['giving.html','Partner Giving']);
      if (canRead) links.push(['people.html','People']);
      const selected = links.find(([path]) => path === page);
      for (const [path,label] of links) {
        const link = node('a',label,{href:path});
        if (path === page) link.setAttribute('aria-current','page');
        nav.append(link);
      }
      if (page === 'index.html' && links.length) {
        heading.textContent = 'Workspace';
        workspace.textContent = 'Choose an area above.';
        return;
      }
      if (!selected) {
        heading.textContent = 'Access required';
        workspace.textContent = 'This account does not have access to this area.';
        return;
      }
      heading.textContent = selected[1];
      if (page === 'people.html') return await people(team.id,staff.data.grants,currentUser,token);
      const {data,error} = await auth.client.rpc('jhm_partner_home');
      if (generation !== token) return;
      if (error || data?.organization_id !== member.id) throw Error();
      if (page === 'giving.html') return giving(data.giving);
      const catalog = await auth.client.rpc('partner_course_catalog',{p_org:member.id});
      if (generation !== token) return;
      if (catalog.error || !Array.isArray(catalog.data)) throw Error();
      workspace.replaceChildren(node('h2','Partner resources'));
      if (!data.resources.length) workspace.append(node('p','No resources have been published yet.'));
      for (const item of data.resources) {
        const article = node('article');
        article.append(node('h2',item.title),node('p',item.summary),node('p',item.body,{class:'resource'}));
        workspace.append(article);
      }
      if (catalog.data.length) workspace.append(node('h2','Courses'));
      for (const course of catalog.data) workspace.append(node('p',course.title),node('p',course.description));
    } catch {
      if (generation !== token) return;
      nav.replaceChildren();
      workspace.replaceChildren(node('p','Access could not be confirmed.'),button('Check again',load));
    }
  }
  if (!auth || !window.CHAMPION_LIFE_SUPABASE?.contactCommunicationsAcceptance) {
    workspace.textContent = 'Open the isolated acceptance site to continue.';
    return;
  }
  logout.addEventListener('click', async () => {
    clear();
    try {
      const {error} = await auth.client.auth.signOut({scope:'local'});
      if (error) throw error;
      signIn();
    } catch { workspace.textContent = 'Sign-out failed. Close this window and check your session.'; }
  });
  auth.client.auth.onAuthStateChange((event,session) => {
    if (event === 'SIGNED_OUT') return signIn();
    if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED' ||
        (event === 'SIGNED_IN' && session?.user?.id !== currentUser)) {
      clear();
      setTimeout(load,0);
    }
  });
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',event => { if (event.persisted) void load(); });
  document.addEventListener('visibilitychange',async () => {
    if (!currentUser) return;
    if (document.hidden) { workspace.hidden = true; return; }
    const token = generation;
    const keep = await recheckPeople?.().catch(() => false);
    if (generation !== token || document.hidden) return;
    if (keep) workspace.hidden = false;
    else void load();
  });
  void load();
})();
