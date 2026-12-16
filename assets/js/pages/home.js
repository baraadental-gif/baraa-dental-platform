import { boot, t, localized, esc, icon, shared, reveal, sectionHeading, textLink, workCard, queryBlock, contactBanner, cssUrl, et, ed } from '../core.js';
import { getDirection } from '../i18n.js';
import { fetchCases, fetchProjects, safe } from '../data.js';

boot({
  page: 'home',
  async load() {
    const [cases, projects] = await Promise.all([safe(fetchCases()), safe(fetchProjects())]);
    return { cases, projects };
  },

  meta() {
    const profile = shared.profiles[0];
    return { title: t('portfolioLabel'), description: localized(profile?.headline) || t('heroDescription') };
  },

  render({ cases, projects }) {
    const direction = getDirection();
    const profile = shared.profiles[0];
    const caseList = cases.data ?? [];
    const projectList = projects.data ?? [];
    const photo = profile?.photo_url;
    const cover = shared.settings?.hero_image_url;

    return `
      <section class="hero-section${cover ? ' hero-has-cover' : ''}">
        ${cover ? `<div class="hero-cover" style="background-image:${esc(cssUrl(cover))}" aria-hidden="true"></div>` : ''}
        <div class="hero-backdrop" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="hero-inner content-width" dir="${direction}">
          <div class="hero-copy">
            <span class="hero-overline"${et('portfolioLabel')}><span class="overline-line"></span>${esc(t('portfolioLabel'))}</span>
            <h1>
              <span class="hero-title-top"${ed('profiles', profile, 'name', 'heroBrand')}>${esc(localized(profile?.name) || t('heroBrand'))}</span>
              <span class="hero-title-main"${ed('profiles', profile, 'headline', 'heroTitle')}>${esc(localized(profile?.headline) || t('heroTitle'))}</span>
            </h1>
            <p class="hero-student"${ed('profiles', profile, 'headline', 'studentLabel')}>${esc(localized(profile?.headline) || t('studentLabel'))}</p>
            <p class="hero-description"${ed('profiles', profile, 'bio', 'heroDescription')}>${esc(localized(profile?.bio) || t('heroDescription'))}</p>
            <div class="hero-actions">
              <a class="button button-dark" href="portfolio.html"${et('explorePortfolio')}>${esc(t('explorePortfolio'))}${icon('arrow', 17)}</a>
              <a class="hero-secondary-link" href="about.html"${et('meetBaraa')}>${esc(t('meetBaraa'))}${icon('arrow', 16)}</a>
            </div>
            <a class="hero-scroll" href="#academic-journey"${et('scrollExplore')}><span class="scroll-line"></span>${esc(t('scrollExplore'))}</a>
          </div>
          <div class="hero-art-wrap" aria-label="${esc(t('placeholderCopy'))}">
            <div class="hero-portrait-frame" data-eform="profiles">
              ${
                photo
                  ? `<img class="hero-photo" src="${esc(photo)}" alt="${esc(localized(profile?.name))}" />`
                  : `<div class="hero-portrait-background">
                <span class="hero-orbit hero-orbit-one"></span>
                <span class="hero-orbit hero-orbit-two"></span>
                <span class="hero-portrait-arch"></span>
              </div>
              <div class="hero-artwork-person" aria-hidden="true">
                <span class="art-person-hair"></span><span class="art-person-face"></span><span class="art-person-neck"></span>
                <span class="art-person-coat"></span><span class="art-person-collar"></span><span class="art-person-earring"></span>
              </div>
              <span class="hero-art-number">01 <i></i> 04</span>
              <span class="hero-art-caption">${esc(t('placeholderBadge'))}</span>`
              }
            </div>
            ${photo ? '' : `<div class="hero-art-note">${icon('spark', 20)}<span>${esc(t('placeholderCopy'))}</span></div>`}
            <span class="hero-deco-seal">${icon('tooth', 29)}</span>
          </div>
        </div>
        <div class="hero-bottom-line content-width">
          <span${et('studentLabel')}>${esc(t('studentLabel'))}</span><span${et('scrollLabel')}>${esc(t('scrollLabel'))} ↓</span><span>01 — 04</span>
        </div>
      </section>

      <section class="intro-section content-width" id="academic-journey" dir="${direction}">
        ${reveal(
          `<span class="eyebrow"${et('academicJourney')}><span class="eyebrow-dot"></span>${esc(t('academicJourney'))}</span>
           <span class="intro-vertical-label">Baraa · ${esc(t('chapter'))} 01</span>`,
          'intro-aside',
        )}
        ${reveal(
          `<span class="intro-quote-mark">“</span>
           <h2${ed('profiles', profile, 'bio', 'journeyTitle')}>${esc(localized(profile?.bio) || t('journeyTitle'))}</h2>
           <p${ed('profiles', profile, 'education', 'journeyCopy')}>${esc(localized(profile?.education) || t('journeyCopy'))}</p>
           ${textLink('about.html', t('viewProfile'), false, 'viewProfile')}`,
          'intro-main',
          0.1,
        )}
        ${reveal(
          `<div class="intro-art">
             <span class="intro-art-ring"></span><span class="intro-art-stem"></span><span class="intro-art-disc"></span>${icon('tooth', 42)}
           </div>
           <span class="intro-art-caption">${esc(t('placeholderBadge'))}</span>`,
          'intro-decoration',
          0.2,
        )}
      </section>

      <section class="section section-featured section-blush" dir="${direction}">
        <div class="content-width">
          <div class="section-topline" data-add="clinical_cases">
            ${sectionHeading({ eyebrow: t('featuredCases'), title: t('cases'), description: t('portfolioIntro'), keys: { eyebrow: 'featuredCases', title: 'cases', description: 'portfolioIntro' } })}
            ${textLink('portfolio.html', t('viewAll'), false, 'viewAll')}
          </div>
          ${queryBlock(cases, caseList.length === 0)}
          ${caseList.length ? `<div class="work-grid work-grid-featured">${caseList.slice(0, 3).map((item, i) => workCard(item, 'clinical-cases', i)).join('')}</div>` : ''}
        </div>
      </section>

      <section class="section section-projects" dir="${direction}">
        <div class="content-width">
          <div class="section-topline" data-add="academic_projects">
            ${sectionHeading({ eyebrow: t('featuredProjects'), title: t('projects'), keys: { eyebrow: 'featuredProjects', title: 'projects' } })}
            ${textLink('portfolio.html#academic-projects', t('viewAll'), false, 'viewAll')}
          </div>
          ${queryBlock(projects, projectList.length === 0)}
          ${projectList.length ? `<div class="work-grid work-grid-projects">${projectList.slice(0, 2).map((item, i) => workCard(item, 'academic-projects', i)).join('')}</div>` : ''}
        </div>
      </section>

      ${contactBanner()}`;
  },
});
