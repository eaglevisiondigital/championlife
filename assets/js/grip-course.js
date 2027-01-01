
(() => {
 function mount(root = document, options = {}) {
  const workspaces = [...root.querySelectorAll('.grip-workspace')];
  if (workspaces.length < 2) return mountWorksheet(root, options);
  for (const workspace of workspaces) mountWorksheet(workspace, options, workspaces);
 }

 function mountWorksheet(root, { partner, signal }, workspaces = [root]) {
  const form = root.querySelector('.grip-course-form');
  if (!form || signal?.aborted) return;

  const lesson = form.dataset.lesson || '1';
  const storageScope = partner ? `partner-${partner.scope}` : 'championlife';
  // Keep the original worksheet's draft and cloud question numbers, including
  // lesson 12 where the existing worksheet is Part 2.
  const offset = Number(form.dataset.answerOffset || 0);
  const draftBase = storageScope + '-grip-lesson-' + lesson;
  const storageKey = draftBase + (offset ? '-part-' + form.dataset.part : '') + '-draft-v1';
  const lessonLabel = lesson + (form.dataset.part ? ', Part ' + form.dataset.part : '');
  const otherPartsComplete = () => workspaces.every(section =>
    section === root || section.querySelector('.grip-form-card.completed'));
  const progressKey = storageScope + '-grip-progress-v1';
  const learnerKey = storageScope + '-grip-learner-id-v1';

  const saveStatus = root.querySelector('[data-grip-save-status]');
  const answeredEl = root.querySelector('[data-grip-answered]');
  const progressFill = root.querySelector('[data-grip-progress-fill]');
  const formMessage = root.querySelector('[data-grip-form-message]');
  const card = root.querySelector('.grip-form-card');
  const videoPanel = root.querySelector('.grip-video-panel');
  const videoShell = root.querySelector('.grip-video-shell');
  const stickyBtn = root.querySelector('[data-grip-sticky]');
  const miniBtn = root.querySelector('[data-grip-mini]');
  const fullscreenBtn = root.querySelector('[data-grip-fullscreen]');
  const clearBtn = root.querySelector('[data-grip-clear]');
  const printBtn = root.querySelector('[data-grip-print]');
  const downloadBtn = root.querySelector('[data-grip-download]');
  const emailBtn = root.querySelector('[data-grip-email]');
  const auth = partner?.auth || window.ChampionLifeAuth || null;
  const listen = (element, event, callback) => element?.addEventListener(event, callback, signal ? { signal } : undefined);

  let cloudUser = null;
  let remoteSaveTimer = null;
  let localTimer;
  signal?.addEventListener('abort', () => {
    clearTimeout(localTimer);
    clearTimeout(remoteSaveTimer);
  }, { once: true });

  function localLearnerId() {
    let id = localStorage.getItem(learnerKey);
    if (!id) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() :
        'grip-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
      localStorage.setItem(learnerKey, id);
    }
    return id;
  }

  const learnerField = form.querySelector('[name="learner-id"]');
  if (learnerField) learnerField.value = localLearnerId();

  function fieldsToObject() {
    const data = {};
    form.querySelectorAll('input, textarea, select').forEach(el => {
      if (!el.name || el.name === 'bot-field' || el.name === 'form-name') return;
      if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
      data[el.name] = el.value;
    });
    return data;
  }

  function questionInputs() {
    return [...form.querySelectorAll('[data-grip-answer]')];
  }

  function answerObject() {
    const out = {};
    questionInputs().forEach((input, idx) => {
      out[offset + idx + 1] = input.value.trim();
    });
    return out;
  }

  function profileObject() {
    return {
      firstName: (form.querySelector('[name="first-name"]')?.value || '').trim(),
      lastName: (form.querySelector('[name="last-name"]')?.value || '').trim(),
      email: (form.querySelector('[name="email"]')?.value || '').trim(),
      phone: (form.querySelector('[name="phone"]')?.value || '').trim()
    };
  }

  function updateProgress() {
    const inputs = questionInputs();
    const answered = inputs.filter(i => i.value.trim().length > 0).length;
    if (answeredEl) answeredEl.textContent = answered + ' of ' + inputs.length + ' answered';
    if (progressFill) progressFill.style.width = ((answered / Math.max(inputs.length,1)) * 100) + '%';
  }

  function setMessage(type, text) {
    if (!formMessage) return;
    formMessage.className = 'grip-form-message show ' + type;
    formMessage.textContent = text;
  }

  function clearMessage() {
    if (!formMessage) return;
    formMessage.className = 'grip-form-message';
    formMessage.textContent = '';
  }

  function localSaveLabel(prefix='Saved on this device') {
    if (!saveStatus) return;
    const time = new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
    saveStatus.textContent = prefix + ' · ' + time;
  }

  function saveDraft() {
    const payload = {
      lesson,
      savedAt: new Date().toISOString(),
      values: fieldsToObject()
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
    localSaveLabel(cloudUser ? 'Saved locally' : 'Saved on this device');
    updateProgress();
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const payload = JSON.parse(raw);
      const values = payload.values || {};
      // Preserve the retired prompts' draft separately. Questions 21–40 on
      // lessons 8 and 9 belonged to different prompts than the new Part 2.
      if (!offset && form.dataset.part && values.q21 !== undefined) {
        localStorage.setItem(draftBase + '-legacy-40-draft-v1', raw);
      }
      Object.entries(values).forEach(([name, value]) => {
        const el = form.elements.namedItem(name);
        if (!el || el instanceof RadioNodeList || name === 'source-page' || (form.dataset.part && name === 'lesson-title')) return;
        el.value = value;
      });
      if (form.dataset.part && values['completed-at']) card?.classList.add('completed');
      if (saveStatus && payload.savedAt) {
        const d = new Date(payload.savedAt);
        saveStatus.textContent = 'Draft restored · ' + d.toLocaleDateString() + ' ' +
          d.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
      }
    } catch (e) {}
  }

  function updateCourseProgressLocal() {
    let progress = {};
    try { progress = JSON.parse(localStorage.getItem(progressKey) || '{}'); } catch(e) {}
    progress[lesson] = {
      completed: true,
      completedAt: new Date().toISOString(),
      learnerId: cloudUser?.id || localLearnerId()
    };
    localStorage.setItem(progressKey, JSON.stringify(progress));
  }

  function cloudStateBox() {
    let box = root.querySelector('[data-grip-cloud-state]');
    if (box) return box;
    const profile = root.querySelector('.grip-profile');
    if (!profile) return null;
    box = document.createElement('div');
    box.className = 'grip-cloud-state';
    box.setAttribute('data-grip-cloud-state','');
    profile.insertAdjacentElement('afterbegin', box);
    return box;
  }

  function renderCloudState() {
    const box = cloudStateBox();
    if (!box) return;
    if (partner) {
      box.className = cloudUser ? 'grip-cloud-state signed-in' : 'grip-cloud-state';
      box.textContent = cloudUser ? 'Course progress syncs to your account.' : 'Course progress is unavailable.';
      return;
    }
    if (cloudUser) {
      box.className = 'grip-cloud-state signed-in';
      box.innerHTML =
        '<div><strong>Cloud Sync On</strong><span>Signed in as ' + escapeHtml(cloudUser.email || '') + '. Your answers can follow you across devices.</span></div>' +
        '<a href="my-discipleship.html">My Discipleship</a>';
    } else {
      const next = encodeURIComponent(location.pathname.split('/').pop() || ('getting-a-grip-' + lesson + '.html'));
      box.className = 'grip-cloud-state';
      box.innerHTML =
        '<div><strong>Want your progress on every device?</strong><span>Your work is safe on this device now. Sign in to also save it to your Champion Life account.</span></div>' +
        '<a href="discipleship-login.html?next=' + next + '">Sign In / Sync</a>';
    }
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, ch => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'
    })[ch]);
  }

  async function syncRemote(completed=false) {
    if (!auth || !cloudUser || signal?.aborted) return false;
    try {
      if (learnerField) learnerField.value = cloudUser.id;
      const lessonComplete = completed && otherPartsComplete();
      await auth.saveLesson({
        lessonNumber:Number(lesson),
        answers:answerObject(),
        status: lessonComplete ? 'completed' : 'in_progress',
        completed: lessonComplete,
        profile:profileObject()
      });
      if (saveStatus) {
        const time = new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
        saveStatus.textContent = completed ? 'Submitted & synced · ' + time : 'Cloud saved · ' + time;
      }
      return true;
    } catch (e) {
      if (saveStatus) saveStatus.textContent = 'Saved locally · cloud retry needed';
      return false;
    }
  }

  function scheduleRemoteSave() {
    if (!cloudUser) return;
    clearTimeout(remoteSaveTimer);
    remoteSaveTimer = setTimeout(() => syncRemote(false), 1000);
  }

  function scheduleSave() {
    clearTimeout(localTimer);
    localTimer = setTimeout(() => {
      saveDraft();
      scheduleRemoteSave();
    }, 350);
  }

  async function restoreRemote() {
    if (!auth) {
      renderCloudState();
      return;
    }
    try {
      cloudUser = await auth.getUser();
      if (signal?.aborted) return;
      renderCloudState();
      if (!cloudUser) return;

      if (learnerField) learnerField.value = cloudUser.id;
      const data = await auth.loadLesson(Number(lesson));
      if (!data || signal?.aborted) return;

      const profile = data.profile || {};
      const map = {
        'first-name': profile.first_name || '',
        'last-name': profile.last_name || '',
        'email': profile.email || data.user.email || '',
        'phone': profile.phone || ''
      };
      Object.entries(map).forEach(([name,value]) => {
        const el = form.querySelector('[name="' + name + '"]');
        if (el && !el.value.trim() && value) el.value = value;
      });

      (data.answers || []).forEach(row => {
        const input = form.querySelector('[name="q' + (row.question_number - offset) + '"]');
        if (input && !input.value.trim()) input.value = row.answer || '';
      });

      if (data.progress?.status === 'completed' && card &&
          (!form.dataset.part || questionInputs().every(input => input.value.trim()))) {
        card.classList.add('completed');
      }

      saveDraft();
      updateProgress();
      if (saveStatus) saveStatus.textContent = 'Cloud progress loaded';
    } catch (e) {
      renderCloudState();
    }
  }

  function qaText() {
    const profile = fieldsToObject();
    const lines = [
      'Getting a Grip on the Basics - Lesson ' + lessonLabel,
      '',
      'Name: ' + ((profile['first-name'] || '') + ' ' + (profile['last-name'] || '')).trim(),
      'Email: ' + (profile.email || ''),
      'Phone: ' + (profile.phone || ''),
      ''
    ];
    let questionNumber = 0;
    form.querySelectorAll('.grip-question-group-heading, .grip-question').forEach(q => {
      if (q.classList.contains('grip-question-group-heading')) {
        lines.push(q.textContent.trim(), '');
        questionNumber = 0;
        return;
      }
      questionNumber++;
      const label = q.querySelector('label');
      const input = q.querySelector('[data-grip-answer]');
      lines.push(questionNumber + '. ' + (label ? label.dataset.questionText || label.textContent.trim() : ''));
      lines.push('Answer: ' + (input ? input.value.trim() : ''));
      lines.push('');
    });
    const notes = form.querySelector('[name="notes"]');
    if (notes && notes.value.trim()) {
      lines.push('Notes:');
      lines.push(notes.value.trim());
      lines.push('');
    }
    return lines.join('\n');
  }

  function downloadAnswers() {
    const blob = new Blob([qaText()], {type:'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'getting-a-grip-lesson-' + lessonLabel + '-answers.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function emailAnswers() {
    const email = (form.querySelector('[name="email"]')?.value || '').trim();
    if (!email) {
      setMessage('error', 'Enter your email address first so we can prepare your email copy.');
      return;
    }
    const subject = encodeURIComponent('My Getting a Grip Lesson ' + lessonLabel + ' Answers');
    const text = qaText();
    if (text.length > 6500) {
      window.alert('This lesson is too long to open as a complete email. Use Download My Answers and attach the file instead.');
      return;
    }
    const body = encodeURIComponent(text);
    window.location.href = 'mailto:' + encodeURIComponent(email) + '?subject=' + subject + '&body=' + body;
  }

  listen(form, 'input', scheduleSave);
  listen(form, 'change', scheduleSave);

  listen(form, 'submit', async (e) => {
    e.preventDefault();
    clearMessage();
    if (!form.reportValidity()) {
      setMessage('error', 'Please complete your contact information and all ' + questionInputs().length + ' lesson questions before submitting.');
      return;
    }

    saveDraft();
    const completedAt = form.querySelector('[name="completed-at"]');
    if (completedAt) completedAt.value = new Date().toISOString();

    const submit = form.querySelector('[type="submit"]');
    const original = submit ? submit.textContent : '';
    if (submit) {
      submit.disabled = true;
      submit.textContent = 'Submitting lesson...';
    }

    try {
      if (partner) {
        if (!await syncRemote(true)) throw new Error('Submission failed');
      } else {
        const body = new URLSearchParams(new FormData(form)).toString();
        const res = await fetch('/', {
          method:'POST',
          headers:{'Content-Type':'application/x-www-form-urlencoded'},
          body
        });
        if (!res.ok) throw new Error('Submission failed');
        if (cloudUser) await syncRemote(true);
      }

      if (signal?.aborted) return;
      if (otherPartsComplete()) updateCourseProgressLocal();
      saveDraft();
      if (card) card.classList.add('completed');

      const where = partner ? 'your account' : cloudUser ? 'Champion Life and your discipleship account' : 'Champion Life and this device';
      setMessage('success', 'Lesson ' + lessonLabel + ' has been submitted and saved to ' + where + '.');
      root.querySelector('.grip-complete')?.scrollIntoView({behavior:'smooth', block:'center'});
    } catch (err) {
      if (completedAt) completedAt.value = '';
      setMessage('error', 'We could not submit the lesson right now. Your answers are still saved on this device. Please try again.');
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.textContent = original;
      }
    }
  });

  const videoChoices = [...root.querySelectorAll('[data-grip-video]')];
  const activeVideoLabel = root.querySelector('[data-grip-video-label]');
  const castLink = videoPanel?.querySelector('.grip-tv');
  const currentVideo = videoShell?.querySelector('iframe');
  videoChoices.forEach(button => listen(button, 'click', () => {
    const id = button.dataset.gripVideo;
    if (!currentVideo || !/^[A-Za-z0-9_-]{11}$/.test(id) || button.getAttribute('aria-pressed') === 'true') return;
    currentVideo.title = button.dataset.gripVideoTitle;
    currentVideo.src = 'https://www.youtube.com/embed/' + id;
    if (activeVideoLabel) activeVideoLabel.textContent = 'Week ' + button.dataset.gripVideoWeek + ' Video';
    if (castLink) castLink.href = 'https://www.youtube.com/watch?v=' + id;
    videoChoices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
  }));

  listen(stickyBtn, 'click', () => {
    videoPanel?.classList.toggle('not-sticky');
    const off = videoPanel?.classList.contains('not-sticky');
    stickyBtn.textContent = off ? 'Keep Video Visible' : 'Video Stays Visible';
  });

  listen(miniBtn, 'click', () => {
    videoPanel?.classList.toggle('is-mini');
    const mini = videoPanel?.classList.contains('is-mini');
    miniBtn.textContent = mini ? 'Expand Video' : 'Minimize Video';
  });

  listen(fullscreenBtn, 'click', async () => {
    try {
      if (videoShell?.requestFullscreen) await videoShell.requestFullscreen();
      else if (videoShell?.webkitRequestFullscreen) videoShell.webkitRequestFullscreen();
    } catch (e) {}
  });

  listen(clearBtn, 'click', () => {
    if (!confirm('Clear the saved answers for this lesson on this device? Cloud-saved answers will remain in your account.')) return;
    localStorage.removeItem(storageKey);
    form.reset();
    if (learnerField) learnerField.value = cloudUser?.id || localLearnerId();
    if (card) card.classList.remove('completed');
    clearMessage();
    if (saveStatus) saveStatus.textContent = cloudUser ? 'Cloud copy still available' : 'New draft';
    updateProgress();
  });

  listen(printBtn, 'click', () => {
    const others = workspaces.filter(section => section !== root);
    others.forEach(section => section.style.display = 'none');
    try { window.print(); }
    finally { others.forEach(section => section.style.removeProperty('display')); }
  });
  listen(downloadBtn, 'click', downloadAnswers);
  listen(emailBtn, 'click', emailAnswers);

  restoreDraft();
  updateProgress();
  restoreRemote();
 }
 window.GripCourse = { mount };
 mount();
})();
