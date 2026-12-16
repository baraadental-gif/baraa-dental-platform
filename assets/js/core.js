// Shared pieces for every public page: layout, language switch, icons, cards, page boot.
import { t, localized, getLocale, getDirection, setLocale, esc, setTextOverrides } from './i18n.js';
import { isConfigured } from './supabase.js';
import { fetchProfiles, fetchSettings, fetchTexts, safe, clearCache } from './data.js';

import { safeHref } from './i18n.js';
export { t, localized, getLocale, esc, safe, safeHref as safeHrefOf };

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */
const iconPaths = {
  arrow: '<path d="M5 12h14" /><path d="m13 5 7 7-7 7" />',
  menu: '<path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" />',
  close: '<path d="m18 6-12 12" /><path d="m6 6 12 12" />',
  spark:
    '<path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />',
  tooth:
    '<path d="M12 3c-2.4-1.4-7-.2-7 4.1 0 3.5 1.2 6.5 2.2 10.1.5 1.8 1.1 3.8 2.2 3.8 1.5 0 1.3-5.3 2.6-5.3s1.1 5.3 2.6 5.3c1.1 0 1.7-2 2.2-3.8C17.8 13.6 19 10.6 19 7.1 19 2.8 14.4 1.6 12 3Z" />',
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" />',
  facebook: '<path d="M15 21v-8h3l.5-4H15V7c0-1.2.4-2 2-2h1.7V1.4C18 1.2 16.8 1 15.5 1 12 1 10 3.1 10 6.9V9H7v4h3v8h5Z" />',
  whatsapp:
    '<path d="M20.5 11.6a8.6 8.6 0 0 1-12.7 7.5L3 20.5l1.5-4.6a8.6 8.6 0 1 1 16-4.3Z" /><path d="M8.7 8.4c.2-.4.4-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.3 0 .5-.2.7l-.5.6c-.2.2-.2.4 0 .7.5.8 1.2 1.5 2.1 2 .3.2.5.2.7-.1l.7-.8c.2-.2.4-.3.7-.2l1.6.8c.3.2.4.3.4.5 0 .3-.2 1.3-.9 1.8-.6.5-1.4.7-2.2.5-1-.2-2.3-.8-3.6-2-1.4-1.3-2.2-2.8-2.5-3.8-.3-1 .1-1.9.4-2.3Z" />',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />',
  plus: '<path d="M12 5v14" /><path d="M5 12h14" />',
};

