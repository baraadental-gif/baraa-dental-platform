import { boot, t, localized, esc, icon, shared, reveal, pageIntro, contactBanner, errorState, et, ed } from '../core.js';
import { getDirection } from '../i18n.js';

boot({
  page: 'about',

  meta() {
    return { title: t('navAbout'), description: localized(shared.profiles[0]?.headline) || t('aboutIntro') };
  },

  render() {
    const profile = shared.profiles[0];
    const chapters = [
      { key: 'education', field: 'education', title: t('education'), text: localized(profile?.education), number: '01' },
      { key: 'journey', field: 'dental_journey', title: t('journey'), text: localized(profile?.dental_journey), number: '02' },
      { key: 'interests', field: 'academic_interests', title: t('interests'), text: localized(profile?.academic_interests), number: '03' },
      { key: 'goals', field: 'goals', title: t('goals'), text: localized(profile?.goals), number: '04' },
      { key: 'philosophy', field: 'philosophy', title: t('philosophy'), text: localized(profile?.philosophy), number: '05' },
    ];

    const body = shared.profilesFailed
      ? errorState()
      : `${reveal(
          `<span class="eyebrow"${et('aboutEyebrow')}><span class="eyebrow-dot"></span>${esc(t('aboutEyebrow'))}</span>
           <p${ed('profiles', profile, 'bio', 'placeholderCopy')}>${esc(localized(profile?.bio) || t('placeholderCopy'))}</p>`,
          'about-introduction',
        )}
        ${chapters
          .map((chapter, index) =>
            reveal(
              `<span class="chapter-number">${chapter.number}</span>
               <div class="chapter-copy"><h2${et(chapter.key)}>${esc(chapter.title)}</h2><p${ed('profiles', profile, chapter.field, 'placeholderCopy')}>${esc(chapter.text || t('placeholderCopy'))}</p></div>
               ${chapter.text ? '' : `<span class="chapter-placeholder">${esc(t('placeholderBadge'))}</span>`}`,
              'about-chapter',
              index * 0.035,
            ),
          )
          .join('')}`;

    return `
      ${pageIntro({
        eyebrow: t('aboutEyebrow'),
        title: t('aboutTitle'),
        summary: localized(profile?.bio) || t('aboutIntro'),
        attrs: { eyebrow: et('aboutEyebrow'), title: et('aboutTitle'), summary: ed('profiles', profile, 'bio', 'aboutIntro') },
      })}
      <section class="about-body section" dir="${getDirection()}">
        <div class="content-width about-grid">
          ${reveal(
            `<div class="about-portrait" data-eform="profiles">
               ${
                 profile?.photo_url
                   ? `<div class="about-portrait-graphic"><img class="about-photo" src="${esc(profile.photo_url)}" alt="${esc(localized(profile.name))}" /></div>`
                   : `<div class="about-portrait-graphic">
                 <span class="about-arch"></span>
                 <span class="about-silhouette"><i></i><b></b></span>
                 <span class="about-stamp">${icon('spark', 20)}</span>
               </div>
               <span class="placeholder-badge">${esc(t('placeholderBadge'))}</span>`
               }
             </div>
             <div class="about-caption">${icon('tooth', 20)}<span${et('studentLabel')}>${esc(t('studentLabel'))}</span></div>`,
            'about-side',
          )}
          <div class="about-chapters">${body}</div>
        </div>
      </section>
      ${contactBanner()}`;
  },
});
