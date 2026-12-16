// Baraa dashboard — plain JavaScript talking straight to Supabase (Postgres + Auth + Storage).
// Security does NOT depend on this file: every read/write is checked by the
// Row Level Security policies in database/schema.sql (only users listed in the
// `admins` table can change anything).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, STORAGE_BUCKET } from '../assets/js/config.js';
import { words } from './translations.js';
import { translations as siteDefaults } from '../assets/js/translations.js';

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */
const configured =
  /^https:\/\/.+/.test(SUPABASE_URL) && !SUPABASE_URL.includes('YOUR-PROJECT-REF') && !SUPABASE_ANON_KEY.includes('YOUR-ANON');
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const app = document.getElementById('app');
const toastStack = document.getElementById('toast-stack');

let locale = 'ar';
try {
  if (localStorage.getItem('baraa-admin-locale') === 'en') locale = 'en';
} catch {
  /* storage blocked */
}
const dir = () => (locale === 'ar' ? 'rtl' : 'ltr');
const t = (key) => words[locale][key] ?? key;

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ------------------------------------------------------------------ */
/* Resources (one entry per section of the dashboard)                  */
/* ------------------------------------------------------------------ */
const CATEGORIES = ['restorative', 'endodontics', 'periodontics', 'prosthodontics', 'oral-surgery', 'other'];

// textFields: [dbColumn, translationKey, {required, multiline}]
const RESOURCES = {
  profiles: {
    key: 'profile',
    table: 'profiles',
    titleField: 'name',
    icon: 'person',
    photo: { url: 'photo_url', path: 'photo_path', labelKey: 'profilePhoto' },
    textFields: [
      ['name', 'name', { required: true }],
      ['headline', 'headline', { required: true }],
      ['bio', 'bio', { required: true, multiline: true }],
      ['education', 'education', { required: true, multiline: true }],
      ['dental_journey', 'dentalJourney', { multiline: true }],
      ['academic_interests', 'interests', { multiline: true }],
      ['goals', 'goals', { multiline: true }],
      ['philosophy', 'philosophy', { multiline: true }],
    ],
  },
  'clinical-cases': {
    key: 'cases',
    table: 'clinical_cases',
    titleField: 'title',
    icon: 'case',
    images: true,
    owner: 'clinical_cases',
    textFields: [
      ['title', 'title', { required: true }],
      ['summary', 'summary', { required: true, multiline: true }],
      ['student_role', 'studentRole', { required: true, multiline: true }],
    ],
  },
  'practical-works': {
    key: 'practical',
    table: 'practical_works',
    titleField: 'title',
    icon: 'project',
    images: true,
    owner: 'practical_works',
    textFields: [
      ['title', 'title', { required: true }],
      ['description', 'description', { required: true, multiline: true }],
      ['student_role', 'studentRole', { required: true, multiline: true }],
    ],
  },
  'academic-projects': {
    key: 'projects',
    table: 'academic_projects',
    titleField: 'title',
    icon: 'project',
    images: true,
    owner: 'academic_projects',
    textFields: [
      ['title', 'title', { required: true }],
      ['summary', 'summary', { required: true, multiline: true }],
      ['description', 'description', { required: true, multiline: true }],
    ],
  },
  'website-settings': {
    key: 'settings',
    table: 'website_settings',
    titleField: 'site_title',
    icon: 'settings',
    photo: { url: 'hero_image_url', path: 'hero_image_path', labelKey: 'heroImage' },
    textFields: [
      ['site_title', 'siteTitle', { required: true }],
      ['tagline', 'tagline', { required: true, multiline: true }],
    ],
  },
  media: {
    key: 'media',
    table: 'media',
    titleField: 'title',
    icon: 'media',
    textFields: [
      ['title', 'title', { required: true }],
      ['alt_text', 'altText', { required: true }],
    ],
  },
};
const RESOURCE_NAMES = Object.keys(RESOURCES);
const RESOURCE_BY_TABLE = Object.fromEntries(Object.entries(RESOURCES).map(([name, r]) => [r.table, name]));
const blank = () => ({ ar: '', en: '' });
const filled = (v) => Boolean(v && v.ar?.trim() && v.en?.trim());
const empty = (v) => !v || (!v.ar?.trim() && !v.en?.trim());

