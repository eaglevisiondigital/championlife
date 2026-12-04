import { escapeHtml, renderTenantPage } from './tenant-page.mjs';

const courseUrl = (slug, lesson) => '?' + new URLSearchParams({ course: slug, ...(lesson ? { lesson } : {}) });

function courseCard(course) {
  return `<article class="tenant-course-card">
    <h2>${escapeHtml(course.title)}</h2>
    <p>${escapeHtml(course.description)}</p>
    <p class="tenant-course-status" data-course-completion="${course.slug}">${course.lessons.length} lessons</p>
    <a href="${escapeHtml(courseUrl(course.slug))}">View course</a>
  </article>`;
}

function courseOverview(course) {
  return `<section class="tenant-course-view" data-course-overview="${course.slug}" hidden>
    <a href="courses.html">All courses</a>
    <h1>${escapeHtml(course.title)}</h1>
    <p>${escapeHtml(course.description)}</p>
    <p class="tenant-course-status" data-course-completion="${course.slug}">${course.lessons.length} lessons</p>
    <ol class="tenant-course-lesson-list">
      ${course.lessons.map((lesson, index) => `<li>
        <a href="${escapeHtml(courseUrl(course.slug, index + 1))}">${escapeHtml(lesson.title)}</a>
        <span class="tenant-course-status" data-course-lesson-status="${index + 1}"></span>
      </li>`).join('\n')}
    </ol>
  </section>`;
}

function courseLesson(course, lesson, index) {
  const number = index + 1;
  const video = lesson.videoId ? `<div class="tenant-course-video">
    <iframe src="https://www.youtube-nocookie.com/embed/${lesson.videoId}" title="${escapeHtml(lesson.title)} video"
      loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
  </div>` : '';

  return `<section class="tenant-course-view" data-course-lesson="${number}" data-course-slug="${course.slug}" hidden>
    <a href="${escapeHtml(courseUrl(course.slug))}">${escapeHtml(course.title)}</a>
    <p class="tenant-course-status">Lesson ${number} of ${course.lessons.length}</p>
    <h1>${escapeHtml(lesson.title)}</h1>
    ${video}
    ${lesson.body.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('\n')}
    <form class="tenant-course-work" data-course-work>
      <h2>Worksheet</h2>
      <p>Answers, notes, and progress are saved on this device.</p>
      ${lesson.questions.map((question, questionIndex) => `<label>
        ${escapeHtml(question)}
        <textarea name="answer-${questionIndex + 1}" data-course-answer="${questionIndex}" rows="3" maxlength="4000" required></textarea>
      </label>`).join('\n')}
      <label>
        Lesson notes (optional)
        <textarea name="notes" data-course-notes rows="4" maxlength="8000"></textarea>
      </label>
      <button type="submit">Mark lesson complete</button>
      <p class="tenant-course-status" data-course-save-status role="status"></p>
    </form>
    <nav class="tenant-course-pager" aria-label="Course lessons">
      ${number > 1 ? `<a href="${escapeHtml(courseUrl(course.slug, number - 1))}">Previous lesson</a>` : ''}
      ${number < course.lessons.length ? `<a href="${escapeHtml(courseUrl(course.slug, number + 1))}">Next lesson</a>` :
        `<a href="${escapeHtml(courseUrl(course.slug))}">Return to course</a>`}
    </nav>
  </section>`;
}

function validateCourses(courses) {
  const seen = new Set();
  for (const course of courses) {
    if (typeof course.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(course.slug) || seen.has(course.slug) ||
        !isText(course.title) || !isText(course.description) || !Array.isArray(course.lessons) || !course.lessons.length) {
      throw new Error('Each tenant course requires a unique slug, title, description, and lessons.');
    }
    seen.add(course.slug);
    for (const lesson of course.lessons) {
      if (!isText(lesson.title) || !Array.isArray(lesson.body) || !lesson.body.length || !lesson.body.every(isText) ||
          !Array.isArray(lesson.questions) || !lesson.questions.length || !lesson.questions.every(isText) ||
          (lesson.videoId && (typeof lesson.videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(lesson.videoId)))) {
        throw new Error(`Invalid lesson in tenant course ${course.slug}.`);
      }
    }
  }
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function renderTenantCourses(tenant) {
  const courses = tenant.courses ?? [];
  validateCourses(courses);
  const content = `<div class="tenant-course-layout" data-tenant-course-site="${escapeHtml(tenant.slug)}">
    <section data-course-catalog>
      <h1>Courses</h1>
      ${courses.length ? `<div class="tenant-course-catalog">${courses.map(courseCard).join('\n')}</div>` :
        '<p>There are no published courses yet.</p>'}
      <noscript><p>Enable JavaScript to open lessons and save your progress.</p></noscript>
    </section>
    ${courses.map(courseOverview).join('\n')}
    ${courses.flatMap(course => course.lessons.map((lesson, index) => courseLesson(course, lesson, index))).join('\n')}
  </div>`;

  return renderTenantPage(tenant, {
    title: 'Courses',
    active: 'courses',
    content,
    styles: ['/assets/css/tenant-courses.css'],
    scripts: ['/assets/js/tenant-courses.js']
  });
}
