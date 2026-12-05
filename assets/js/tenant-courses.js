const site = document.querySelector('[data-tenant-course-site]');

if (site) {
  const query = new URLSearchParams(location.search);
  const catalog = site.querySelector('[data-course-catalog]');
  const overviews = [...site.querySelectorAll('[data-course-overview]')];
  const lessons = [...site.querySelectorAll('[data-course-lesson]')];
  const unavailableDrafts = new Map();
  const overview = query.getAll('course').length === 1 &&
    overviews.find(view => view.dataset.courseOverview === query.get('course'));
  const lesson = overview && query.getAll('lesson').length === 1 && lessons.find(view =>
    view.dataset.courseSlug === overview.dataset.courseOverview && view.dataset.courseLesson === query.get('lesson'));

  function keyFor(lessonView) {
    return `global-propel:course:v1:${site.dataset.tenantCourseSite}:${lessonView.dataset.courseSlug}:${lessonView.dataset.courseLesson}`;
  }

  function readDraft(lessonView) {
    const key = keyFor(lessonView);
    try {
      const saved = unavailableDrafts.get(key) || JSON.parse(localStorage.getItem(key));
      return {
        answers: Array.isArray(saved?.answers) ? saved.answers : [],
        notes: typeof saved?.notes === 'string' ? saved.notes : '',
        completed: saved?.completed === true
      };
    } catch {
      return { answers: [], notes: '', completed: false };
    }
  }

  function showProgress() {
    for (const view of overviews) {
      const slug = view.dataset.courseOverview;
      const courseLessons = lessons.filter(item => item.dataset.courseSlug === slug);
      let count = 0;
      for (const item of courseLessons) {
        const completed = readDraft(item).completed;
        const status = view.querySelector(`[data-course-lesson-status="${item.dataset.courseLesson}"]`);
        status.textContent = completed ? 'Completed' : '';
        if (completed) count++;
      }
      for (const summary of site.querySelectorAll(`[data-course-completion="${slug}"]`)) {
        summary.textContent = `${count} of ${courseLessons.length} lessons completed`;
      }
    }
  }

  if (overview) {
    catalog.hidden = true;
    (lesson || overview).hidden = false;
    document.title = `${(lesson || overview).querySelector('h1').textContent} | ${document.title}`;
  }

  if (lesson) {
    const form = lesson.querySelector('[data-course-work]');
    const answers = [...form.querySelectorAll('[data-course-answer]')];
    const notes = form.querySelector('[data-course-notes]');
    const status = form.querySelector('[data-course-save-status]');
    const completion = form.querySelector('button[type="submit"]');
    const draft = readDraft(lesson);

    answers.forEach((field, index) => {
      const saved = draft.answers[index];
      if (typeof saved === 'string') field.value = saved;
    });
    notes.value = draft.notes;
    completion.hidden = draft.completed;
    if (draft.completed) status.textContent = 'Lesson complete.';

    function saveDraft(changedField, complete = false) {
      const saved = readDraft(lesson);
      if (changedField === notes) saved.notes = notes.value;
      if (changedField?.matches('[data-course-answer]')) saved.answers[Number(changedField.dataset.courseAnswer)] = changedField.value;
      if (complete) saved.answers = answers.map(answer => answer.value);
      saved.completed = saved.completed || complete;
      completion.hidden = saved.completed;
      const prefix = saved.completed ? 'Lesson complete. ' : '';
      const key = keyFor(lesson);
      try {
        localStorage.setItem(key, JSON.stringify(saved));
        unavailableDrafts.delete(key);
        status.textContent = `${prefix}Saved on this device.`;
      } catch {
        unavailableDrafts.set(key, saved);
        status.textContent = `${prefix}Your browser could not save this work. Keep this page open to continue.`;
      }
      if (complete) showProgress();
    }

    form.addEventListener('input', event => {
      if (!(event.target instanceof HTMLTextAreaElement)) return;
      event.target.setCustomValidity('');
      saveDraft(event.target);
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const unanswered = answers.find(answer => !answer.value.trim());
      if (unanswered) {
        unanswered.setCustomValidity('Enter an answer to complete the lesson.');
        unanswered.reportValidity();
        return;
      }
      saveDraft(null, true);
    });
  }

  showProgress();
  window.addEventListener('storage', showProgress);
}