/* ------------------------------------------------------------------ */
/* Icons / small UI helpers                                            */
/* ------------------------------------------------------------------ */
const ICONS = {
  home: '<path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" />',
  person: '<circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />',
  case: '<rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 5V3h8v2M3 11h18M10 11v2h4v-2" />',
  project: '<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5" />',
  settings:
    '<circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.9Z" />',
  media: '<rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="m21 15-5-5L5 20" />',
  logout: '<path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />',
  arrow: '<path d="M5 12h14m-7-7 7 7-7 7" />',
  search: '<circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" />',
};
const icon = (name) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] ?? ICONS.project}</svg>`;

function toast(message, tone = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.textContent = message;
  toastStack.append(el);
  setTimeout(() => el.remove(), 4200);
}

const loadingHtml = (label = t('loading')) => `<div class="admin-loading" role="status"><span class="spinner"></span>${esc(label)}</div>`;
const loadErrorHtml = () => `<div class="load-error" role="alert"><p>${esc(t('loadError'))}</p><button class="button button-secondary" data-action="reload">${esc(t('retry'))}</button></div>`;
const emptyPanelHtml = () => `<div class="empty-panel"><span class="empty-mark">B.</span><h3>${esc(t('noResults'))}</h3><p>${esc(t('noResultsHint'))}</p></div>`;
const statusBadge = (status) =>
  `<span class="status-badge status-${status}"><i></i>${esc(t(status === 'published' ? 'statusPublished' : 'draft'))}</span>`;
const fmtDate = (value) => (value ? new Date(value).toLocaleDateString(locale === 'ar' ? 'ar' : 'en') : '—');
const recordTitle = (record, titleField) =>
  record?.[titleField]?.[locale] || record?.name?.[locale] || record?.title?.[locale] || record?.site_title?.[locale] || record?.slug || '—';
const sortByPosition = (list) => [...(list ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
const isHttps = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* Session                                                             */
/* ------------------------------------------------------------------ */
let session = null; // { user: {id, email} } once signed in AND confirmed as admin

async function confirmAdmin(authSession) {
  if (!authSession) return null;
  const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', authSession.user.id).maybeSingle();
  if (error || !data) return null;
  return authSession;
}

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */
function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'login') return { name: 'login' };
  if (parts[0] === 'texts') return { name: 'texts' };
  if (parts[0] === 'content' && RESOURCES[parts[1]]) {
    return parts[2] ? { name: 'editor', resource: parts[1], id: parts[2] } : { name: 'list', resource: parts[1] };
  }
  return { name: 'dashboard' };
}
const go = (hash, replace = false) => {
  if (replace) history.replaceState(null, '', hash);
  else location.hash = hash;
  if (replace) render();
};

let renderToken = 0;
async function render() {
  const token = ++renderToken;
  document.documentElement.lang = locale;
  document.documentElement.dir = dir();
  if (!configured) {
    app.innerHTML = `<main class="login-page" dir="ltr"><section class="login-card"><h1>Supabase is not configured</h1><p>Open <code>assets/js/config.js</code> and paste your project URL and anon key.</p></section></main>`;
    return;
  }
  const route = parseRoute();
  if (!session) {
    if (route.name !== 'login') return go('#/login', true);
    return renderLogin();
  }
  if (route.name === 'login') return go('#/dashboard', true);

  renderLayout(route);
  const host = document.getElementById('admin-content');
  host.innerHTML = loadingHtml();
  let html = '';
  try {
    if (route.name === 'dashboard') html = await viewDashboard();
    else if (route.name === 'texts') html = await viewTexts();
    else if (route.name === 'list') html = await viewList(route.resource);
    else html = await viewEditor(route.resource, route.id);
  } catch (error) {
    console.error(error);
    html = loadErrorHtml();
  }
  if (token !== renderToken) return; // user navigated away meanwhile
  host.innerHTML = html;
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */
function renderLogin(error = '') {
  app.innerHTML = `
    <main class="login-page" dir="${dir()}">
      <button class="locale-switch login-locale" data-action="toggle-locale">${locale === 'ar' ? 'English' : 'العربية'}</button>
      <section class="login-card">
        <a class="admin-brand login-brand" href="#/login"><span class="brand-mark">B.</span><span><strong>Baraa</strong><small>${esc(t('brand'))}</small></span></a>
        <span class="eyebrow">${esc(t('dashboard'))}</span>
        <h1>${esc(t('welcome'))}</h1>
        <p>${esc(t('loginHint'))}</p>
        <form class="login-form" id="login-form">
          <label>${esc(t('email'))}<input type="email" name="email" autocomplete="username" required /></label>
          <label>${esc(t('password'))}<input type="password" name="password" autocomplete="current-password" required /></label>
          ${error ? `<div class="form-error" role="alert">${esc(error)}</div>` : ''}
          <button class="button button-primary login-submit" type="submit">${esc(t('signIn'))}${icon('arrow')}</button>
        </form>
        <small class="secure-note">${esc(t('contentSaved'))}</small>
      </section>
    </main>`;
}

async function handleLogin(form) {
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  button.innerHTML = '<span class="spinner"></span>';
  const email = form.email.value.trim();
  const password = form.password.value;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) return renderLogin(t('loginError'));
  const confirmed = await confirmAdmin(data.session);
  if (!confirmed) {
    await supabase.auth.signOut();
    return renderLogin(t('notAdmin'));
  }
  session = confirmed;
  go('#/dashboard', true);
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */
function renderLayout(route) {
  const activeName = route.name === 'dashboard' ? 'dashboard' : route.name === 'texts' ? 'texts' : route.resource;
  const nav = [
    { href: '#/dashboard', key: 'dashboard', icon: 'home', active: activeName === 'dashboard' },
    ...RESOURCE_NAMES.map((name) => ({
      href: `#/content/${name}`,
      key: RESOURCES[name].key,
      icon: RESOURCES[name].icon,
      active: activeName === name,
    })),
    { href: '#/texts', key: 'siteTexts', icon: 'settings', active: activeName === 'texts' },
  ];
  const email = session.user.email ?? '';
  app.innerHTML = `
    <div class="admin-app" dir="${dir()}">
      <div class="sidebar-backdrop" data-action="close-menu"></div>
      <aside class="admin-sidebar" id="admin-sidebar">
        <a class="admin-brand" href="#/dashboard"><span class="brand-mark">B.</span><span><strong>Baraa</strong><small>${esc(t('brand'))}</small></span></a>
        <div class="sidebar-label">${esc(t('dashboard'))}</div>
        <nav class="sidebar-nav" id="admin-navigation" aria-label="${esc(t('dashboard'))}">
          ${nav
            .map(
              (item) => `<a href="${item.href}" class="sidebar-link${item.active ? ' sidebar-link-active' : ''}" ${item.active ? 'aria-current="page"' : ''}>
                ${icon(item.icon)}<span>${esc(t(item.key))}</span>${item.active ? '<span class="active-indicator"></span>' : ''}</a>`,
            )
            .join('')}
        </nav>
        <div class="sidebar-bottom">
          <button class="sidebar-link sign-out-link" data-action="sign-out">${icon('logout')}<span>${esc(t('signOut'))}</span></button>
          <div class="admin-user">
            <span class="avatar">${esc(email.slice(0, 1).toUpperCase() || 'B')}</span>
            <span><strong>${esc(email)}</strong><small>admin</small></span>
          </div>
        </div>
      </aside>
      <div class="admin-main">
        <header class="admin-topbar">
          <button class="mobile-menu-button" data-action="toggle-menu" aria-label="${esc(t('openMenu'))}" aria-controls="admin-navigation"><span></span><span></span><span></span></button>
          <div class="topbar-page">${esc(t(activeName === 'dashboard' ? 'dashboard' : activeName === 'texts' ? 'siteTexts' : RESOURCES[activeName].key))}</div>
          <div class="topbar-actions">
            <span class="user-email">${esc(email)}</span>
            <button class="locale-switch" data-action="toggle-locale">${locale === 'ar' ? 'English' : 'العربية'}</button>
          </div>
        </header>
        <main class="admin-content" id="admin-content"></main>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */
async function viewDashboard() {
  const { data, error } = await supabase.rpc('admin_overview');
  if (error) throw error;
  const totals = (data.stats ?? []).reduce(
    (sum, s) => ({ total: sum.total + s.total, drafts: sum.drafts + s.drafts, published: sum.published + s.published }),
    { total: 0, drafts: 0, published: 0 },
  );
  const stat = (label, value, tone) =>
    `<div class="stat-card stat-${tone}"><span class="stat-decoration"></span><span class="stat-label">${esc(label)}</span><strong>${value.toLocaleString()}</strong><span class="stat-note">${esc(t('academicPortfolio'))}</span></div>`;

  const rows = (data.recent ?? [])
    .map((item) => {
      const res = RESOURCES[item.resource];
      return `<tr>
        <td><strong>${esc(item.label?.[locale] || item.slug || '—')}</strong><small class="table-subtitle">${esc(t(res.key))}</small></td>
        <td>${statusBadge(item.status)}</td>
        <td>${fmtDate(item.updated_at)}</td>
        <td><a class="table-action" href="#/content/${item.resource}/${item.id}">${esc(t('edit'))}${icon('arrow')}</a></td>
      </tr>`;
    })
    .join('');

  return `
    <div class="page-stack">
      <div class="page-heading">
        <div><span class="eyebrow">${esc(t('brand'))}</span><h1>${esc(t('dashboardTitle'))}</h1><p>${esc(t('dashboardIntro'))}</p></div>
        <a class="button button-primary" href="#/content/clinical-cases/new">${esc(t('create'))}${icon('arrow')}</a>
      </div>
      <div class="stats-grid">${stat(t('totalContent'), totals.total, 'rose')}${stat(t('published'), totals.published, 'green')}${stat(t('drafts'), totals.drafts, 'sand')}</div>
      <section class="panel">
        <div class="panel-heading"><div><span class="eyebrow">${esc(t('dashboard'))}</span><h2>${esc(t('recentContent'))}</h2></div></div>
        ${
          rows
            ? `<div class="table-wrap"><table><thead><tr><th>${esc(t('title'))}</th><th>${esc(t('status'))}</th><th>${esc(t('lastUpdated'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
            : emptyPanelHtml()
        }
      </section>
      <div class="quick-links">
        ${RESOURCE_NAMES.map(
          (name) => `<a class="quick-link" href="#/content/${name}"><span class="quick-link-icon">${icon(RESOURCES[name].icon)}</span>
            <span><strong>${esc(t(RESOURCES[name].key))}</strong><small>${esc(t('manage'))}</small></span>${icon('arrow')}</a>`,
        ).join('')}
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */
const PAGE_SIZE = 10;
let listState = { resource: '', page: 1, q: '', status: '' };

async function viewList(resourceName) {
  if (listState.resource !== resourceName) listState = { resource: resourceName, page: 1, q: '', status: '' };
  const res = RESOURCES[resourceName];
  const select = res.images ? '*, content_images(url, position)' : '*';
  let query = supabase.from(res.table).select(select, { count: 'exact' }).order('created_at', { ascending: false });
  if (listState.status) query = query.eq('status', listState.status);
  if (listState.q) {
    const q = listState.q.replace(/[,()*%\\"']/g, ' ').trim();
    if (q) query = query.or(`slug.ilike.*${q}*,${res.titleField}->>ar.ilike.*${q}*,${res.titleField}->>en.ilike.*${q}*`);
  }
  const from = (listState.page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);
  if (error) throw error;
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const rows = data
    .map((record) => {
      const thumb = resourceName === 'media' ? record.url : sortByPosition(record.content_images)[0]?.url;
      return `<tr>
        <td><div class="item-cell">${thumb ? `<img class="media-thumb" src="${esc(thumb)}" alt="" />` : ''}<strong>${esc(recordTitle(record, res.titleField))}</strong></div></td>
        <td><span class="slug-text">${esc(record.slug || '—')}</span></td>
        <td>${statusBadge(record.status)}</td>
        <td>${fmtDate(record.updated_at)}</td>
        <td><div class="row-actions">
          <button class="icon-action" data-action="edit" data-id="${record.id}" aria-label="${esc(t('edit'))}">${icon('project')}</button>
          <button class="icon-action danger-action" data-action="delete" data-id="${record.id}" aria-label="${esc(t('delete'))}">${icon('logout')}</button>
        </div></td>
      </tr>`;
    })
    .join('');

  const canCreate = resourceName !== 'website-settings' || total === 0;
  return `
    <div class="page-stack">
      <div class="page-heading">
        <div>
          <span class="eyebrow">${esc(t('manage'))}</span><h1>${esc(t(res.key))}</h1>
          <p>${esc(resourceName === 'profiles' ? t('profileTip') : resourceName === 'website-settings' ? t('settingsTip') : t('contentSaved'))}</p>
        </div>
        <div class="heading-actions">
          ${resourceName === 'media' ? `<label class="button button-secondary upload-label" id="media-upload-label"><span>${esc(t('fileUpload'))}</span><input type="file" id="media-upload" accept="image/jpeg,image/png,image/webp" multiple /></label>` : ''}
          ${canCreate ? `<a class="button button-primary" href="#/content/${resourceName}/new">${esc(t('create'))}${icon('arrow')}</a>` : ''}
        </div>
      </div>
      <section class="panel list-panel">
        <div class="list-toolbar">
          <form class="search-form" id="search-form">
            <label class="search-field">${icon('search')}<input name="q" value="${esc(listState.q)}" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" /><button type="submit" class="sr-only">Search</button></label>
          </form>
          <label class="select-filter"><span class="sr-only">${esc(t('statusFilter'))}</span>
            <select id="status-filter">
              <option value="">${esc(t('statusFilter'))}</option>
              <option value="draft" ${listState.status === 'draft' ? 'selected' : ''}>${esc(t('draft'))}</option>
              <option value="published" ${listState.status === 'published' ? 'selected' : ''}>${esc(t('statusPublished'))}</option>
            </select>
          </label>
        </div>
        ${
          data.length === 0
            ? emptyPanelHtml()
            : `<div class="table-wrap"><table>
                <thead><tr><th>${esc(t(res.titleField === 'name' ? 'name' : res.titleField === 'site_title' ? 'siteTitle' : 'title'))}</th><th>${esc(t('slug'))}</th><th>${esc(t('status'))}</th><th>${esc(t('lastUpdated'))}</th><th class="actions-heading">${esc(t('manage'))}</th></tr></thead>
                <tbody>${rows}</tbody></table></div>
              <div class="pagination">
                <span>${esc(t('page'))} ${listState.page} ${esc(t('of'))} ${totalPages} · ${total} ${esc(t('showing'))}</span>
                <div>
                  <button class="button button-small button-secondary" data-action="prev-page" ${listState.page <= 1 ? 'disabled' : ''}>${esc(t('previous'))}</button>
                  <button class="button button-small button-secondary" data-action="next-page" ${listState.page >= totalPages ? 'disabled' : ''}>${esc(t('next'))}</button>
                </div>
              </div>`
        }
      </section>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Site texts (menu names, headings, buttons...)                       */
/* ------------------------------------------------------------------ */
let textsState = null; // { overrides: {key: {ar,en}}, values: {key: {ar,en}} }

async function viewTexts() {
  const { data, error } = await supabase.from('site_texts').select('key, value');
  if (error) throw error;
  const overrides = Object.fromEntries(data.map((row) => [row.key, row.value]));
  const keys = Object.keys(siteDefaults.ar);
  const values = {};
  for (const key of keys) {
    values[key] = { ar: overrides[key]?.ar ?? siteDefaults.ar[key], en: overrides[key]?.en ?? siteDefaults.en[key] };
  }
  textsState = { overrides, values, keys };

  const field = (key, lang) => {
    const value = values[key][lang];
    const long = value.length > 60 || value.includes('\n');
    return `<label dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><span>${lang === 'ar' ? 'العربية' : 'English'}</span>
      ${
        long
          ? `<textarea rows="${Math.min(6, Math.ceil(value.length / 60) + 1)}" data-text-key="${esc(key)}" data-lang="${lang}">${esc(value)}</textarea>`
          : `<input data-text-key="${esc(key)}" data-lang="${lang}" value="${esc(value)}" />`
      }</label>`;
  };

  return `
    <div class="page-stack">
      <div class="page-heading">
        <div><span class="eyebrow">${esc(t('manage'))}</span><h1>${esc(t('siteTexts'))}</h1><p>${esc(t('textsIntro'))}</p></div>
        <div class="heading-actions"><button class="button button-primary" data-action="save-texts" id="save-texts">${esc(t('saveTexts'))}${icon('arrow')}</button></div>
      </div>
      <section class="panel editor-panel">
        <label class="search-field texts-search">${icon('search')}<input id="texts-search" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" /></label>
        <div class="texts-list">
          ${keys
            .map(
              (key) => `<fieldset class="bilingual-field text-row" data-row-key="${esc(key)}" data-row-text="${esc((key + ' ' + siteDefaults.ar[key] + ' ' + siteDefaults.en[key]).toLowerCase())}">
                <legend><code>${esc(key)}</code>${overrides[key] ? ` <span class="status-badge status-published"><i></i>${esc(t('edited'))}</span>` : ''}</legend>
                <div class="language-inputs">${field(key, 'ar')}${field(key, 'en')}</div></fieldset>`,
            )
            .join('')}
        </div>
      </section>
    </div>`;
}

async function saveTexts() {
  const { overrides, values, keys } = textsState;
  const upserts = [];
  const resets = [];
  for (const key of keys) {
    const ar = values[key].ar.trim() || siteDefaults.ar[key];
    const en = values[key].en.trim() || siteDefaults.en[key];
    const same = ar === siteDefaults.ar[key] && en === siteDefaults.en[key];
    if (same) {
      if (overrides[key]) resets.push(key);
    } else if (overrides[key]?.ar !== ar || overrides[key]?.en !== en) {
      upserts.push({ key, value: { ar, en } });
    }
  }
  const button = document.getElementById('save-texts');
  if (button) button.disabled = true;
  try {
    if (upserts.length) {
      const { error } = await supabase.from('site_texts').upsert(upserts, { onConflict: 'key' });
      if (error) throw error;
    }
    if (resets.length) {
      const { error } = await supabase.from('site_texts').delete().in('key', resets);
      if (error) throw error;
    }
    toast(t('saveSuccess'));
    render();
  } catch (error) {
    console.error(error);
    toast(t('saveError'), 'error');
    if (button) button.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* Image upload (Supabase Storage)                                     */
/* ------------------------------------------------------------------ */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 2000;

async function detectImageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (from, to) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Shrinks big photos (max 2000px) and converts to WebP so pages load fast and storage lasts longer. */
async function prepareImage(file, type) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (blob && blob.type === 'image/webp' && blob.size > 0) return { blob, type: 'image/webp', ext: 'webp' };
  } catch {
    /* fall through: upload the original */
  }
  return { blob: file, type, ext: type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg' };
}

class UploadError extends Error {}

async function uploadMedia(file) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(t('uploadTooLarge'));
  const type = await detectImageType(file);
  if (!type) throw new UploadError(t('invalidImage'));
  const { blob, type: contentType, ext } = await prepareImage(file, type);

  const path = `uploads/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, {
    contentType,
    cacheControl: '31536000',
    upsert: false,
  });
  if (uploadError) throw uploadError;
  const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);

  const base = file.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'Image';
  const title = locale === 'ar' ? { ar: base, en: 'New image' } : { ar: 'صورة جديدة', en: base };
  const { data: row, error } = await supabase
    .from('media')
    .insert({
      title,
      alt_text: { ar: 'صورة أكاديمية', en: 'Academic image' },
      url: pub.publicUrl,
      storage_path: path,
      format: ext,
      bytes: Math.max(1, blob.size),
      status: 'draft',
    })
    .select()
    .single();
  if (error) {
    await supabase.storage.from(STORAGE_BUCKET).remove([path]); // don't leave orphan files
    throw error;
  }
  return row;
}

const uploadErrorMessage = (error) => (error instanceof UploadError ? error.message : t('uploadError'));

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */
let editor = null; // { resource, id, form, validation, saving, previewOpen, uploadKind, uploading }

const emptyForm = (resourceName) => {
  const res = RESOURCES[resourceName];
  const form = { status: 'draft' };
  for (const [field] of res.textFields) form[field] = blank();
  if (resourceName === 'clinical-cases') Object.assign(form, { category: '', consent: false });
  if (res.images) form.images = [];
  if (resourceName === 'website-settings') form.contact = { email: '', whatsappUrl: '', instagramUrl: '', facebookUrl: '' };
  if (resourceName === 'media') Object.assign(form, { url: '', storage_path: '', format: '', bytes: 0 });
  return form;
};

async function viewEditor(resourceName, idParam) {
  const res = RESOURCES[resourceName];
  const isNew = idParam === 'new';
  if (!editor || editor.resource !== resourceName || editor.id !== (isNew ? null : idParam)) {
    const form = emptyForm(resourceName);
    if (!isNew) {
      const { data, error } = await supabase
        .from(res.table)
        .select(res.images ? '*, content_images(*)' : '*')
        .eq('id', idParam)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('not found');
      Object.assign(form, data);
      for (const [field] of res.textFields) form[field] = { ...blank(), ...(data[field] ?? {}) };
      if (resourceName === 'website-settings') form.contact = { ...form.contact, ...(data.contact ?? {}) };
      if (res.images) {
        form.images = sortByPosition(data.content_images).map((img, i) => ({
          url: img.url,
          storage_path: img.storage_path ?? '',
          media_id: img.media_id ?? '',
          alt_text: { ...blank(), ...(img.alt_text ?? {}) },
          caption: { ...blank(), ...(img.caption ?? {}) },
          kind: img.kind,
          position: img.position ?? (i + 1) * 10,
        }));
        delete form.content_images;
      }
    }
    editor = { resource: resourceName, id: isNew ? null : idParam, form, validation: '', saving: false, previewOpen: false, uploadKind: 'gallery', uploading: false };
  }
  return editorHtml();
}

function textPairHtml(field, labelKey, { required = false, multiline = false } = {}) {
  const value = editor.form[field] ?? blank();
  return `<fieldset class="bilingual-field">
    <legend>${esc(t(labelKey))}${required ? '<span class="required-mark"> *</span>' : ''}</legend>
    <div class="language-inputs">
      ${['ar', 'en']
        .map(
          (lang) => `<label dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><span>${lang === 'ar' ? 'العربية' : 'English'}</span>
            ${
              multiline
                ? `<textarea rows="3" data-field="${field}" data-lang="${lang}">${esc(value[lang])}</textarea>`
                : `<input data-field="${field}" data-lang="${lang}" value="${esc(value[lang])}" />`
            }</label>`,
        )
        .join('')}
    </div></fieldset>`;
}

function imagesHtml() {
  const { form, resource, uploading, uploadKind } = editor;
  const kindOptions = (selected) =>
    ['gallery', 'before', 'after'].map((k) => `<option value="${k}" ${selected === k ? 'selected' : ''}>${esc(t(k))}</option>`).join('');
  return `
    <section class="image-manager" aria-labelledby="image-manager-title">
      <div class="field-heading">
        <div><h3 id="image-manager-title">${esc(t('images'))}</h3><p>${esc(t('uploadHint'))}</p></div>
        <div class="upload-controls">
          ${resource === 'clinical-cases' ? `<label class="image-kind-select"><span class="sr-only">${esc(t('imageKind'))}</span><select id="upload-kind">${kindOptions(uploadKind)}</select></label>` : ''}
          <label class="button button-secondary upload-label${uploading ? ' disabled' : ''}"><span>${esc(uploading ? t('uploading') : t('uploadImages'))}</span>
            <input type="file" id="editor-upload" accept="image/jpeg,image/png,image/webp" multiple ${uploading ? 'disabled' : ''} /></label>
        </div>
      </div>
      ${
        form.images.length === 0
          ? `<div class="image-empty">${esc(t('previewEmpty'))}</div>`
          : `<div class="image-list">${form.images
              .map(
                (image, index) => `<article class="image-editor">
              <div class="image-editor-preview"><img src="${esc(image.url)}" alt="${esc(image.alt_text?.[locale] || '')}" /><span class="image-order">#${image.position}</span></div>
              <div class="image-editor-fields">
                <div class="image-meta-row">
                  <select data-img="${index}" data-img-field="kind">${kindOptions(image.kind)}</select>
                  <label class="order-field"><span>${esc(t('order'))}</span><input type="number" min="0" max="1000" data-img="${index}" data-img-field="position" value="${image.position ?? 0}" /></label>
                  <button type="button" class="text-button danger-text" data-action="remove-image" data-img="${index}">${esc(t('removeImage'))}</button>
                </div>
                ${imagePairHtml(index, 'alt_text', t('altText'), image.alt_text, true)}
                ${imagePairHtml(index, 'caption', t('caption'), image.caption, false)}
              </div></article>`,
              )
              .join('')}</div>`
      }
    </section>`;
}

const imagePairHtml = (index, field, label, value, required) => `
  <div class="image-text-pair"><span class="image-field-label">${esc(label)}${required ? ' *' : ''}</span>
    <div>${['ar', 'en']
      .map(
        (lang) => `<label dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><small>${lang === 'ar' ? 'عربي' : 'EN'}</small>
          <input data-img="${index}" data-img-field="${field}" data-lang="${lang}" value="${esc(value?.[lang] ?? '')}" /></label>`,
      )
      .join('')}</div></div>`;

function photoFieldHtml() {
  const photo = RESOURCES[editor.resource].photo;
  if (!photo) return '';
  const url = editor.form[photo.url];
  return `<div class="photo-field">
    <div class="contact-fields-heading"><h3>${esc(t(photo.labelKey))}</h3><p>${esc(t('photoHint'))}</p></div>
    ${url ? `<img class="media-thumb" style="width:200px;height:auto;max-height:260px;object-fit:cover" src="${esc(url)}" alt="" />` : ''}
    <div class="upload-controls">
      <label class="button button-secondary upload-label${editor.uploadingPhoto ? ' disabled' : ''}"><span>${esc(editor.uploadingPhoto ? t('uploading') : t('chooseImage'))}</span>
        <input type="file" id="photo-upload" accept="image/jpeg,image/png,image/webp" ${editor.uploadingPhoto ? 'disabled' : ''} /></label>
      ${url ? `<button type="button" class="text-button danger-text" data-action="remove-photo">${esc(t('removePhoto'))}</button>` : ''}
    </div>
  </div>`;
}

function editorHtml() {
  const { resource, id, form, validation, saving } = editor;
  const res = RESOURCES[resource];
  const isNew = !id;
  const sectionTitle = t(resource === 'profiles' ? 'profile' : resource === 'website-settings' ? 'settings' : resource === 'media' ? 'media' : 'title');

  const contactFields =
    resource === 'website-settings'
      ? `<div class="contact-fields">
          <div class="contact-fields-heading"><h3>${esc(t('socialSettings'))}</h3><p>${esc(t('settingsTip'))}</p></div>
          ${[
            ['email', 'emailContact', 'email', 'name@example.com'],
            ['whatsappUrl', 'whatsapp', 'url', 'https://'],
            ['instagramUrl', 'instagram', 'url', 'https://'],
            ['facebookUrl', 'facebook', 'url', 'https://'],
          ]
            .map(
              ([field, label, type, placeholder]) => `<label class="form-control"><span>${esc(t(label))}</span>
                <input type="${type}" dir="ltr" data-contact="${field}" value="${esc(form.contact?.[field] ?? '')}" placeholder="${placeholder}" /></label>`,
            )
            .join('')}
        </div>`
      : '';

  const mediaFields =
    resource === 'media'
      ? `<div class="media-form-fields">
          ${form.url ? `<img class="media-thumb" style="width:160px;height:auto" src="${esc(form.url)}" alt="" />` : ''}
          ${[
            ['url', 'url'],
            ['storage_path', 'storagePath'],
            ['format', 'format'],
            ['bytes', 'bytes'],
          ]
            .map(
              ([field, label]) => `<label class="form-control"><span>${esc(t(label))}</span>
                <input dir="ltr" data-plain="${field}" ${field === 'url' || field === 'storage_path' ? 'readonly' : ''} type="${field === 'bytes' ? 'number' : 'text'}" value="${esc(form[field] ?? '')}" /></label>`,
            )
            .join('')}
        </div>`
      : '';

  return `
    <div class="page-stack editor-page">
      <div class="page-heading editor-heading">
        <div>
          <a class="back-link" href="#/content/${resource}">‹ ${esc(t(res.key))}</a>
          <span class="eyebrow">${esc(isNew ? t('create') : t('edit'))}</span>
          <h1>${esc(isNew ? t('create') : recordTitle(form, res.titleField))}</h1>
          <p>${esc(t('bilingualHelp'))}</p>
        </div>
        <div class="heading-actions"><button class="button button-secondary" type="button" data-action="open-preview" id="preview-trigger">${esc(t('preview'))}</button></div>
      </div>
      <form class="editor-form" id="editor-form" novalidate>
        <section class="panel editor-panel">
          <div class="panel-heading"><div><span class="eyebrow">${esc(t('edit'))}</span><h2>${esc(sectionTitle)}</h2></div></div>
          ${res.textFields.map(([field, labelKey, opts]) => textPairHtml(field, labelKey, opts)).join('')}
          ${
            resource === 'clinical-cases'
              ? `<div class="form-columns"><label class="form-control"><span>${esc(t('category'))} <span class="required-mark">*</span></span>
                  <select data-plain="category"><option value="">${esc(t('chooseCategory'))}</option>
                  ${CATEGORIES.map((c) => `<option value="${c}" ${form.category === c ? 'selected' : ''}>${esc(t(c === 'oral-surgery' ? 'oralSurgery' : c))}</option>`).join('')}
                  </select></label><span></span></div>
                <label class="consent-field"><input type="checkbox" data-plain="consent" ${form.consent ? 'checked' : ''} /><span>${esc(t('consent'))}</span></label>`
              : ''
          }
          ${photoFieldHtml()}${contactFields}${mediaFields}
        </section>
        ${res.images ? `<section class="panel editor-panel image-panel" id="images-panel">${imagesHtml()}</section>` : ''}
        <section class="panel editor-panel status-panel">
          <div><h2>${esc(t('status'))}</h2><p>${esc(t('contentSaved'))}</p></div>
          <label class="status-select"><span>${esc(t('status'))}</span>
            <select data-plain="status">
              <option value="draft" ${form.status === 'draft' ? 'selected' : ''}>${esc(t('draft'))}</option>
              <option value="published" ${form.status === 'published' ? 'selected' : ''}>${esc(t('statusPublished'))}</option>
            </select></label>
          ${resource === 'clinical-cases' && form.status === 'published' && !form.consent ? `<p class="field-error">${esc(t('consentRequired'))}</p>` : ''}
        </section>
        ${validation ? `<div class="form-error editor-error" role="alert">${esc(validation)}</div>` : ''}
        <div class="editor-actions">
          <a class="button button-secondary" href="#/content/${resource}">${esc(t('cancel'))}</a>
          <button class="button button-secondary" type="button" data-action="save" data-status="draft" ${saving ? 'disabled' : ''}>${esc(t('saveDraft'))}</button>
          <button class="button button-primary" type="button" data-action="save" data-status="published" ${saving ? 'disabled' : ''}>${saving ? '<span class="spinner"></span>' : esc(t('publish'))}${icon('arrow')}</button>
        </div>
      </form>
      ${editor.previewOpen ? previewHtml() : ''}
    </div>`;
}

function previewHtml() {
  const { form, resource } = editor;
  const res = RESOURCES[resource];
  const images = sortByPosition(form.images);
  const lead = form.summary?.[locale] || form.bio?.[locale] || form.description?.[locale] || form.tagline?.[locale] || '';
  return `
    <div class="dialog-backdrop" role="presentation" data-action="close-preview-backdrop">
      <section class="preview-dialog" role="dialog" aria-modal="true" aria-labelledby="preview-title" tabindex="-1" dir="${dir()}">
        <div class="dialog-header"><h2 id="preview-title">${esc(t('preview'))}</h2>
          <button class="icon-action" data-action="close-preview" aria-label="${esc(t('close'))}" id="preview-close">×</button></div>
        <span class="eyebrow">${esc(t(form.status === 'published' ? 'statusPublished' : 'draft'))}</span>
        <h3>${esc(recordTitle(form, res.titleField))}</h3>
        <p>${esc(lead)}</p>
        ${form.student_role?.[locale] ? `<p class="preview-role">${esc(form.student_role[locale])}</p>` : ''}
        ${form.consent ? `<p class="consent-preview">✓ ${esc(t('previewConsent'))}</p>` : ''}
        ${
          images.length
            ? `<div class="preview-images">${images
                .map(
                  (image) => `<figure><img src="${esc(image.url)}" alt="${esc(image.alt_text?.[locale])}" />
                    <figcaption>${esc(image.caption?.[locale] || image.alt_text?.[locale])} · ${esc(t(image.kind))}</figcaption></figure>`,
                )
                .join('')}</div>`
            : `<p>${esc(t('previewEmpty'))}</p>`
        }
        <button class="button button-primary" data-action="close-preview">${esc(t('close'))}</button>
      </section>
    </div>`;
}

const repaintEditor = () => {
  const host = document.getElementById('admin-content');
  if (host && editor) host.innerHTML = editorHtml();
};
const repaintImages = () => {
  const panel = document.getElementById('images-panel');
  if (panel) panel.innerHTML = imagesHtml();
  else repaintEditor();
};

/* ---- validation + payload (mirrors the rules in schema.sql) ---- */
function buildPayload(status) {
  const { resource, form } = editor;
  const res = RESOURCES[resource];
  const payload = { status };
  for (const [field, , opts] of res.textFields) {
    const value = form[field];
    if (!opts.required && empty(value)) payload[field] = null;
    else payload[field] = { ar: value.ar.trim(), en: value.en.trim() };
  }
  if (res.photo) {
    payload[res.photo.url] = form[res.photo.url] || null;
    payload[res.photo.path] = form[res.photo.path] || null;
  }
  if (resource === 'clinical-cases') {
    payload.category = form.category;
    payload.consent = Boolean(form.consent);
  }
  if (resource === 'website-settings') {
    const contact = Object.fromEntries(Object.entries(form.contact ?? {}).map(([k, v]) => [k, String(v ?? '').trim()]).filter(([, v]) => v));
    payload.contact = Object.keys(contact).length ? contact : null;
  }
  if (resource === 'media') {
    Object.assign(payload, { url: form.url, storage_path: form.storage_path, format: form.format, bytes: Number(form.bytes) });
  }
  return payload;
}

function validate(status, payload) {
  const { resource, form } = editor;
  const res = RESOURCES[resource];
  for (const [field, , opts] of res.textFields) {
    if (opts.required && !filled(payload[field])) return t('validation');
    if (payload[field] && !filled(payload[field])) return t('validation');
  }
  if (res.photo && payload[res.photo.url] && !isHttps(payload[res.photo.url])) return t('validation');
  if (resource === 'clinical-cases') {
    if (!CATEGORIES.includes(payload.category)) return t('validation');
    if (status === 'published' && !payload.consent) return t('consentRequired');
  }
  if (resource === 'website-settings' && payload.contact) {
    const c = payload.contact;
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return t('validation');
    for (const key of ['whatsappUrl', 'instagramUrl', 'facebookUrl']) if (c[key] && !isHttps(c[key])) return t('validation');
  }
  if (resource === 'media' && (!isHttps(payload.url) || !payload.storage_path || !payload.format || !(payload.bytes > 0))) return t('validation');
  if (res.images) {
    if (form.images.length > 20) return t('validation');
    for (const image of form.images) {
      if (!isHttps(image.url) || !filled(image.alt_text)) return t('validation');
      if (!empty(image.caption) && !filled(image.caption)) return t('validation');
      const pos = Number(image.position);
      if (!Number.isInteger(pos) || pos < 0 || pos > 1000) return t('validation');
    }
  }
  return '';
}

async function saveEditor(status) {
  const { resource, id, form } = editor;
  const res = RESOURCES[resource];
  const payload = buildPayload(status);
  const problem = validate(status, payload);
  editor.validation = problem;
  if (problem) return repaintEditor();

  editor.saving = true;
  repaintEditor();
  try {
    const query = id ? supabase.from(res.table).update(payload).eq('id', id) : supabase.from(res.table).insert(payload);
    const { data: saved, error } = await query.select().single();
    if (error) throw error;

    if (res.images) {
      const images = sortByPosition(form.images).map((image) => ({
        url: image.url,
        storage_path: image.storage_path || null,
        media_id: image.media_id || null,
        alt_text: { ar: image.alt_text.ar.trim(), en: image.alt_text.en.trim() },
        kind: image.kind,
        caption: empty(image.caption) ? null : { ar: image.caption.ar.trim(), en: image.caption.en.trim() },
        position: Number(image.position),
      }));
      const { error: imageError } = await supabase.rpc('replace_content_images', { p_owner: res.owner, p_owner_id: saved.id, p_images: images });
      if (imageError) throw imageError;
    }
    toast(t('saveSuccess'));
    editor = null; // reload fresh data from the database
    if (!id) return go(`#/content/${resource}/${saved.id}`, true);
    return render();
  } catch (error) {
    console.error(error);
    editor.saving = false;
    editor.validation = error?.code === '23505' ? t('duplicateError') : t('saveError');
    toast(editor.validation, 'error');
    repaintEditor();
  }
}