export const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] ?? ''}</svg>`;

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */
export const shared = { profiles: [], settings: null, profilesFailed: false };

/* Markers for the in-place editor (edit.js). They do nothing for visitors:
   et(key)               -> a UI text stored in site_texts / translations.js
   ef(table,row,field)   -> a field of a database row
   ed(table,row,field,k) -> ef when the row exists, otherwise et(k) */
export const et = (key) => (key ? ` data-et="${esc(key)}"` : '');
export const ef = (table, row, field) => (row?.id ? ` data-ef="${table}|${row.id}|${field}"` : '');
export const ed = (table, row, field, fallbackKey) => (row?.id ? ef(table, row, field) : et(fallbackKey));
export const itemAttr = (table, row) => (row?.id ? ` data-item="${table}|${row.id}"` : '');

const TABLES = { 'clinical-cases': 'clinical_cases', 'practical-works': 'practical_works', 'academic-projects': 'academic_projects' };
export const tableOf = (category) => TABLES[category];
export const draftBadge = (item) => (item?.status && item.status !== 'published' ? `<span class="draft-badge">${esc(t('draftBadge'))}</span>` : '');

export const reveal = (inner, className = '', delay = 0) =>
  `<div class="reveal ${className}" style="--reveal-delay:${delay}s">${inner}</div>`;

export const sectionHeading = ({ eyebrow, title, description = '', className = '', keys = {} }) => `
  <div class="section-heading ${className}" dir="${getDirection()}">
    <span class="eyebrow"${et(keys.eyebrow)}><span class="eyebrow-dot"></span>${esc(eyebrow)}</span>
    <h2${et(keys.title)}>${esc(title)}</h2>
    ${description ? `<p${et(keys.description)}>${esc(description)}</p>` : ''}
  </div>`;

export const textLink = (href, label, light = false, key = '') =>
  `<a class="text-link${light ? ' text-link-light' : ''}" href="${esc(href)}"${et(key)}><span>${esc(label)}</span>${icon('arrow', 17)}</a>`;

export const loadingState = () => `
  <div class="loading-state" role="status" aria-live="polite">
    <span class="loading-mark">${icon('tooth', 22)}</span><span>${esc(t('loading'))}</span>
  </div>`;

export const errorState = (message = t('apiError')) => `
  <div class="empty-state" role="alert">
    <span class="empty-icon">${icon('spark', 23)}</span>
    <p>${esc(message)}</p>
    <button class="button button-outline" data-action="retry">${esc(t('retry'))}</button>
  </div>`;

export const emptyState = (compact = false) => `
  <div class="empty-state${compact ? ' empty-state-compact' : ''}">
    <span class="empty-icon">${icon('spark', 23)}</span>
    <h3>${esc(t(compact ? 'emptyFilter' : 'emptyTitle'))}</h3>
    ${compact ? '' : `<p>${esc(t('emptyDescription'))}</p>`}
  </div>`;

/** Loading/error/empty block for one section; returns '' when there is content to show. */
export const queryBlock = (result, isEmpty) => {
  if (!result.ok) return errorState();
  if (isEmpty) return emptyState();
  return '';
};

export const workArtwork = (image, alt, index = 0, className = '') => {
  if (image?.url) {
    return `<img class="work-artwork ${className}" src="${esc(image.url)}" alt="${esc(alt ?? '')}" loading="lazy" />`;
  }
  return `
    <div class="work-artwork work-artwork-placeholder artwork-tone-${index % 4} ${className}" role="img" aria-label="${esc(t('placeholderCopy'))}">
      <span class="artwork-arc artwork-arc-one"></span>
      <span class="artwork-arc artwork-arc-two"></span>
      <span class="artwork-flower">${icon('tooth', 60)}</span>
      <span class="placeholder-badge">${esc(t('placeholderBadge'))}</span>
    </div>`;
};

export const cssUrl = (url) => `url("${encodeURI(url).replace(/"/g, '%22')}")`;

export const caseUrl = (item) => `case.html?slug=${encodeURIComponent(item.slug)}`;

/** category: 'clinical-cases' | 'practical-works' | 'academic-projects' */
export const workCard = (item, category, index = 0) => {
  const images = item.content_images ?? [];
  const image = images.find((entry) => entry.kind === 'gallery') ?? images[0];
  const title = localized(item.title);
  const subtitle = localized(item.summary ?? item.description ?? item.student_role);
  const href = category === 'clinical-cases' ? caseUrl(item) : `item.html?type=${category}&slug=${encodeURIComponent(item.slug)}`;
  const label = category === 'clinical-cases' ? 'cases' : category === 'practical-works' ? 'practical' : 'projects';
  const table = tableOf(category);
  const subtitleField = item.summary ? 'summary' : 'description';
  const linkKey = category === 'clinical-cases' ? 'viewCase' : 'readMore';
  const date = new Date(item.created_at).toLocaleDateString(getLocale() === 'ar' ? 'ar' : 'en', { year: 'numeric', month: 'short' });
  return reveal(
    `<article class="work-card" dir="${getDirection()}"${itemAttr(table, item)}>
      ${draftBadge(item)}
      <a href="${esc(href)}" class="work-image-link" aria-label="${esc(t('viewCase'))}: ${esc(title)}">
        ${workArtwork(image, image ? localized(image.alt_text) : title, index)}
        <span class="card-index">${String(index + 1).padStart(2, '0')}</span>
        <span class="card-arrow">${icon('arrow', 18)}</span>
      </a>
      <div class="work-card-copy">
        <div class="work-meta"><span${et(label)}>${esc(t(label))}</span><span>${esc(date)}</span></div>
        <h3><a href="${esc(href)}"${ef(table, item, 'title')}>${esc(title)}</a></h3>
        ${subtitle ? `<p${ef(table, item, subtitleField)}>${esc(subtitle)}</p>` : ''}
        ${textLink(href, t(linkKey), false, linkKey)}
      </div>
    </article>`,
    'work-card-wrap',
    Math.min(index * 0.07, 0.28),
  );
};

