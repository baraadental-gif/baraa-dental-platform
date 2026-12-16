import { boot, t, localized, esc, icon, reveal, workArtwork, contactBanner, et, ef, itemAttr, draftBadge } from '../core.js';
import { getDirection } from '../i18n.js';
import { fetchCaseBySlug } from '../data.js';

const slug = new URLSearchParams(location.search).get('slug') ?? '';

function beforeAfter(images) {
  const before = images.find((image) => image.kind === 'before');
  const after = images.find((image) => image.kind === 'after');
  if (!before || !after) return '';
  return `
    <div class="comparison" data-comparison>
      <div class="comparison-base">
        <img src="${esc(after.url)}" alt="${esc(localized(after.alt_text))}" />
        <span class="comparison-label comparison-label-after">${esc(t('after'))}</span>
      </div>
      <div class="comparison-overlay" style="clip-path: inset(0 50% 0 0)">
        <img src="${esc(before.url)}" alt="${esc(localized(before.alt_text))}" />
        <span class="comparison-label comparison-label-before">${esc(t('before'))}</span>
      </div>
      <span class="comparison-divider" style="left: 50%" aria-hidden="true"><span>${icon('arrow', 15)}</span></span>
      <label class="sr-only" for="before-after-range">${esc(t('caseGallery'))}</label>
      <input id="before-after-range" class="comparison-range" type="range" min="0" max="100" value="50" aria-valuetext="50%" />
    </div>`;
}

const categoryLabel = (category) => t(category === 'other' ? 'otherCategory' : category === 'oral-surgery' ? 'oralSurgery' : category);

boot({
  page: '',

  async load() {
    return { item: slug ? await fetchCaseBySlug(slug) : null };
  },

  meta({ item }) {
    return { title: localized(item?.title) || t('caseDetail'), description: localized(item?.summary) };
  },

  init({ main }) {
    // Before / after slider
    main.addEventListener('input', (event) => {
      const range = event.target.closest('.comparison-range');
      if (!range) return;
      const box = range.closest('[data-comparison]');
      const value = Number(range.value);
      box.querySelector('.comparison-overlay').style.clipPath = `inset(0 ${100 - value}% 0 0)`;
      box.querySelector('.comparison-divider').style.left = `${value}%`;
      range.setAttribute('aria-valuetext', `${value}%`);
    });
  },

  render({ item }) {
    const direction = getDirection();
    if (!item) {
      return `
        <div class="case-unavailable content-width">
          ${icon('spark', 30)}
          <h1>${esc(t('unavailable'))}</h1>
          <a class="button button-dark" href="portfolio.html">${esc(t('backToPortfolio'))}${icon('arrow', 17)}</a>
        </div>
        ${contactBanner()}`;
    }
    const images = item.content_images ?? [];
    const gallery = images.filter((image) => image.kind === 'gallery');
    const hasComparison = images.some((i) => i.kind === 'before') && images.some((i) => i.kind === 'after');

    return `
      <section class="case-hero" dir="${direction}"${itemAttr('clinical_cases', item)}>
        ${draftBadge(item)}
        <div class="content-width">
          <a class="back-link" href="portfolio.html"${et('backToPortfolio')}>${icon('arrow', 17)}${esc(t('backToPortfolio'))}</a>
          <div class="case-heading">
            <span class="eyebrow"${et('caseDetail')}><span class="eyebrow-dot"></span>${esc(t('caseDetail'))}</span>
            <h1${ef('clinical_cases', item, 'title')}>${esc(localized(item.title))}</h1>
            <p${ef('clinical_cases', item, 'summary')}>${esc(localized(item.summary))}</p>
            <span class="case-role-tag"${ef('clinical_cases', item, 'student_role')}>${icon('tooth', 16)}${esc(localized(item.student_role))}</span>
            ${item.category ? `<span class="case-category-tag">${esc(t('caseCategory'))}: ${esc(categoryLabel(item.category))}</span>` : ''}
          </div>
        </div>
      </section>
      <section class="case-content content-width" dir="${direction}">
        <div class="case-main">
          ${hasComparison ? reveal(beforeAfter(images)) : ''}
          ${
            gallery.length
              ? `<div class="case-gallery">${gallery
                  .map((image, index) =>
                    reveal(
                      `<figure><img src="${esc(image.url)}" alt="${esc(localized(image.alt_text))}" loading="lazy" />
                         <figcaption>${esc(localized(image.caption) || localized(image.alt_text))}</figcaption></figure>`,
                      '',
                      index * 0.06,
                    ),
                  )
                  .join('')}</div>`
              : `<div class="case-visual-empty">${workArtwork(undefined, '', 1)}<p>${esc(t('placeholderCopy'))}</p></div>`
          }
          ${reveal(
            `<span class="eyebrow"${et('studentRole')}><span class="eyebrow-dot"></span>${esc(t('studentRole'))}</span><p${ef('clinical_cases', item, 'student_role')}>${esc(localized(item.student_role))}</p>`,
            'case-description',
          )}
        </div>
        <aside class="case-aside">
          <span class="eyebrow"${et('publishedOnly')}>${esc(t('publishedOnly'))}</span>
          <p${et('educationalDisclaimer')}>${esc(t('educationalDisclaimer'))}</p>
          <a class="button button-outline" href="contact.html"${et('navContact')}>${esc(t('navContact'))}${icon('arrow', 17)}</a>
        </aside>
      </section>
      ${contactBanner()}`;
  },
});
