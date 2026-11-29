(() => {
  const kinds = {
    text: 'Text resource',
    pdf: 'PDF',
    video: 'Video',
    live: 'HLS stream',
    course: 'Course',
    registration: 'Special event registration'
  };

  function node(tag, text = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  let fieldId = 0;

  function field(form, label, tag, name, value = '') {
    const wrapper = node('label', label);
    const input = node(tag);
    input.name = name;
    input.value = value;
    input.id = 'authoring-field-' + ++fieldId;
    wrapper.htmlFor = input.id;
    form.append(wrapper, input);
    return input;
  }

  function button(parent, text, type = 'button') {
    const control = node('button', text);
    control.type = type;
    parent.append(control);
    return control;
  }

  window.PartnerPreviewAuthoring = function ({ panel, data, client, tenant, session, current, refresh, disposers }) {
    panel.append(node('h2', data.title + ' authoring'));
    const picker = field(panel, 'Resource', 'select', 'resource');
    picker.append(new Option('New resource', ''));
    for (const resource of data.resources) {
      picker.append(new Option(resource.title + ' (' + resource.status + ')', resource.id));
    }
    const editor = node('div');
    panel.append(editor);

    function render() {
      editor.replaceChildren();
      const resource = data.resources.find(item => item.id === picker.value);
      const draft = !resource || resource.status === 'draft';
      const form = node('form');
      editor.append(form);
      const kind = field(form, 'Resource type', 'select', 'kind');
      for (const [key, label] of Object.entries(kinds)) kind.append(new Option(label, key));
      kind.value = resource?.kind ?? 'text';
      kind.disabled = !!resource;

      const title = field(form, 'Title', 'input', 'title', resource?.title);
      const summary = field(form, 'Summary', 'textarea', 'summary', resource?.summary);
      const body = field(form, 'Content or event details', 'textarea', 'body', resource?.body);
      title.required = body.required = true;
      title.maxLength = 160;
      summary.maxLength = 500;
      body.maxLength = 20000;
      for (const input of [title, summary, body]) input.disabled = !draft;

      const lessons = node('fieldset');
      lessons.append(node('legend', 'Course lessons'));
      lessons.disabled = !draft;
      const rows = node('div');
      lessons.append(rows);
      const add = button(lessons, 'Add lesson');
      function addLesson(lesson = {}) {
        if (rows.childElementCount >= 50) return;
        const row = node('div');
        const lessonTitle = field(row, 'Lesson title', 'input', 'lessonTitle', lesson.title);
        const lessonBody = field(row, 'Lesson content', 'textarea', 'lessonBody', lesson.body);
        lessonTitle.required = lessonBody.required = true;
        lessonTitle.maxLength = 160;
        lessonBody.maxLength = 20000;
        button(row, 'Remove lesson').addEventListener('click', () => row.remove());
        rows.append(row);
      }
      add.addEventListener('click', () => addLesson());
      for (const lesson of resource?.lessons ?? []) addLesson(lesson);
      function toggleLessons() {
        lessons.hidden = kind.value !== 'course';
        lessons.disabled = lessons.hidden || !draft;
      }
      kind.addEventListener('change', toggleLessons);
      toggleLessons();
      form.append(lessons);

      const message = node('p');
      message.setAttribute('role', 'status');
      async function perform(action, failure) {
        if (!current()) return;
        const controls = [picker, ...editor.querySelectorAll('button')];
        const disabled = controls.map(item => item.disabled);
        for (const item of controls) item.disabled = true;
        message.textContent = '';
        try {
          await action();
        } catch {
          if (current()) message.textContent = failure;
        } finally {
          if (current()) controls.forEach((item, index) => { item.disabled = disabled[index]; });
        }
      }

      const scope = { p_tenant: tenant, p_resource: resource?.id ?? null, p_revision: resource?.revision ?? null };
      if (draft) {
        const save = button(form, 'Save draft', 'submit');
        form.addEventListener('submit', event => {
          event.preventDefault();
          if (save.disabled) return;
          perform(async () => {
            const { data: id, error } = await client.rpc('save_partner_resource', {
              ...scope, p_kind: kind.value, p_title: title.value, p_summary: summary.value, p_body: body.value,
              p_lessons: kind.value === 'course' ? Array.from(rows.children, row => ({
                title: row.querySelector('[name="lessonTitle"]').value,
                body: row.querySelector('[name="lessonBody"]').value
              })) : []
            });
            if (error || !id) throw new Error();
            if (current()) await refresh(id, 'Draft saved.');
          }, 'The draft could not be saved. Reload if it changed in another session.');
        });
      }

      if (resource && draft && ['pdf', 'video', 'live'].includes(resource.kind)) {
        const transfer = node('form');
        editor.append(transfer);
        const file = field(transfer, 'Private media file', 'input', 'media');
        file.type = 'file';
        file.required = true;
        file.accept = { pdf: '.pdf', video: '.mp4', live: '.m3u8,.ts' }[resource.kind];
        file.multiple = resource.kind === 'live';
        if (file.multiple) transfer.append(node('p', 'Use stream.m3u8 and segment-number.ts files. Segments upload first.'));
        const upload = button(transfer, 'Upload private media', 'submit');
        transfer.addEventListener('submit', event => {
          event.preventDefault();
          if (upload.disabled) return;
          perform(async () => {
            const files = Array.from(file.files).map(item => ({
              item, name: { pdf: 'document.pdf', video: 'video.mp4' }[resource.kind] ?? item.name
            }));
            files.sort((a, b) => Number(a.name === 'stream.m3u8') - Number(b.name === 'stream.m3u8'));
            const abort = new AbortController();
            const cancel = () => abort.abort();
            disposers.add(cancel);
            try {
              for (const { item, name } of files) {
                if (!current() || !/^(document[.]pdf|video[.]mp4|stream[.]m3u8|segment-[0-9]{1,12}[.]ts)$/.test(name)) throw new Error();
                const response = await fetch(`/api/partner-authoring/${tenant}/${resource.id}/${name}`, {
                  method: 'PUT', headers: { Authorization: 'Bearer ' + session.access_token },
                  body: item, signal: abort.signal, redirect: 'error'
                });
                if (!response.ok) throw new Error();
              }
              if (current()) {
                file.value = '';
                message.textContent = 'Media uploaded.';
              }
            } finally {
              disposers.delete(cancel);
            }
          }, 'Upload stopped. Check the file type, size, and whether that filename already exists.');
        });
      }

      if (resource && ['draft', 'published'].includes(resource.status)) {
        const publish = button(editor, draft ? 'Publish' : 'Return to draft');
        publish.addEventListener('click', () => perform(async () => {
          const { data: changed, error } = await client.rpc('set_partner_resource_publication', {
            ...scope, p_publish: draft
          });
          if (error || changed !== true) throw new Error();
          if (current()) await refresh(resource.id, draft ? 'Resource published.' : 'Resource returned to draft.');
        }, 'The status could not be changed. Check required media or lessons and reload if the draft changed.'));
      }
      editor.append(message);
    }

    picker.addEventListener('change', render);
    return (selected, feedback) => {
      picker.value = selected ?? '';
      render();
      if (feedback) editor.querySelector('p[role="status"]').textContent = feedback;
    };
  };
})();