/* ---- images inside the editor ---- */
async function addImagesFromFiles(files) {
  if (!files.length) return;
  if (editor.form.images.length + files.length > 20) return toast(t('validation'), 'error');
  editor.uploading = true;
  repaintImages();
  try {
    for (const file of files) {
      const media = await uploadMedia(file);
      editor.form.images.push({
        url: media.url,
        storage_path: media.storage_path,
        media_id: media.id,
        alt_text: media.alt_text,
        caption: blank(),
        kind: editor.resource === 'clinical-cases' ? editor.uploadKind : 'gallery',
        position: (editor.form.images.length + 1) * 10,
      });
    }
    toast(t('uploadSuccess'));
  } catch (error) {
    console.error(error);
    toast(uploadErrorMessage(error), 'error');
  } finally {
    editor.uploading = false;
    repaintImages();
  }
}

/* ------------------------------------------------------------------ */
/* Events (one listener for the whole app)                             */
/* ------------------------------------------------------------------ */
app.addEventListener('submit', (event) => {
  if (event.target.id === 'login-form') {
    event.preventDefault();
    handleLogin(event.target);
  } else if (event.target.id === 'search-form') {
    event.preventDefault();
    listState.q = event.target.q.value.trim();
    listState.page = 1;
    render();
  } else if (event.target.id === 'editor-form') {
    event.preventDefault();
    saveEditor(editor.form.status);
  }
});