export const pageIntro = ({ eyebrow, title, summary, attrs = {} }) => `
  <section class="page-intro" dir="${getDirection()}">
    <div class="page-intro-pattern" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="content-width page-intro-content">
      <span class="eyebrow"${attrs.eyebrow ?? ''}><span class="eyebrow-dot"></span>${esc(eyebrow)}</span>
      <h1${attrs.title ?? ''}>${esc(title)}</h1>
      <p${attrs.summary ?? ''}>${esc(summary)}</p>
      <span class="page-intro-stamp">${icon('tooth', 28)}<small>${esc(t('placeholderBadge'))}</small></span>
    </div>
    <div class="page-intro-bottom content-width">
      <span>BARAA · ACADEMIC PORTFOLIO</span><span>01 — 04</span>
    </div>
  </section>`;

export const contactBanner = () => {
  const contact = shared.settings?.contact ?? {};
  const destination = contact.whatsappUrl ? safeHref(contact.whatsappUrl) : contact.email ? `mailto:${contact.email}` : 'contact.html';
  const external = /^https?:/.test(destination);
  return `
  <section class="contact-banner" dir="${getDirection()}">
    <div class="content-width contact-banner-inner">
      <div class="contact-banner-mark">${icon('spark', 25)}</div>
      <div class="contact-banner-copy">
        <span class="eyebrow"${et('contactEyebrow')}>${esc(t('contactEyebrow'))}</span>
        <h2${et('contactCta')}>${esc(t('contactCta'))}</h2>
      </div>
      <a class="button button-light" href="${esc(destination)}"${et('startConversation')} ${external ? 'target="_blank" rel="noreferrer"' : ''}>
        ${esc(t('startConversation'))}${icon('arrow', 17)}
      </a>
      <span class="contact-banner-orbit" aria-hidden="true"></span>
    </div>
  </section>`;
};

/* ------------------------------------------------------------------ */
/* Layout (header + footer)                                            */
/* ------------------------------------------------------------------ */
const navigation = () => [
  { href: 'index.html', page: 'home', key: 'navHome', label: t('navHome') },
  { href: 'about.html', page: 'about', key: 'navAbout', label: t('navAbout') },
  { href: 'portfolio.html', page: 'portfolio', key: 'navPortfolio', label: t('navPortfolio') },
  { href: 'contact.html', page: 'contact', key: 'navContact', label: t('navContact') },
];

function headerHtml(currentPage, displayName) {
  const nav = navigation();
  const link = (item, cls) =>
    `<a class="${cls}${currentPage === item.page ? ` ${cls === 'nav-link' ? 'nav-link-active' : 'mobile-nav-active'}` : ''}" href="${item.href}"${et(item.key)}>`;
  return `
    <div class="header-inner">
      <a class="brand-lockup" href="index.html" aria-label="${esc(displayName)}">
        <span class="brand-monogram">B<span>.</span></span>
        <span class="brand-name">${esc(displayName)}<span class="brand-caption">DENTAL · ACADEMIC</span></span>
      </a>
      <nav class="main-nav" aria-label="${esc(t('mainNavigation'))}">
        ${nav.map((item) => `${link(item, 'nav-link')}${esc(item.label)}</a>`).join('')}
        <button class="language-toggle language-toggle-mobile" data-action="toggle-locale" aria-label="${esc(t('language'))}">
          <span class="language-mark">文</span>${esc(t('language'))}
        </button>
      </nav>
      <div class="header-actions">
        <button class="language-toggle language-toggle-desktop" data-action="toggle-locale" aria-label="${esc(t('language'))}">
          <span class="language-mark">文</span><span>${esc(t('language'))}</span>
        </button>
        <a class="header-contact" href="contact.html"${et('navContact')}><span>${esc(t('navContact'))}</span>${icon('arrow', 16)}</a>
        <button class="menu-toggle" data-action="toggle-menu" aria-label="${esc(t('openMenu'))}" aria-expanded="false" aria-controls="mobile-navigation">
          ${icon('menu', 22)}
        </button>
      </div>
    </div>
    <div id="mobile-navigation" class="mobile-nav-panel" aria-hidden="true">
      ${nav
        .map(
          (item, index) =>
            `${link(item, 'mobile-nav-link')}<span class="mobile-nav-number">0${index + 1}</span>${esc(item.label)}${icon('arrow', 17)}</a>`,
        )
        .join('')}
      <button class="language-toggle mobile-language" data-action="toggle-locale" tabindex="-1">
        <span class="language-mark">文</span>${esc(t('language'))}
      </button>
    </div>`;
}

