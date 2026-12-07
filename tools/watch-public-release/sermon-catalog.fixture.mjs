const booklet = (slug, serviceDate, serviceType, title) => ({
 slug, serviceDate, serviceType, title,
 speaker: 'Pastor Roddy Shaffer',
 href: `/booklets/${slug}/`
});
export const catalog = {
 current: booklet('rich-refreshed-blessed-part-three', '2026-12-02', 'wednesday', 'Rich, Refreshed, Blessed — Part Three'),
 archive: [
  booklet('light-be-part-two', '2026-11-22', 'sunday', 'Light Be — Part Two'),
  booklet('wednesday-2026-11-18-service-notes', '2026-11-18', 'wednesday', 'Rich, Refreshed, Blessed — Part Two'),
  booklet('light-be-part-one', '2026-11-15', 'sunday', 'Light Be — Part One')
 ]
};
