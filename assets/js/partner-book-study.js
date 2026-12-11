function element(tag, text = '', attributes = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function responseField(label, key, value, singleLine = false) {
  const maxlength = key === 'notes' ? '10000' : '2000';
  const input = singleLine
    ? element('input', '', { type: 'text', name: key, maxlength })
    : element('textarea', '', { name: key, rows: '3', maxlength });
  input.value = value || '';
  const field = element('label', label);
  field.append(input);
  return field;
}

function workbookPart(title) {
  const part = element('section', '', { class: 'study-workbook-part' });
  part.append(element('h4', title));
  return part;
}

function approvalNotice(approval) {
  if (approval?.toLowerCase() === 'approved') return '';
  if (approval?.toLowerCase() === 'pending') return 'Pending David’s approval.';
  return approval;
}

function renderManuscriptBlock(text) {
  if (text === '---') return element('hr');
  const heading = /^(#{1,6}) (.+)$/.exec(text);
  const tag = heading ? (heading[1].length > 2 ? 'h5' : 'h4') : 'p';
  const block = element(tag);
  const content = heading?.[2] ?? text;
  for (const [index, part] of content.split(/\*\*([^*]+)\*\*/).entries()) {
    block.append(index % 2 ? element('strong', part) : part);
  }
  return block;
}

function renderSharePoint(part, { study, chapter, shareUrl, trackShare, review }) {
  const workbook = chapter.workbook;
  const point = workbook.sharePoint === 'keyPoint' ? workbook.keyPoint : workbook.declaration;
  const card = element('figure', '', { class: 'study-share-card', 'data-study-share-card': '' });
  card.append(element('blockquote', point), element('figcaption', `${study.title} · ${chapter.title}`));
  const link = new URL(shareUrl(chapter.id), location.origin).href;
  const status = element('p', '', { class: 'study-status', role: 'status' });
  const copyLabel = review ? 'Copy review link' : 'Copy point and study link';
  let useNativeShare = typeof navigator.share === 'function';
  const shareLabel = review ? 'Share review link' : 'Share with a friend';
  const share = element('button', useNativeShare ? shareLabel : copyLabel, {
    type: 'button', 'data-study-share': ''
  });
  const message = review ? 'Here is a study chapter to review.' : `${point}\n\n${study.title} · ${chapter.title}`;
  share.addEventListener('click', async () => {
    status.replaceChildren();
    try {
      if (useNativeShare) await navigator.share({ title: study.title, text: message, url: link });
      else await navigator.clipboard.writeText(review ? link : `${message}\n${link}`);
      const mode = useNativeShare ? 'native' : 'copy';
      status.textContent = useNativeShare ? 'Study link shared.' : review ? 'Review link copied.' : 'Point and study link copied.';
      Promise.resolve().then(() => trackShare?.(chapter.id, mode)).catch(() => {});
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (useNativeShare) {
        useNativeShare = false;
        share.textContent = copyLabel;
        status.textContent = review ? 'You can copy the review link to share it.' : 'You can copy the point and study link to share it.';
      } else {
        status.append(element('a', 'Open the tracked study link', { href: link }));
      }
    }
  });
  const prompt = review
    ? 'Send the review link to one friend with review access and ask what this point means to them.'
    : 'Send this point to one friend and ask what it means to them.';
  part.append(card, element('p', prompt), share, status);
}

function renderWorkbook(panel, workbook, draft, onSave, shareOptions) {
  const form = element('form', '', { 'data-study-workbook': '' });
  const questions = workbookPart('Study questions');
  const blanks = workbookPart('Fill in the blank');
  const declaration = workbookPart('Faith declaration');
  const keyPoint = workbookPart('Key point');
  const sharePoint = workbookPart('Shareable point');
  for (const [index, question] of workbook.questions.entries()) {
    const key = `question-${index + 1}`;
    questions.append(responseField(question, key, draft.answers[key]));
  }
  questions.append(responseField('Notes', 'notes', draft.notes));
  for (const [index, blank] of workbook.blanks.entries()) {
    const key = `blank-${index + 1}`;
    blanks.append(responseField(blank, key, draft.answers[key], true));
  }
  declaration.append(element('p', workbook.declaration));
  keyPoint.append(element('p', workbook.keyPoint));
  renderSharePoint(sharePoint, shareOptions);

  const save = element('button', 'Save workbook', { type: 'submit' });
  const status = element('p', draft.dirty ? 'Unsaved changes.' : '', { class: 'study-status', role: 'status' });
  form.append(questions, blanks, declaration, keyPoint, sharePoint, save, status);
  form.addEventListener('input', event => {
    const { name, value } = event.target;
    if (name === 'notes') draft.notes = value;
    else draft.answers[name] = value;
    draft.dirty = true;
    draft.revision++;
    status.textContent = 'Unsaved changes.';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (draft.saving) return;
    save.disabled = true;
    draft.saving = true;
    const revision = draft.revision;
    status.textContent = 'Saving workbook…';
    try {
      await onSave({ answers: { ...draft.answers }, notes: draft.notes });
      draft.dirty = draft.revision !== revision;
      status.textContent = draft.dirty ? 'Unsaved changes.' : 'Workbook saved.';
    } catch {
      status.textContent = 'The workbook could not be saved. Try again.';
    } finally {
      draft.saving = false;
      save.disabled = false;
    }
  });
  panel.replaceChildren(element('h3', `${shareOptions.chapter.title} workbook`), form);
}

export function mountPartnerBookStudy(root, {
  study, progress, loadWorkbook, saveProgress, chapterId, shareUrl, trackShare, readerOnly = false, review = false, signal
}) {
  if (signal?.aborted) return;
  const { title, chapters } = study;
  const manuscript = review || study.format === 'manuscript';
  const heading = element('h2', title);
  root.append(heading);
  if (study.description) root.append(element('p', study.description, { class: 'study-description' }));
  const studyApproval = approvalNotice(study.approval);
  if (studyApproval) root.append(element('p', studyApproval, { class: 'study-approval' }));
  if (!chapters.length) {
    if (!studyApproval) root.append(element('p', 'The book is currently unavailable.'));
    return;
  }

  let chapterIndex = chapters.findIndex(chapter => chapter.id === (chapterId ?? progress?.chapterId));
  if (chapterId != null && chapterIndex < 0) {
    root.append(element('p', 'This chapter is unavailable.'));
    return;
  }
  chapterIndex = Math.max(0, chapterIndex);
  let page = progress?.chapterId === chapters[chapterIndex].id && Number.isInteger(progress.page) &&
    progress.page >= 0 && progress.page < chapters[chapterIndex].pages.length ? progress.page : 0;
  const drafts = new Map();
  let positionQueue = Promise.resolve();
  let positionRevision = 0;
  const layout = element('div', '', { class: readerOnly ? 'study-layout study-layout-reader-only' : 'study-layout' });
  let workbookPanel;
  const reader = element('section', '', { class: 'study-reader', 'aria-label': 'Digital book reader' });
  const readerHeader = element('header', '', { class: 'study-reader-header' });
  const select = element('select', '', { 'data-study-chapter': '' });
  const label = element('label', 'Chapter');
  label.append(select);
  readerHeader.append(label);
  for (const [index, chapter] of chapters.entries()) {
    select.append(element('option', chapter.title, { value: String(index) }));
  }
  const body = element('div', '', {
    class: manuscript ? 'study-reader-page study-reader-manuscript' : 'study-reader-page', tabindex: '0', 'data-study-page': ''
  });
  const footer = element('footer', '', { class: 'study-reader-footer' });
  const previous = element('button', 'Previous', { type: 'button', 'data-study-previous': '' });
  const next = element('button', 'Next', { type: 'button', 'data-study-next': '' });
  const pageNumber = element('span', '', { 'aria-live': 'polite', 'data-study-page-number': '' });
  const positionStatus = element('p', '', { class: 'study-status', role: 'status' });
  footer.append(previous, pageNumber, next);
  reader.append(readerHeader, body, footer, positionStatus);
  layout.append(reader);
  root.append(layout);

  function showReader() {
    const chapter = chapters[chapterIndex];
    const current = chapter.pages[page];
    select.value = String(chapterIndex);
    body.replaceChildren(element('h3', chapter.title));
    const approval = approvalNotice(current?.approval ?? chapter.approval ?? study.approval);
    if (approval) body.append(element('p', approval, { class: 'study-approval' }));
    for (const paragraph of current?.paragraphs ?? []) body.append(manuscript ? renderManuscriptBlock(paragraph) : element('p', paragraph));
    if (!approval && !current?.paragraphs?.length) body.append(element('p', 'This chapter is currently unavailable.'));
    body.scrollTop = 0;
    pageNumber.textContent = chapter.pages.length ? `Page ${page + 1} of ${chapter.pages.length}` : '';
    previous.disabled = chapterIndex === 0 && page === 0;
    next.disabled = chapterIndex === chapters.length - 1 && page + 1 >= chapter.pages.length;
    previous.setAttribute('aria-label', page > 0 ? 'Previous page' : 'Previous chapter');
    next.setAttribute('aria-label', page + 1 < chapter.pages.length ? 'Next page' : 'Next chapter');
  }

  async function showWorkbook(panel, chapter) {
    panel.replaceChildren(element('h3', `${chapter.title} workbook`));
    if (!chapter.workbook) {
      panel.append(element('p', 'The chapter workbook is currently unavailable.'));
      return;
    }
    let draft = drafts.get(chapter.id);
    if (!draft) {
      panel.append(element('p', 'Loading workbook…', { role: 'status' }));
      try {
        const saved = await loadWorkbook(chapter.id);
        if (!panel.isConnected || signal?.aborted) return;
        draft = { answers: saved?.answers || {}, notes: saved?.notes || '', dirty: false, revision: 0, saving: false };
        drafts.set(chapter.id, draft);
      } catch {
        if (!panel.isConnected || signal?.aborted) return;
        const retry = element('button', 'Retry loading workbook', { type: 'button' });
        retry.addEventListener('click', () => void showWorkbook(panel, chapter));
        panel.lastElementChild.replaceWith(element('p', 'The workbook could not be loaded.'), retry);
        return;
      }
    }
    renderWorkbook(panel, chapter.workbook, draft,
      submission => saveProgress({ chapterId: chapter.id, ...submission }),
      { study, chapter, shareUrl, trackShare, review });
  }

  function showChapterWorkbook() {
    if (readerOnly) return;
    const panel = element('div', '', { class: 'study-workbook', 'aria-label': 'Chapter workbook' });
    if (workbookPanel) workbookPanel.replaceWith(panel);
    else layout.append(panel);
    workbookPanel = panel;
    void showWorkbook(panel, chapters[chapterIndex]);
  }

  function savePosition(chapter, currentPage) {
    if (!saveProgress || !chapter.pages.length) return;
    const revision = ++positionRevision;
    positionStatus.textContent = '';
    positionQueue = positionQueue.then(async () => {
      if (signal?.aborted || revision !== positionRevision) return;
      try {
        await saveProgress({ chapterId: chapter.id, page: currentPage });
      } catch {
        if (signal?.aborted || revision !== positionRevision) return;
        const retry = element('button', 'Retry saving position', { type: 'button' });
        retry.addEventListener('click', () => savePosition(chapter, currentPage));
        positionStatus.append(retry);
      }
    });
  }

  function goTo(index, newPage = 0) {
    const changedChapter = chapterIndex !== index;
    chapterIndex = index;
    page = newPage;
    showReader();
    if (changedChapter) showChapterWorkbook();
    const chapter = chapters[chapterIndex];
    if (chapterId != null && changedChapter) {
      const url = new URL(location.href);
      url.searchParams.set('chapter', chapter.id);
      history.replaceState(history.state, '', url);
    }
    savePosition(chapter, page);
  }

  select.addEventListener('change', () => goTo(Number(select.value)));
  previous.addEventListener('click', () => {
    if (page > 0) return goTo(chapterIndex, page - 1);
    const previousChapter = chapters[chapterIndex - 1];
    if (previousChapter) goTo(chapterIndex - 1, Math.max(0, previousChapter.pages.length - 1));
  });
  next.addEventListener('click', () => {
    if (page + 1 < chapters[chapterIndex].pages.length) return goTo(chapterIndex, page + 1);
    if (chapterIndex + 1 < chapters.length) goTo(chapterIndex + 1);
  });
  showReader();
  showChapterWorkbook();
  if (chapterId != null && progress?.chapterId !== chapters[chapterIndex].id) savePosition(chapters[chapterIndex], page);
}
