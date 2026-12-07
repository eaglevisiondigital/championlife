import { mountPartnerBookStudy } from './partner-book-study.js';
import { mountPartnerCourses } from './partner-courses.js';

const studyShare = 'partner-study';
const reviewShare = 'partner-study-review';

function element(tag, text, attributes = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function route(view, details = {}) {
  return `${location.pathname}?${new URLSearchParams({ view, ...details })}`;
}

function listEntries(root, entries, readerOnly) {
  root.append(element('h2', readerOnly ? 'Free Books' : 'Book Studies'));
  const list = element('ul', '', { class: 'partner-course-list' });
  for (const entry of entries) {
    const item = element('li');
    item.append(element('h3', entry.title));
    if (entry.approval.toLowerCase() !== 'approved') {
      item.append(element('p', entry.approval, { class: 'study-approval' }));
    }
    item.append(element('a', readerOnly ? 'Open book' : 'Open study', {
      href: readerOnly ? route('books', { book: entry.id }) : route('courses', { study: entry.id }),
      'aria-label': `Open ${entry.title}`
    }));
    list.append(item);
  }
  root.append(list);
}

async function openBook(root, { client, organization, userId, signal, entry, readerOnly, chapterId, shareRef }) {
  const loadMessage = element('p', 'Loading book…', { role: 'status' });
  root.append(element('a', readerOnly ? 'All books' : 'All courses', { href: route(readerOnly ? 'books' : 'courses') }), loadMessage);
  const rpc = async (name, args) => {
    const request = client.rpc(name, { p_org: organization.id, ...args });
    const { data, error } = await request.abortSignal(signal);
    if (error || signal.aborted) throw new Error('Partner content unavailable');
    return data;
  };
  const approved = await rpc(readerOnly ? 'partner_shelf_book' : 'partner_book', { p_book: entry.id });
  const draft = !approved && !readerOnly && shareRef !== studyShare
    ? await rpc('partner_book_review', { p_book: entry.id })
    : null;
  const review = draft?.review === true;
  if (shareRef === reviewShare && !approved && !review) {
    loadMessage.replaceWith(element('p', 'This review chapter is unavailable.'));
    return;
  }
  const state = (chapter, submission) => rpc(review ? 'partner_study_review_state' : 'partner_study_state', {
    p_study: entry.id, p_chapter: chapter, p_actor: userId, p_submission: submission
  });
  const share = (chapter, action) => rpc(review ? 'partner_study_review_share' : 'partner_study_share', {
    p_study: entry.id, p_chapter: chapter, p_actor: userId, p_action: action
  });

  const content = review ? draft : approved;
  const chapters = Array.isArray(content?.chapters) ? content.chapters : [];
  const study = chapters.length
    ? { ...entry, ...content, approval: content.approval }
    : { ...entry, chapters };
  const progress = chapters.length ? (await state(null, null))?.position : null;
  if (signal.aborted) return;
  loadMessage.remove();
  mountPartnerBookStudy(root, {
    study, progress, chapterId, readerOnly, review, signal,
    loadWorkbook: chapter => state(chapter, null),
    saveProgress: ({ chapterId: chapter, page, answers, notes }) => page === undefined
      ? state(chapter, { answers, notes })
      : state(null, { chapterId: chapter, page }),
    shareUrl: chapter => route('courses', { study: entry.id, chapter, ref: review ? reviewShare : studyShare }),
    trackShare: chapter => share(chapter, 'shared')
  });
  if (shareRef && chapters.some(chapter => chapter.id === chapterId && chapter.workbook)) {
    const cleanUrl = new URL(location.href);
    cleanUrl.searchParams.delete('ref');
    history.replaceState(history.state, '', cleanUrl);
    if (shareRef === (review ? reviewShare : studyShare)) void share(chapterId, 'opened').catch(() => {});
  }
}

export async function mountPartnerContent(root, options) {
  const { preview, view, params } = options;
  const readerOnly = view === 'books';
  const entries = readerOnly ? preview.books : preview.studies;
  const selector = readerOnly ? 'book' : 'study';
  const entryId = params.get(selector);
  const entry = entries.find(item => item.id === entryId);
  const chapterId = params.get('chapter');
  const shareRef = params.get('ref');
  const hasVideo = params.has('course') || params.has('lesson');
  const allowed = new Set(['view', 'organization', selector, 'chapter', ...(readerOnly ? [] : ['course', 'lesson', 'ref'])]);

  if ([...params.keys()].some(key => !allowed.has(key) || params.getAll(key).length !== 1) ||
      (entryId !== null && !entry) || (chapterId !== null && (!entry || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(chapterId))) ||
      (shareRef !== null && (![studyShare, reviewShare].includes(shareRef) || !chapterId)) || (hasVideo && entry)) {
    root.replaceChildren(element('p', 'This resource is unavailable.'),
      element('a', readerOnly ? 'All books' : 'All courses', { href: route(view) }));
    return;
  }

  if (entry) return openBook(root, { ...options, entry, readerOnly, chapterId, shareRef });
  if (readerOnly) return listEntries(root, entries, true);
  const video = element('div');
  root.append(video);
  if (!hasVideo) listEntries(root, entries, false);
  await mountPartnerCourses(video, {
    ...options, courseSlug: `${options.organization.slug}-${preview.videoCourse}`,
    sourceRoot: '/partner-resources/', heading: 'Video Courses'
  });
}