app.addEventListener('input', (event) => {
  const el = event.target;
  if (el.dataset.textKey && textsState) {
    textsState.values[el.dataset.textKey][el.dataset.lang] = el.value;
    return;
  }
  if (el.id === 'texts-search') {
    const q = el.value.trim().toLowerCase();
    document.querySelectorAll('.text-row').forEach((row) => {
      row.hidden = q !== '' && !row.dataset.rowText.includes(q);
    });
    return;
  }
  if (!editor) return;
  if (el.dataset.field) {
    editor.form[el.dataset.field][el.dataset.lang] = el.value;
  } else if (el.dataset.contact) {
    editor.form.contact[el.dataset.contact] = el.value;
  } else if (el.dataset.img !== undefined) {
    const image = editor.form.images[Number(el.dataset.img)];
    const field = el.dataset.imgField;
    if (field === 'alt_text' || field === 'caption') image[field][el.dataset.lang] = el.value;
    else if (field === 'position') image.position = Number(el.value);
  }
});

app.addEventListener('change', (event) => {
  const el = event.target;
  if (el.id === 'status-filter') {
    listState.status = el.value;
    listState.page = 1;
    render();
  } else if (el.id === 'media-upload') {
    uploadFromList(Array.from(el.files ?? []));
    el.value = '';
  } else if (el.id === 'editor-upload') {
    const files = Array.from(el.files ?? []);
    el.value = '';
    addImagesFromFiles(files);
  } else if (el.id === 'photo-upload') {
    const file = el.files?.[0];
    el.value = '';
    if (file) uploadPhoto(file);
  } else if (el.id === 'upload-kind') {
    editor.uploadKind = el.value;
  } else if (editor && el.dataset.plain) {
    const field = el.dataset.plain;
    editor.form[field] = el.type === 'checkbox' ? el.checked : field === 'bytes' ? Number(el.value) : el.value;
    if (field === 'status' || field === 'consent') repaintEditorKeepScroll();
  } else if (editor && el.dataset.img !== undefined && el.dataset.imgField === 'kind') {
    editor.form.images[Number(el.dataset.img)].kind = el.value;
  }
});

