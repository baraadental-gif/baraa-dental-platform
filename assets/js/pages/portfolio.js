import { boot, t, esc, workCard, pageIntro, contactBanner, errorState, emptyState, et } from '../core.js';
import { getDirection } from '../i18n.js';
import { fetchCases, fetchPracticalWorks, fetchProjects, safe } from '../data.js';

const CATEGORIES = ['all', 'clinical-cases', 'practical-works', 'academic-projects'];
const fromHash = () => {
  const hash = location.hash.replace('#', '');
  return CATEGORIES.includes(hash) ? hash : 'all';
};
let category = fromHash();

boot({
  page: 'portfolio',

  async load() {
    const [cases, practical, projects] = await Promise.all([safe(fetchCases()), safe(fetchPracticalWorks()), safe(fetchProjects())]);
    return { cases, practical, projects };
  },

  meta: () => ({ title: t('navPortfolio'), description: t('portfolioIntro') }),

  init({ main, repaint }) {
    main.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-category]');
      if (!chip) return;
      category = chip.dataset.category;
      history.replaceState(null, '', category === 'all' ? location.pathname : `#${category}`);
      repaint();
    });
    window.addEventListener('hashchange', () => {
      category = fromHash();
      repaint();
    });
  },

  render({ cases, practical, projects }) {
    const lists = {
      'clinical-cases': cases.data ?? [],
      'practical-works': practical.data ?? [],
      'academic-projects': projects.data ?? [],
    };
    const allItems = Object.entries(lists).flatMap(([cat, items]) => items.map((item) => ({ item, category: cat })));
    const visible = category === 'all' ? allItems : allItems.filter((entry) => entry.category === category);
    const failed = [cases, practical, projects].some((result) => !result.ok);
    const filters = [
      { id: 'all', label: t('allWork'), count: allItems.length },
      { id: 'clinical-cases', label: t('filterCases'), count: lists['clinical-cases'].length },
      { id: 'practical-works', label: t('filterPractical'), count: lists['practical-works'].length },
      { id: 'academic-projects', label: t('filterProjects'), count: lists['academic-projects'].length },
    ];

    return `
      ${pageIntro({
        eyebrow: t('portfolioEyebrow'),
        title: t('portfolioTitle'),
        summary: t('portfolioIntro'),
        attrs: { eyebrow: et('portfolioEyebrow'), title: et('portfolioTitle'), summary: et('portfolioIntro') },
      })}
      <section class="portfolio-section section" dir="${getDirection()}">
        <div class="content-width" data-add="${category === 'all' ? 'clinical_cases,practical_works,academic_projects' : category.replace(/-/g, '_')}">
          <div class="portfolio-toolbar" aria-label="${esc(t('filterPortfolio'))}">
            <div class="filter-list" role="group">
              ${filters
                .map(
                  (f) => `<button class="filter-chip${category === f.id ? ' filter-chip-active' : ''}" data-category="${f.id}" aria-pressed="${category === f.id}">
                    <span>${esc(f.label)}</span><small>${String(f.count).padStart(2, '0')}</small></button>`,
                )
                .join('')}
            </div>
            <span class="portfolio-count">${String(visible.length).padStart(2, '0')} <span>—</span> ${esc(t('publishedOnly'))}</span>
          </div>
          ${failed ? errorState() : ''}
          ${!failed && visible.length === 0 ? emptyState(allItems.length > 0 && category !== 'all') : ''}
          ${visible.length ? `<div class="work-grid work-grid-portfolio">${visible.map(({ item, category: c }, i) => workCard(item, c, i)).join('')}</div>` : ''}
        </div>
      </section>
      ${contactBanner()}`;
  },
});
