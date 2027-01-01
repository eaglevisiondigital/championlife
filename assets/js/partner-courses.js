import './grip-course.js';

const gripPage = 'getting-a-grip';
const gripLesson = /^getting-a-grip-([1-9]|1[0-3])\.html$/;

function courseUrl(course, lesson) {
  const url = new URL(location.href);
  url.searchParams.set('view', 'courses');
  url.searchParams.delete('course');
  url.searchParams.delete('lesson');
  if (course) url.searchParams.set('course', course);
  if (lesson) url.searchParams.set('lesson', lesson);
  url.hash = '';
  return url.pathname + url.search;
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function showCatalog(root, courses) {
  const title = node('h2', 'Courses');
  if (!courses.length) {
    root.replaceChildren(title, node('p', 'No courses are available for this organization.'));
    return;
  }
  const list = node('ul', '', 'partner-course-list');
  for (const course of courses) {
    const item = node('li');
    item.append(node('h3', course.title));
    if (course.description) item.append(node('p', course.description));
    if (course.player === 'grip') {
      const link = node('a', 'Open course');
      link.href = courseUrl(course.id);
      link.dataset.partnerCourse = String(course.id);
      link.setAttribute('aria-label', `Open ${course.title}`);
      item.append(link);
    } else {
      item.append(node('p', 'The online player is unavailable for this course.'));
    }
    list.append(item);
  }
  root.replaceChildren(title, list);
}

// The public player reveals a template once its video ID is available.
// The Partner player removes page scripts and loads the two reviewed elements itself.
function revealLessonVideo(content) {
  const video = content.querySelector('template#lesson-video');
  const cast = content.querySelector('template#lesson-cast');
  const frame = video?.content.querySelector('iframe');
  const link = cast?.content.querySelector('a.grip-tv');
  const id = /^https:\/\/www\.youtube\.com\/embed\/([a-zA-Z0-9_-]{11})$/.exec(frame?.getAttribute('src'))?.[1];
  if (!id || !link) return;
  video.parentElement.querySelector('[data-video-pending]')?.remove();
  video.replaceWith(frame);
  link.href = `https://www.youtube.com/watch?v=${id}`;
  cast.replaceWith(link);
}

async function loadGripPage(course, lesson, signal) {
  // These are the reviewed public lesson templates used by the legacy routes.
  // Course IDs and URL input never choose a different source path.
  const response = await fetch(`/${gripPage}${lesson ? `-${lesson}` : ''}.html`, {
    signal, redirect: 'error'
  });
  if (!response.ok) throw new Error('Course page unavailable');
  const template = document.createElement('template');
  template.innerHTML = await response.text();
  const content = template.content.querySelector('main');
  if (!content) throw new Error('Course page unavailable');
  content.querySelectorAll('script, header, footer, .coming, .grip-consent').forEach(element => element.remove());
  revealLessonVideo(content);
  for (const frame of content.querySelectorAll('iframe[src^="https://www.youtube.com/embed/"]')) {
    // The embed needs the site origin; the workspace and its URL stay private.
    frame.referrerPolicy = 'origin';
  }
  const heading = content.querySelector('.page-hero h1');
  if (heading) {
    const courseHeading = node('h2', heading.textContent);
    heading.replaceWith(courseHeading);
  }

  for (const link of content.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    const next = gripLesson.exec(href)?.[1];
    if (next && Number(next) <= course.total_lessons) {
      link.href = courseUrl(course.id, next);
      link.dataset.partnerCourseLesson = next;
    } else if (href === `${gripPage}.html`) {
      link.href = courseUrl(course.id);
    } else if (href.startsWith('assets/downloads/grip/')) {
      link.href = `/${href}`;
    } else if (href !== '#part-2' && !href.startsWith('https://www.youtube.com/watch?v=')) {
      link.remove();
    }
  }

  for (const form of content.querySelectorAll('.grip-course-form')) {
    // Keep the shared worksheet, but use the scoped learner service for saves.
    form.method = 'dialog';
    form.removeAttribute('name');
    form.removeAttribute('data-netlify');
    form.removeAttribute('netlify-honeypot');
    form.querySelectorAll('[name="bot-field"], [name="form-name"]').forEach(element => element.remove());
    const copy = [
      ['.grip-profile > p', 'Use your contact information to keep your course progress in your account.'],
      ['.grip-device-note', 'Course answers sync to your account. Drafts are also saved in this browser.'],
      ['.grip-complete > p', 'Your course progress has been saved to your account.']
    ];
    for (const [selector, message] of copy) {
      const text = form.closest('.grip-form-card')?.querySelector(selector);
      if (text) text.textContent = message;
    }
  }

  const fragment = document.createDocumentFragment();
  fragment.append(...content.children);
  return fragment;
}

function gripAuth(client, organizationId, courseId, userId, signal) {
  async function getUser() {
    const { data, error } = await client.auth.getSession();
    const user = data?.session?.user;
    if (error || user?.id !== userId || signal?.aborted) throw new Error('Course access changed');
    return user;
  }

  async function lessonRequest(lesson, submission) {
    const user = await getUser();
    const { data, error } = await client.rpc('partner_grip_lesson', {
      p_org: organizationId,
      p_course: courseId,
      p_lesson: lesson,
      p_actor: user.id,
      p_submission: submission
    });
    if (error || signal?.aborted || !data) throw new Error('Lesson unavailable');
    return { ...data, user };
  }

  return {
    getUser,
    loadLesson: lesson => lessonRequest(lesson, null),
    saveLesson: ({ lessonNumber, answers, completed, profile }) =>
      lessonRequest(lessonNumber, { answers, completed, profile })
  };
}

export async function mountPartnerCourses(root, { client, organization, userId, signal }) {
  const params = new URLSearchParams(location.search);
  const id = params.get('course');
  const lesson = params.get('lesson');
  root.replaceChildren(node('p', 'Loading courses…'));
  try {
    const { data: courses, error } = await client.rpc('partner_course_catalog', { p_org: organization.id });
    if (signal?.aborted) return;
    if (error || !Array.isArray(courses)) throw new Error('Catalog unavailable');
    if (id === null && lesson === null) return showCatalog(root, courses);

    const course = courses.find(item => String(item.id) === id);
    if (params.getAll('course').length !== 1 || params.getAll('lesson').length > 1 ||
        course?.player !== 'grip' || (lesson !== null &&
        (!/^(?:[1-9]|1[0-3])$/.test(lesson) || Number(lesson) > course.total_lessons))) {
      throw new Error('Course unavailable');
    }

    const fragment = await loadGripPage(course, lesson, signal);
    if (signal?.aborted) return;
    const back = node('a', 'All courses');
    back.href = courseUrl();
    root.classList.add('partner-course-page');
    root.replaceChildren(back, fragment);
    const auth = gripAuth(client, organization.id, course.id, userId, signal);
    window.GripCourse.mount(root, { partner: { scope: `${organization.id}-${course.id}-${userId}`, auth }, signal });
  } catch {
    if (signal?.aborted) return;
    const back = node('a', 'All courses');
    back.href = courseUrl();
    root.replaceChildren(node('p', 'This course is unavailable.'), back);
  }
}