function repaintEditorKeepScroll() {
  const y = window.scrollY;
  repaintEditor();
  window.scrollTo(0, y);
}

async function uploadPhoto(file) {
  const photo = RESOURCES[editor.resource].photo;
  editor.uploadingPhoto = true;
  repaintEditorKeepScroll();
  try {
    const media = await uploadMedia(file);
    editor.form[photo.url] = media.url;
    editor.form[photo.path] = media.storage_path;
    toast(t('uploadSuccess'));
  } catch (error) {
    console.error(error);
    toast(uploadErrorMessage(error), 'error');
  } finally {
    editor.uploadingPhoto = false;
    repaintEditorKeepScroll();
  }
}

async function uploadFromList(files) {
  if (!files.length) return;
  const label = document.getElementById('media-upload-label');
  label?.classList.add('disabled');
  try {
    for (const file of files) await uploadMedia(file);
    toast(t('uploadSuccess'));
  } catch (error) {
    console.error(error);
    toast(uploadErrorMessage(error), 'error');
  }
  render();
}

async function deleteRecord(id) {
  const { resource } = parseRoute();
  const res = RESOURCES[resource];
  try {
    if (resource === 'media') {
      const { data: path, error } = await supabase.rpc('delete_media', { p_id: id });
      if (error) throw error;
      if (path) {
        const { error: removeError } = await supabase.storage.from(STORAGE_BUCKET).remove([path]);
        if (removeError) console.warn('File could not be removed from storage', removeError);
      }
    } else {
      const { error } = await supabase.from(res.table).delete().eq('id', id);
      if (error) throw error;
    }
    toast(t('deleteSuccess'));
    render();
  } catch (error) {
    console.error(error);
    toast(t('deleteError'), 'error');
  }
}