function footerHtml(displayName) {
  const nav = navigation().slice(1);
  return `
    <div class="footer-main">
      <a class="footer-brand" href="index.html">
        <span class="footer-monogram">B.</span>
        <span><strong>${esc(displayName)}</strong><small${et('footerText')}>${esc(t('footerText'))}</small></span>
      </a>
      <div class="footer-note">${icon('spark', 19)}<span${et('publishedOnly')}>${esc(t('publishedOnly'))}</span></div>
      <nav class="footer-nav" aria-label="${esc(t('footerNavigation'))}">
        ${nav.map((item) => `<a href="${item.href}"${et(item.key)}>${esc(item.label)}</a>`).join('')}
      </nav>
    </div>
    <div class="footer-bottom">
      <span>© ${new Date().getFullYear()} Baraa. <span${et('copyright')}>${esc(t('copyright'))}</span>. <a class="footer-admin" href="admin/" aria-label="Admin">·</a></span>
      <span class="footer-location"><span${et('footerCategory')}>${esc(t('footerCategory'))}</span> <span>✳</span> <span${et('studentLabel')}>${esc(t('studentLabel'))}</span></span>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Scroll reveal                                                       */
/* ------------------------------------------------------------------ */
let observer = null;
function observeReveals(root) {
  const items = root.querySelectorAll('.reveal:not(.is-visible)');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -60px 0px' },
  );
  items.forEach((el) => observer.observe(el));
}

/* ------------------------------------------------------------------ */
/* Page boot                                                           */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Optional edit layer — only loaded when a Supabase login is stored   */
/* in this browser, so ordinary visitors never download it.            */
/* ------------------------------------------------------------------ */
const hasStoredLogin = () => {
  try {
    return Object.keys(window.localStorage).some((key) => /^sb-.+-auth-token$/.test(key));
  } catch {
    return false;
  }
};
let editLayer = null;
const loadEditLayer = () =>
  (editLayer ??= hasStoredLogin()
    ? import('./edit.js').then((module) => module.initEdit()).catch((error) => (console.error(error), false))
    : Promise.resolve(false));

function setMeta(title, description) {
  const siteTitle = localized(shared.settings?.site_title) || (getLocale() === 'ar' ? 'براءة — ملف أكاديمي' : 'Baraa — Academic Portfolio');
  const desc =
    description ||
    localized(shared.settings?.tagline) ||
    (getLocale() === 'ar' ? 'ملف براءة الأكاديمي، طالبة طب أسنان في السنة الرابعة.' : 'Baraa’s academic portfolio as a fourth-year dental student.');
  const pageTitle = title ? `${title} · ${siteTitle}` : siteTitle;
  document.title = pageTitle;
  const set = (selector, value) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', value);
  };
  set('meta[name="description"]', desc);
  set('meta[property="og:title"]', pageTitle);
  set('meta[property="og:description"]', desc);
}

const setupNeeded = () => `
  <div class="empty-state" role="alert" style="margin:120px auto;max-width:560px;text-align:center" dir="ltr">
    <span class="empty-icon">${icon('spark', 23)}</span>
    <h3>Supabase is not configured yet</h3>
    <p>Open <code>assets/js/config.js</code> and paste your Supabase project URL and anon key.</p>
  </div>`;

/**
 * boot({ page, load, render, meta, init })
 *  - page:   'home' | 'about' | 'portfolio' | 'contact' | '' (highlights the nav link)
 *  - load:   async () => data           (runs once, errors show a retry button)
 *  - render: (data) => html string      (runs again on every language switch)
 *  - meta:   (data) => ({ title, description })
 *  - init:   ({ main, repaint }) => void   (attach page-level event listeners once)
 */
export function boot({ page = '', load = async () => null, render, meta = () => ({}), init }) {
  const shell = document.getElementById('site-shell');
  const headerEl = document.getElementById('site-header');
  const mainEl = document.getElementById('main-content');
  const footerEl = document.getElementById('site-footer');
  let data = null;
  let status = 'loading';

  const displayName = () => localized(shared.profiles[0]?.name) || 'Baraa';

  function paintChrome() {
    const locale = getLocale();
    document.documentElement.lang = locale;
    document.documentElement.dir = getDirection();
    document.documentElement.dataset.locale = locale;
    shell.className = `site-shell locale-${locale}`;
    shell.dir = getDirection();
    headerEl.innerHTML = headerHtml(page, displayName());
    footerEl.innerHTML = footerHtml(displayName());
    const skip = document.querySelector('.skip-link');
    if (skip) skip.textContent = t('skipToContent');
  }

  function paint() {
    paintChrome();
    if (!isConfigured) mainEl.innerHTML = setupNeeded();
    else if (status === 'loading') mainEl.innerHTML = loadingState();
    else if (status === 'error') mainEl.innerHTML = `<div class="content-width" style="padding:90px 0">${errorState()}</div>`;
    else {
      mainEl.innerHTML = `<div class="page">${render(data)}</div>`;
      const info = meta(data) ?? {};
      setMeta(info.title ?? '', info.description);
    }
    if (status !== 'ready') setMeta('', '');
    observeReveals(mainEl);
    document.dispatchEvent(new CustomEvent('baraa:painted'));
  }

  async function run({ silent = false } = {}) {
    if (!silent) {
      status = 'loading';
      paint();
    }
    if (!isConfigured) return;
    try {
      await loadEditLayer(); // decides (before any data is requested) whether drafts should be loaded
      const [profiles, settings, texts, pageData] = await Promise.all([safe(fetchProfiles()), safe(fetchSettings()), safe(fetchTexts()), load()]);
      setTextOverrides(texts.data);
      shared.profiles = profiles.data ?? [];
      shared.profilesFailed = !profiles.ok;
      shared.settings = settings.data ?? null;
      data = pageData;
      status = 'ready';
    } catch (error) {
      console.error(error);
      if (silent) return; // keep showing the current content if a background refresh fails
      status = 'error';
    }
    paint();
    if (!silent && location.hash && status === 'ready') document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }

  // Pick up newly published content without a manual reload:
  // refresh quietly when the visitor returns to the tab (at most once per minute).
  let lastRefresh = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || status !== 'ready' || Date.now() - lastRefresh < 60000) return;
    lastRefresh = Date.now();
    clearCache();
    run({ silent: true });
  });

  // The edit layer asks for a quiet reload after every change it saves.
  document.addEventListener('baraa:reload', () => {
    clearCache();
    lastRefresh = Date.now();
    run({ silent: true });
  });

  // Header / footer / retry buttons
  shell.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'toggle-locale') {
      setLocale(getLocale() === 'ar' ? 'en' : 'ar');
      paint();
    } else if (action === 'toggle-menu') {
      const panel = document.getElementById('mobile-navigation');
      const open = !panel.classList.contains('mobile-nav-panel-open');
      panel.classList.toggle('mobile-nav-panel-open', open);
      panel.setAttribute('aria-hidden', String(!open));
      panel.querySelectorAll('a, button').forEach((el) => (el.tabIndex = open ? 0 : -1));
      target.setAttribute('aria-expanded', String(open));
      target.setAttribute('aria-label', open ? t('closeMenu') : t('openMenu'));
      target.innerHTML = icon(open ? 'close' : 'menu', 22);
    } else if (action === 'retry') {
      clearCache();
      run();
    }
  });

  const repaint = () => paint();
  init?.({ main: mainEl, repaint, getData: () => data });
  run();
  return { repaint };
}