app.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  switch (action) {
    case 'toggle-locale':
      locale = locale === 'ar' ? 'en' : 'ar';
      try {
        localStorage.setItem('baraa-admin-locale', locale);
      } catch {
        /* ignore */
      }
      return render();
    case 'toggle-menu':
      document.getElementById('admin-sidebar')?.classList.toggle('sidebar-open');
      document.querySelector('.sidebar-backdrop')?.classList.toggle('visible');
      return;
    case 'close-menu':
      document.getElementById('admin-sidebar')?.classList.remove('sidebar-open');
      document.querySelector('.sidebar-backdrop')?.classList.remove('visible');
      return;
    case 'sign-out':
      if (!window.confirm(t('confirmSignOut'))) return;
      await supabase.auth.signOut();
      session = null;
      editor = null;
      return go('#/login', true);
    case 'reload':
      editor = null;
      return render();
    case 'edit':
      return (location.hash = `#/content/${parseRoute().resource}/${target.dataset.id}`);
    case 'delete':
      if (window.confirm(t('confirmDelete'))) deleteRecord(target.dataset.id);
      return;
    case 'prev-page':
      listState.page = Math.max(1, listState.page - 1);
      return render();
    case 'next-page':
      listState.page += 1;
      return render();
    case 'save':
      return saveEditor(target.dataset.status);
    case 'save-texts':
      return saveTexts();
    case 'remove-photo': {
      const photo = RESOURCES[editor.resource].photo;
      editor.form[photo.url] = null;
      editor.form[photo.path] = null;
      return repaintEditorKeepScroll();
    }
    case 'remove-image':
      editor.form.images.splice(Number(target.dataset.img), 1);
      return repaintImages();
    case 'open-preview':
      editor.previewOpen = true;
      repaintEditor();
      document.getElementById('preview-close')?.focus();
      return;
    case 'close-preview':
      editor.previewOpen = false;
      repaintEditor();
      document.getElementById('preview-trigger')?.focus();
      return;
    case 'close-preview-backdrop':
      if (event.target === target) {
        editor.previewOpen = false;
        repaintEditor();
      }
      return;
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && editor?.previewOpen) {
    editor.previewOpen = false;
    repaintEditor();
  }
});

window.addEventListener('hashchange', () => {
  const route = parseRoute();
  // leaving the editor discards unsaved state
  if (route.name !== 'editor' || (editor && (editor.resource !== route.resource || (editor.id ?? 'new') !== route.id))) editor = null;
  render();
});

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */
(async function start() {
  if (!configured) return render();
  app.innerHTML = loadingHtml();
  const { data } = await supabase.auth.getSession();
  session = await confirmAdmin(data.session);
  if (data.session && !session) await supabase.auth.signOut();
  supabase.auth.onAuthStateChange((eventName) => {
    if (eventName === 'SIGNED_OUT' && session) {
      session = null;
      go('#/login', true);
    }
  });
  render();
})();
