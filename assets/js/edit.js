// In-place editor for the signed-in admin.
//
// This file is only downloaded when a Supabase login exists in this browser (see core.js),
// so ordinary visitors never load it. It adds a floating "Edit" button; in edit mode every
// text/photo on the real site becomes clickable and opens a small Arabic + English form.
//
// Security does NOT depend on this file: every write is checked by the Row Level Security
// policies in database/schema.sql (only users listed in the `admins` table can change anything).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, STORAGE_BUCKET } from './config.js';
import { getLocale, getDirection, esc, t, textValue, defaultText } from './i18n.js';
import { setAdminClient } from './data.js';

/* ------------------------------------------------------------------ */
/* Words used by the editor itself                                      */
/* ------------------------------------------------------------------ */
const WORDS = {
  ar: {
    edit: 'تعديل الموقع', done: 'إنهاء التعديل', add: 'إضافة', profile: 'الملف الشخصي', settings: 'إعدادات الموقع', signOut: 'خروج',
    pages: 'الصفحات', hint: 'اضغط على أي نص أو صورة لتعديله. للتنقل بين الصفحات استخدم الروابط هنا.',
    editText: 'تعديل النص', save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', confirmDelete: 'متأكد من الحذف؟ لا يمكن التراجع.',
    reset: 'إرجاع النص الأصلي', arabic: 'العربية', english: 'English', saved: 'تم الحفظ', saveError: 'تعذّر الحفظ، حاول مرة ثانية.',
    validation: 'عبّي الحقول المطلوبة بالعربية والإنجليزية (الاثنين معاً).', consentRequired: 'لا يمكن نشر الحالة بدون تأكيد موافقة المريض.',
    duplicate: 'هذا العنصر موجود مسبقاً.', deleted: 'تم الحذف', published: 'تم النشر', hidden: 'صار مخفي عن الزوار (مسودة)',
    addCase: 'حالة سريرية', addPractical: 'عمل عملي', addProject: 'مشروع أكاديمي', addWhat: 'شو بدك تضيف؟',
    newCase: 'حالة سريرية جديدة', newPractical: 'عمل عملي جديد', newProject: 'مشروع أكاديمي جديد',
    editCase: 'تعديل الحالة', editPractical: 'تعديل العمل', editProject: 'تعديل المشروع',
    saveDraft: 'حفظ كمسودة', publish: 'حفظ ونشر', hide: 'إخفاء', show: 'نشر', editItem: 'تعديل', draftNote: 'المسودة لا تظهر للزوار.',
    category: 'التصنيف', chooseCategory: 'اختر التصنيف', consent: 'أؤكد وجود موافقة موثّقة من المريض على نشر هذه الحالة.',
    images: 'الصور', uploadImages: 'رفع صور', uploading: 'جاري الرفع...', imageKind: 'نوع الصورة', gallery: 'معرض', before: 'قبل', after: 'بعد',
    altText: 'وصف الصورة', caption: 'تعليق (اختياري)', up: 'أعلى', down: 'أسفل', remove: 'حذف', noImages: 'ما في صور بعد.',
    photo: 'الصورة', choosePhoto: 'اختيار صورة', removePhoto: 'إزالة الصورة', profilePhoto: 'الصورة الشخصية', heroImage: 'صورة غلاف الصفحة الرئيسية',
    uploadTooLarge: 'الصورة أكبر من 10MB.', invalidImage: 'الملف لازم يكون صورة JPG أو PNG أو WebP.', uploadError: 'تعذّر رفع الصورة.',
    contactTitle: 'روابط التواصل', email: 'البريد الإلكتروني', whatsapp: 'رابط واتساب', instagram: 'رابط إنستغرام', facebook: 'رابط فيسبوك',
    name: 'الاسم', headline: 'العنوان التعريفي', bio: 'نبذة', education: 'الدراسة', dental_journey: 'رحلتي مع طب الأسنان',
    academic_interests: 'الاهتمامات الأكاديمية', goals: 'الأهداف', philosophy: 'فلسفتي',
    title: 'العنوان', summary: 'ملخص', description: 'الوصف', student_role: 'دور الطالبة', site_title: 'عنوان الموقع', tagline: 'الوصف المختصر',
    loading: 'جاري التحميل...', signedOut: 'تم تسجيل الخروج', bothLangs: 'اكتب النص بالعربية والإنجليزية.',
    restorative: 'ترميمية', endodontics: 'لبية', periodontics: 'لثوية', prosthodontics: 'تعويضات', 'oral-surgery': 'جراحة فموية', other: 'أخرى',
  },
  en: {
    edit: 'Edit site', done: 'Finish editing', add: 'Add', profile: 'Profile', settings: 'Site settings', signOut: 'Sign out',
    pages: 'Pages', hint: 'Click any text or photo to edit it. Use the links here to move between pages.',
    editText: 'Edit text', save: 'Save', cancel: 'Cancel', delete: 'Delete', confirmDelete: 'Delete this for good? This cannot be undone.',
    reset: 'Restore original text', arabic: 'العربية', english: 'English', saved: 'Saved', saveError: 'Could not save, please try again.',
    validation: 'Fill the required fields in both Arabic and English.', consentRequired: 'A case cannot be published without documented patient consent.',
    duplicate: 'This item already exists.', deleted: 'Deleted', published: 'Published', hidden: 'Now hidden from visitors (draft)',
    addCase: 'Clinical case', addPractical: 'Practical work', addProject: 'Academic project', addWhat: 'What would you like to add?',
    newCase: 'New clinical case', newPractical: 'New practical work', newProject: 'New academic project',
    editCase: 'Edit case', editPractical: 'Edit work', editProject: 'Edit project',
    saveDraft: 'Save as draft', publish: 'Save & publish', hide: 'Hide', show: 'Publish', editItem: 'Edit', draftNote: 'Drafts are not shown to visitors.',
    category: 'Category', chooseCategory: 'Choose a category', consent: 'I confirm documented patient consent exists to publish this case.',
    images: 'Images', uploadImages: 'Upload images', uploading: 'Uploading...', imageKind: 'Image type', gallery: 'Gallery', before: 'Before', after: 'After',
    altText: 'Image description', caption: 'Caption (optional)', up: 'Up', down: 'Down', remove: 'Remove', noImages: 'No images yet.',
    photo: 'Photo', choosePhoto: 'Choose photo', removePhoto: 'Remove photo', profilePhoto: 'Profile photo', heroImage: 'Home page cover image',
    uploadTooLarge: 'The image is larger than 10MB.', invalidImage: 'The file must be a JPG, PNG or WebP image.', uploadError: 'Could not upload the image.',
    contactTitle: 'Contact links', email: 'Email', whatsapp: 'WhatsApp link', instagram: 'Instagram link', facebook: 'Facebook link',
    name: 'Name', headline: 'Headline', bio: 'Bio', education: 'Education', dental_journey: 'Dental journey',
    academic_interests: 'Academic interests', goals: 'Goals', philosophy: 'Philosophy',
    title: 'Title', summary: 'Summary', description: 'Description', student_role: 'Student role', site_title: 'Site title', tagline: 'Tagline',
    loading: 'Loading...', signedOut: 'Signed out', bothLangs: 'Write the text in both Arabic and English.',
    restorative: 'Restorative', endodontics: 'Endodontics', periodontics: 'Periodontics', prosthodontics: 'Prosthodontics', 'oral-surgery': 'Oral surgery', other: 'Other',
  },
};
const u = (key) => WORDS[getLocale()][key] ?? key;

/* ------------------------------------------------------------------ */
/* What can be edited                                                   */
/* ------------------------------------------------------------------ */
const CATEGORIES = ['restorative', 'endodontics', 'periodontics', 'prosthodontics', 'oral-surgery', 'other'];

// fields: [column, { required, multiline }]
const RES = {
  profiles: {
    singleton: true,
    titleKey: 'profile',
    photo: { url: 'photo_url', path: 'photo_path', labelKey: 'profilePhoto' },
    fields: [
      ['name', { required: true }],
      ['headline', { required: true }],
      ['bio', { required: true, multiline: true }],
      ['education', { required: true, multiline: true }],
      ['dental_journey', { multiline: true }],
      ['academic_interests', { multiline: true }],
      ['goals', { multiline: true }],
      ['philosophy', { multiline: true }],
    ],
  },
  clinical_cases: {
    newKey: 'newCase', editKey: 'editCase', ownerCol: 'clinical_case_id', owner: 'clinical_cases', images: true,
    fields: [['title', { required: true }], ['summary', { required: true, multiline: true }], ['student_role', { required: true, multiline: true }]],
  },
  practical_works: {
    newKey: 'newPractical', editKey: 'editPractical', ownerCol: 'practical_work_id', owner: 'practical_works', images: true,
    fields: [['title', { required: true }], ['description', { required: true, multiline: true }], ['student_role', { required: true, multiline: true }]],
  },
  academic_projects: {
    newKey: 'newProject', editKey: 'editProject', ownerCol: 'academic_project_id', owner: 'academic_projects', images: true,
    fields: [['title', { required: true }], ['summary', { required: true, multiline: true }], ['description', { required: true, multiline: true }]],
  },
  website_settings: {
    singleton: true,
    titleKey: 'settings',
    contact: true,
    photo: { url: 'hero_image_url', path: 'hero_image_path', labelKey: 'heroImage' },
    fields: [['site_title', { required: true }], ['tagline', { required: true, multiline: true }]],
  },
};
const FORM_ALIAS = { profiles: 'profiles', settings: 'website_settings' };
const ADD_LABELS = { clinical_cases: 'addCase', practical_works: 'addPractical', academic_projects: 'addProject' };

const blank = () => ({ ar: '', en: '' });
const filled = (v) => Boolean(v && v.ar?.trim() && v.en?.trim());
const empty = (v) => !v || (!v.ar?.trim() && !v.en?.trim());
const isHttps = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* State                                                                */
/* ------------------------------------------------------------------ */
const FLAG = 'baraa-edit-mode';
let client = null;
let editing = false;
let modal = null; // { root, onClose }

const refresh = () => document.dispatchEvent(new CustomEvent('baraa:reload'));
const $ = (selector, root = document) => root.querySelector(selector);

function toast(message, tone = 'ok') {
  let stack = $('#edit-toasts');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'edit-toasts';
    stack.className = 'edit-ui';
    stack.setAttribute('aria-live', 'polite');
    document.body.append(stack);
  }
  const el = document.createElement('div');
  el.className = `edit-toast edit-toast-${tone}`;
  el.textContent = message;
  stack.append(el);
  setTimeout(() => el.remove(), 4200);
}

/* ------------------------------------------------------------------ */
/* Start-up                                                             */
/* ------------------------------------------------------------------ */
export async function initEdit() {
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  const { data } = await client.auth.getSession();
  if (!data.session) return false;
  const { data: row, error } = await client.from('admins').select('user_id').eq('user_id', data.session.user.id).maybeSingle();
  if (error || !row) return false; // signed in, but not an admin: stay a normal visitor

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../css/edit.css', import.meta.url).href;
  document.head.append(link);

  document.addEventListener('baraa:painted', decorate);
  document.addEventListener('click', onCaptureClick, true);
  document.addEventListener('click', onAction);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal) closeModal();
  });

  let on = false;
  try {
    on = sessionStorage.getItem(FLAG) === '1';
  } catch {
    /* ignore */
  }
  setEditing(on, false);
  decorate();
  return true;
}

function setEditing(on, reload = true) {
  editing = on;
  try {
    on ? sessionStorage.setItem(FLAG, '1') : sessionStorage.removeItem(FLAG);
  } catch {
    /* ignore */
  }
  setAdminClient(on ? client : null); // edit mode also loads drafts
  document.body.classList.toggle('editing', on);
  renderBar();
  if (reload) refresh();
}

/* ------------------------------------------------------------------ */
/* Floating bar + markers on the page                                   */
/* ------------------------------------------------------------------ */
const pencil =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

function renderBar() {
  let bar = $('#edit-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'edit-bar';
    bar.className = 'edit-ui';
    document.body.append(bar);
  }
  bar.dir = getDirection();
  if (!editing) {
    bar.innerHTML = `<button class="eb-main" data-ea="start">${pencil}<span>${esc(u('edit'))}</span></button>`;
    return;
  }
  const pages = [
    ['index.html', t('navHome')],
    ['about.html', t('navAbout')],
    ['portfolio.html', t('navPortfolio')],
    ['contact.html', t('navContact')],
  ];
  bar.innerHTML = `
    <div class="eb-panel">
      <div class="eb-row">
        <button class="eb-main eb-on" data-ea="stop"><span>✓ ${esc(u('done'))}</span></button>
        <button class="eb-btn" data-ea="add">+ ${esc(u('add'))}</button>
        <button class="eb-btn" data-ea="profile">${esc(u('profile'))}</button>
        <button class="eb-btn" data-ea="settings">${esc(u('settings'))}</button>
        <button class="eb-btn eb-quiet" data-ea="signout">${esc(u('signOut'))}</button>
      </div>
      <div class="eb-pages"><span>${esc(u('pages'))}:</span>${pages.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}</div>
      <p class="eb-hint">${esc(u('hint'))}</p>
    </div>`;
}

function decorate() {
  renderBar();
  document.body.classList.toggle('editing', editing);
  document.querySelectorAll('.edit-item-ui, .edit-add-ui').forEach((el) => !editing && el.remove());
  if (!editing) return;

  document.querySelectorAll('[data-item]').forEach((card) => {
    if (card.querySelector(':scope > .edit-item-ui')) return;
    const isDraft = Boolean(card.querySelector(':scope > .draft-badge'));
    const ui = document.createElement('div');
    ui.className = 'edit-ui edit-item-ui';
    ui.dataset.ref = card.dataset.item;
    ui.innerHTML = `
      <button data-ea="item-edit">${esc(u('editItem'))}</button>
      <button data-ea="item-toggle" data-draft="${isDraft}">${esc(isDraft ? u('show') : u('hide'))}</button>
      <button data-ea="item-delete" class="eb-danger">${esc(u('delete'))}</button>`;
    card.append(ui);
  });

  document.querySelectorAll('[data-add]').forEach((host) => {
    if (host.querySelector(':scope > .edit-add-ui')) return;
    const ui = document.createElement('div');
    ui.className = 'edit-ui edit-add-ui';
    ui.innerHTML = host.dataset.add
      .split(',')
      .map((table) => `<button data-ea="add-item" data-table="${table}">+ ${esc(u(ADD_LABELS[table]))}</button>`)
      .join('');
    host.append(ui);
  });
}

/* ------------------------------------------------------------------ */
/* Clicks                                                               */
/* ------------------------------------------------------------------ */
function onCaptureClick(event) {
  if (!editing || modal) return;
  const target = event.target;
  if (!(target instanceof Element) || target.closest('.edit-ui')) return;
  const el = target.closest('[data-et],[data-ef],[data-eform]');
  if (!el) return;
  event.preventDefault();
  event.stopPropagation();
  if (el.dataset.et) editSiteText(el.dataset.et);
  else if (el.dataset.ef) {
    const [table, id, field] = el.dataset.ef.split('|');
    editField(table, id, field);
  } else openForm(FORM_ALIAS[el.dataset.eform] ?? el.dataset.eform);
}

async function onAction(event) {
  const button = event.target instanceof Element ? event.target.closest('[data-ea]') : null;
  if (!button || modal?.root.contains(button)) return;
  const action = button.dataset.ea;
  const ref = button.closest('.edit-item-ui')?.dataset.ref?.split('|');
  switch (action) {
    case 'start':
      return setEditing(true);
    case 'stop':
      return setEditing(false);
    case 'add':
      return openAddChooser();
    case 'add-item':
      return openForm(button.dataset.table);
    case 'profile':
      return openForm('profiles');
    case 'settings':
      return openForm('website_settings');
    case 'signout':
      await client.auth.signOut();
      try {
        sessionStorage.removeItem(FLAG);
      } catch {
        /* ignore */
      }
      return location.reload();
    case 'item-edit':
      return openForm(ref[0], ref[1]);
    case 'item-toggle':
      return toggleStatus(ref[0], ref[1], button.dataset.draft === 'true');
    case 'item-delete':
      return deleteItem(ref[0], ref[1], Boolean(button.closest('.case-hero')));
  }
}

/* ------------------------------------------------------------------ */
/* Modal shell                                                          */
/* ------------------------------------------------------------------ */
function showModal(html, { wide = false } = {}) {
  closeModal();
  const root = document.createElement('div');
  root.className = 'edit-ui em-backdrop';
  root.innerHTML = `<section class="em-dialog${wide ? ' em-wide' : ''}" role="dialog" aria-modal="true" dir="${getDirection()}">${html}</section>`;
  document.body.append(root);
  document.body.classList.add('em-open');
  modal = { root, onClose: null };
  root.querySelector('input, textarea, select')?.focus();
  return root;
}
function closeModal() {
  if (!modal) return;
  const { root, onClose } = modal;
  modal = null;
  root.remove();
  document.body.classList.remove('em-open');
  onClose?.();
}
const showError = (root, message) => {
  const el = $('.em-error', root);
  el.textContent = message;
  el.hidden = !message;
};
const setBusy = (root, busy) => root.querySelectorAll('.em-foot button').forEach((b) => (b.disabled = busy));

const pairHtml = ({ name, label, value, multiline = false, required = false, attr = 'data-f' }) => `
  <fieldset class="em-pair">
    <legend>${esc(label)}${required ? ' <span class="em-req">*</span>' : ''}</legend>
    <div class="em-cols">
      ${['ar', 'en']
        .map(
          (lang) => `<label dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><span>${lang === 'ar' ? 'العربية' : 'English'}</span>
          ${
            multiline
              ? `<textarea rows="3" ${attr}="${esc(name)}" data-l="${lang}">${esc(value?.[lang] ?? '')}</textarea>`
              : `<input ${attr}="${esc(name)}" data-l="${lang}" value="${esc(value?.[lang] ?? '')}" />`
          }</label>`,
        )
        .join('')}
    </div>
  </fieldset>`;

const head = (title) => `<div class="em-head"><h2>${esc(title)}</h2><button class="em-x" data-ea="m-close" aria-label="${esc(u('cancel'))}">×</button></div>`;

/* ------------------------------------------------------------------ */
/* Quick edit: a UI text (menu names, headings, buttons...)             */
/* ------------------------------------------------------------------ */
function editSiteText(key) {
  const value = { ar: textValue(key, 'ar'), en: textValue(key, 'en') };
  const long = value.ar.length > 50 || value.en.length > 50;
  const root = showModal(`
    ${head(u('editText'))}
    <div class="em-body">${pairHtml({ name: key, label: key, value, multiline: long })}<p class="em-error" role="alert" hidden></p></div>
    <div class="em-foot">
      <button class="em-btn em-quiet" data-ea="m-reset">${esc(u('reset'))}</button>
      <span class="em-spacer"></span>
      <button class="em-btn" data-ea="m-close">${esc(u('cancel'))}</button>
      <button class="em-btn em-primary" data-ea="m-save">${esc(u('save'))}</button>
    </div>`);
  const read = (lang) => $(`[data-l="${lang}"]`, root).value.trim();

  const finish = async (promise) => {
    setBusy(root, true);
    const { error } = await promise;
    if (error) {
      console.error(error);
      setBusy(root, false);
      return showError(root, u('saveError'));
    }
    if (modal) modal.onClose = null;
    closeModal();
    toast(u('saved'));
    refresh();
  };

  root.addEventListener('click', (event) => {
    const action = event.target.closest('[data-ea]')?.dataset.ea;
    if (action === 'm-close') closeModal();
    if (action === 'm-reset') finish(client.from('site_texts').delete().eq('key', key));
    if (action === 'm-save') {
      const ar = read('ar');
      const en = read('en');
      if (!ar || !en) return showError(root, u('bothLangs'));
      if (ar === defaultText(key, 'ar') && en === defaultText(key, 'en')) finish(client.from('site_texts').delete().eq('key', key));
      else finish(client.from('site_texts').upsert({ key, value: { ar, en } }, { onConflict: 'key' }));
    }
  });
}

/* ------------------------------------------------------------------ */
/* Quick edit: one field of a database row                              */
/* ------------------------------------------------------------------ */
async function editField(table, id, field) {
  const def = RES[table]?.fields.find(([name]) => name === field);
  if (!def) return;
  const [, opts] = def;
  const { data, error } = await client.from(table).select(field).eq('id', id).maybeSingle();
  if (error || !data) return toast(u('saveError'), 'error');
  const root = showModal(`
    ${head(u(field))}
    <div class="em-body">${pairHtml({ name: field, label: u(field), value: data[field] ?? blank(), multiline: Boolean(opts.multiline), required: Boolean(opts.required) })}
      <p class="em-error" role="alert" hidden></p></div>
    <div class="em-foot"><span class="em-spacer"></span>
      <button class="em-btn" data-ea="m-close">${esc(u('cancel'))}</button>
      <button class="em-btn em-primary" data-ea="m-save">${esc(u('save'))}</button></div>`);

  root.addEventListener('click', async (event) => {
    const action = event.target.closest('[data-ea]')?.dataset.ea;
    if (action === 'm-close') return closeModal();
    if (action !== 'm-save') return;
    const value = { ar: $('[data-l="ar"]', root).value.trim(), en: $('[data-l="en"]', root).value.trim() };
    let payload = value;
    if (empty(value) && !opts.required) payload = null;
    else if (!filled(value)) return showError(root, u('validation'));
    setBusy(root, true);
    const { error: saveError } = await client.from(table).update({ [field]: payload }).eq('id', id);
    if (saveError) {
      console.error(saveError);
      setBusy(root, false);
      return showError(root, u('saveError'));
    }
    modal.onClose = null;
    closeModal();
    toast(u('saved'));
    refresh();
  });
}

/* ------------------------------------------------------------------ */
/* Add chooser                                                          */
/* ------------------------------------------------------------------ */
function openAddChooser() {
  const root = showModal(`
    ${head(u('addWhat'))}
    <div class="em-body em-choices">
      ${Object.keys(ADD_LABELS).map((table) => `<button class="em-choice" data-ea="m-add" data-table="${table}">${esc(u(ADD_LABELS[table]))}</button>`).join('')}
    </div>`);
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-ea]');
    if (!button) return;
    if (button.dataset.ea === 'm-close') closeModal();
    if (button.dataset.ea === 'm-add') openForm(button.dataset.table);
  });
}

/* ------------------------------------------------------------------ */
/* Status + delete (from the buttons on each card)                      */
/* ------------------------------------------------------------------ */
async function toggleStatus(table, id, isDraft) {
  const { error } = await client.from(table).update({ status: isDraft ? 'published' : 'draft' }).eq('id', id);
  if (error) {
    console.error(error);
    return toast(isDraft && table === 'clinical_cases' ? u('consentRequired') : u('saveError'), 'error');
  }
  toast(isDraft ? u('published') : u('hidden'));
  refresh();
}

async function deleteItem(table, id, onDetailPage) {
  if (!window.confirm(u('confirmDelete'))) return;
  const res = RES[table];
  const { data: images } = await client.from('content_images').select('storage_path').eq(res.ownerCol, id);
  const { error } = await client.from(table).delete().eq('id', id);
  if (error) {
    console.error(error);
    return toast(u('saveError'), 'error');
  }
  await cleanupPaths((images ?? []).map((image) => image.storage_path).filter(Boolean));
  toast(u('deleted'));
  if (onDetailPage) location.href = 'portfolio.html';
  else refresh();
}

/* ------------------------------------------------------------------ */
/* Image upload (Supabase Storage)                                      */
/* ------------------------------------------------------------------ */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 2000;
class UploadError extends Error {}

async function detectImageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (from, to) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Shrinks big photos (max 2000px) and converts to WebP so pages load fast. */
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

async function uploadMedia(file) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(u('uploadTooLarge'));
  const type = await detectImageType(file);
  if (!type) throw new UploadError(u('invalidImage'));
  const { blob, type: contentType, ext } = await prepareImage(file, type);

  const path = `uploads/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await client.storage.from(STORAGE_BUCKET).upload(path, blob, { contentType, cacheControl: '31536000', upsert: false });
  if (uploadError) throw uploadError;
  const { data: pub } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);

  const base = file.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'Image';
  const { data: row, error } = await client
    .from('media')
    .insert({
      title: getLocale() === 'ar' ? { ar: base, en: 'New image' } : { ar: 'صورة جديدة', en: base },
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
    await client.storage.from(STORAGE_BUCKET).remove([path]); // don't leave orphan files
    throw error;
  }
  return row;
}

/** Remove files nobody uses any more (media row + storage file). Never blocks the user. */
async function cleanupPaths(paths) {
  for (const path of [...new Set(paths)]) {
    try {
      const { data: media } = await client.from('media').select('id').eq('storage_path', path).maybeSingle();
      if (media) await client.rpc('delete_media', { p_id: media.id });
      await client.storage.from(STORAGE_BUCKET).remove([path]);
    } catch (error) {
      console.warn('Could not clean up', path, error);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Full form: profile, settings, case, practical work, project          */
/* ------------------------------------------------------------------ */
const emptyForm = (table) => {
  const res = RES[table];
  const form = { status: res.singleton ? 'published' : 'draft' };
  for (const [field] of res.fields) form[field] = blank();
  if (table === 'clinical_cases') Object.assign(form, { category: '', consent: false });
  if (res.images) form.images = [];
  if (res.contact) form.contact = { email: '', whatsappUrl: '', instagramUrl: '', facebookUrl: '' };
  return form;
};

async function loadRow(table, id) {
  const res = RES[table];
  let query = client.from(table).select(res.images ? '*, content_images(*)' : '*');
  if (id) query = query.eq('id', id);
  else if (table === 'website_settings') query = query.eq('slug', 'main');
  else query = query.order('created_at', { ascending: false }).limit(1);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

async function openForm(table, id = null) {
  const res = RES[table];
  if (!res) return;
  let row = null;
  try {
    row = id || res.singleton ? await loadRow(table, id) : null;
  } catch (error) {
    console.error(error);
    return toast(u('saveError'), 'error');
  }

  const form = emptyForm(table);
  if (row) {
    Object.assign(form, row);
    for (const [field] of res.fields) form[field] = { ...blank(), ...(row[field] ?? {}) };
    if (res.contact) form.contact = { ...form.contact, ...(row.contact ?? {}) };
    if (res.images) {
      form.images = [...(row.content_images ?? [])]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((img) => ({
          url: img.url,
          storage_path: img.storage_path ?? '',
          media_id: img.media_id ?? '',
          alt_text: { ...blank(), ...(img.alt_text ?? {}) },
          caption: { ...blank(), ...(img.caption ?? {}) },
          kind: img.kind,
        }));
      delete form.content_images;
    }
  }
  const originalPaths = [...(form.images ?? []).map((i) => i.storage_path), res.photo ? form[res.photo.path] : null].filter(Boolean);
  const uploaded = new Set();
  const state = { uploading: false, uploadingPhoto: false, uploadKind: 'gallery', saving: false };

  const title = res.singleton ? u(res.titleKey) : u(row ? res.editKey : res.newKey);
  const isItem = !res.singleton;
  const kindOptions = (selected) => ['gallery', 'before', 'after'].map((k) => `<option value="${k}"${selected === k ? ' selected' : ''}>${esc(u(k))}</option>`).join('');

  const imagesHtml = () => `
    <div class="em-section-head"><h3>${esc(u('images'))}</h3>
      <div class="em-upload">
        ${table === 'clinical_cases' ? `<select id="em-kind" aria-label="${esc(u('imageKind'))}">${kindOptions(state.uploadKind)}</select>` : ''}
        <label class="em-btn${state.uploading ? ' em-disabled' : ''}"><span>${esc(state.uploading ? u('uploading') : u('uploadImages'))}</span>
          <input type="file" id="em-upload" accept="image/jpeg,image/png,image/webp" multiple ${state.uploading ? 'disabled' : ''} hidden /></label>
      </div></div>
    ${
      form.images.length
        ? `<div class="em-images">${form.images
            .map(
              (image, i) => `<article class="em-image">
              <img src="${esc(image.url)}" alt="" />
              <div class="em-image-fields">
                <div class="em-image-bar">
                  <select data-i="${i}" data-if="kind">${kindOptions(image.kind)}</select>
                  <button type="button" class="em-mini" data-ea="m-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${esc(u('up'))}">↑</button>
                  <button type="button" class="em-mini" data-ea="m-down" data-i="${i}" ${i === form.images.length - 1 ? 'disabled' : ''} aria-label="${esc(u('down'))}">↓</button>
                  <button type="button" class="em-mini em-danger" data-ea="m-img-remove" data-i="${i}">${esc(u('remove'))}</button>
                </div>
                <details><summary>${esc(u('altText'))} / ${esc(u('caption'))}</summary>
                  ${pairHtml({ name: 'alt_text', label: u('altText'), value: image.alt_text, required: true, attr: `data-i="${i}" data-if` })}
                  ${pairHtml({ name: 'caption', label: u('caption'), value: image.caption, attr: `data-i="${i}" data-if` })}
                </details>
              </div></article>`,
            )
            .join('')}</div>`
        : `<p class="em-muted">${esc(u('noImages'))}</p>`
    }`;

  const photoHtml = () => {
    if (!res.photo) return '';
    const url = form[res.photo.url];
    return `<div class="em-section-head"><h3>${esc(u(res.photo.labelKey))}</h3></div>
      ${url ? `<img class="em-photo" src="${esc(url)}" alt="" />` : ''}
      <div class="em-upload">
        <label class="em-btn${state.uploadingPhoto ? ' em-disabled' : ''}"><span>${esc(state.uploadingPhoto ? u('uploading') : u('choosePhoto'))}</span>
          <input type="file" id="em-photo-input" accept="image/jpeg,image/png,image/webp" ${state.uploadingPhoto ? 'disabled' : ''} hidden /></label>
        ${url ? `<button type="button" class="em-btn em-quiet" data-ea="m-photo-remove">${esc(u('removePhoto'))}</button>` : ''}
      </div>`;
  };

  const contactHtml = () =>
    res.contact
      ? `<div class="em-section-head"><h3>${esc(u('contactTitle'))}</h3></div>
        ${[
          ['email', 'email', 'email', 'name@example.com'],
          ['whatsappUrl', 'whatsapp', 'url', 'https://wa.me/...'],
          ['instagramUrl', 'instagram', 'url', 'https://instagram.com/...'],
          ['facebookUrl', 'facebook', 'url', 'https://facebook.com/...'],
        ]
          .map(
            ([field, label, type, placeholder]) => `<label class="em-single"><span>${esc(u(label))}</span>
              <input type="${type}" dir="ltr" data-c="${field}" value="${esc(form.contact[field] ?? '')}" placeholder="${placeholder}" /></label>`,
          )
          .join('')}`
      : '';

  const caseHtml =
    table === 'clinical_cases'
      ? `<label class="em-single"><span>${esc(u('category'))} <span class="em-req">*</span></span>
          <select data-p="category"><option value="">${esc(u('chooseCategory'))}</option>
          ${CATEGORIES.map((c) => `<option value="${c}"${form.category === c ? ' selected' : ''}>${esc(u(c))}</option>`).join('')}</select></label>
        <label class="em-check"><input type="checkbox" data-p="consent" ${form.consent ? 'checked' : ''} /><span>${esc(u('consent'))}</span></label>`
      : '';

  const root = showModal(
    `${head(title)}
    <div class="em-body">
      ${res.fields.map(([field, opts]) => pairHtml({ name: field, label: u(field), value: form[field], multiline: Boolean(opts.multiline), required: Boolean(opts.required) })).join('')}
      ${caseHtml}
      <div id="em-photo">${photoHtml()}</div>
      ${contactHtml()}
      ${res.images ? `<div id="em-images">${imagesHtml()}</div>` : ''}
      ${isItem ? `<p class="em-muted">${esc(u('draftNote'))}</p>` : ''}
      <p class="em-error" role="alert" hidden></p>
    </div>
    <div class="em-foot">
      ${row && isItem ? `<button class="em-btn em-danger" data-ea="m-delete">${esc(u('delete'))}</button>` : ''}
      <span class="em-spacer"></span>
      <button class="em-btn" data-ea="m-close">${esc(u('cancel'))}</button>
      ${isItem ? `<button class="em-btn" data-ea="m-save" data-status="draft">${esc(u('saveDraft'))}</button>
                  <button class="em-btn em-primary" data-ea="m-save" data-status="published">${esc(u('publish'))}</button>`
               : `<button class="em-btn em-primary" data-ea="m-save" data-status="published">${esc(u('save'))}</button>`}
    </div>`,
    { wide: true },
  );
  // Files uploaded in this session but never saved are removed again when the form is cancelled.
  modal.onClose = () => cleanupPaths([...uploaded]);

  const repaintImages = () => {
    const host = $('#em-images', root);
    if (host) host.innerHTML = imagesHtml();
  };
  const repaintPhoto = () => ($('#em-photo', root).innerHTML = photoHtml());

  /* ---- typing ---- */
  root.addEventListener('input', (event) => {
    const el = event.target;
    if (el.dataset.f !== undefined) form[el.dataset.f][el.dataset.l] = el.value;
    else if (el.dataset.c !== undefined) form.contact[el.dataset.c] = el.value;
    else if (el.dataset.i !== undefined && el.dataset.l) form.images[Number(el.dataset.i)][el.dataset.if][el.dataset.l] = el.value;
  });

  root.addEventListener('change', async (event) => {
    const el = event.target;
    if (el.id === 'em-kind') state.uploadKind = el.value;
    else if (el.dataset.p === 'consent') form.consent = el.checked;
    else if (el.dataset.p) form[el.dataset.p] = el.value;
    else if (el.dataset.i !== undefined && el.dataset.if === 'kind') form.images[Number(el.dataset.i)].kind = el.value;
    else if (el.id === 'em-upload') {
      const files = Array.from(el.files ?? []);
      el.value = '';
      if (!files.length) return;
      if (form.images.length + files.length > 20) return showError(root, u('validation'));
      state.uploading = true;
      repaintImages();
      try {
        for (const file of files) {
          const media = await uploadMedia(file);
          uploaded.add(media.storage_path);
          form.images.push({
            url: media.url,
            storage_path: media.storage_path,
            media_id: media.id,
            alt_text: filled(form.title) ? { ar: form.title.ar.trim(), en: form.title.en.trim() } : media.alt_text,
            caption: blank(),
            kind: table === 'clinical_cases' ? state.uploadKind : 'gallery',
          });
        }
        showError(root, '');
      } catch (error) {
        console.error(error);
        showError(root, error instanceof UploadError ? error.message : u('uploadError'));
      } finally {
        state.uploading = false;
        repaintImages();
      }
    } else if (el.id === 'em-photo-input') {
      const file = el.files?.[0];
      el.value = '';
      if (!file) return;
      state.uploadingPhoto = true;
      repaintPhoto();
      try {
        const media = await uploadMedia(file);
        uploaded.add(media.storage_path);
        form[res.photo.url] = media.url;
        form[res.photo.path] = media.storage_path;
        showError(root, '');
      } catch (error) {
        console.error(error);
        showError(root, error instanceof UploadError ? error.message : u('uploadError'));
      } finally {
        state.uploadingPhoto = false;
        repaintPhoto();
      }
    }
  });

  /* ---- buttons ---- */
  root.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-ea]');
    if (!button) return;
    const index = Number(button.dataset.i);
    switch (button.dataset.ea) {
      case 'm-close':
        return closeModal();
      case 'm-up':
      case 'm-down': {
        const to = button.dataset.ea === 'm-up' ? index - 1 : index + 1;
        [form.images[index], form.images[to]] = [form.images[to], form.images[index]];
        return repaintImages();
      }
      case 'm-img-remove':
        form.images.splice(index, 1);
        return repaintImages();
      case 'm-photo-remove':
        form[res.photo.url] = null;
        form[res.photo.path] = null;
        return repaintPhoto();
      case 'm-delete': {
        if (!window.confirm(u('confirmDelete'))) return;
        const onDetail = Boolean(document.querySelector(`.case-hero[data-item="${table}|${row.id}"]`));
        modal.onClose = () => cleanupPaths([...uploaded]);
        closeModal();
        return deleteItem(table, row.id, onDetail);
      }
      case 'm-save':
        return save(button.dataset.status);
    }
  });

  /* ---- validation + saving (mirrors the rules in schema.sql) ---- */
  function buildPayload(status) {
    const payload = { status };
    for (const [field, opts] of res.fields) {
      const value = form[field];
      payload[field] = !opts.required && empty(value) ? null : { ar: value.ar.trim(), en: value.en.trim() };
    }
    if (res.photo) {
      payload[res.photo.url] = form[res.photo.url] || null;
      payload[res.photo.path] = form[res.photo.path] || null;
    }
    if (table === 'clinical_cases') Object.assign(payload, { category: form.category, consent: Boolean(form.consent) });
    if (res.contact) {
      const contact = Object.fromEntries(Object.entries(form.contact).map(([k, v]) => [k, String(v ?? '').trim()]).filter(([, v]) => v));
      payload.contact = Object.keys(contact).length ? contact : null;
    }
    return payload;
  }

  function validate(status, payload) {
    for (const [field, opts] of res.fields) {
      if (opts.required && !filled(payload[field])) return u('validation');
      if (payload[field] && !filled(payload[field])) return u('validation');
    }
    if (table === 'clinical_cases') {
      if (!CATEGORIES.includes(payload.category)) return u('validation');
      if (status === 'published' && !payload.consent) return u('consentRequired');
    }
    if (payload.contact) {
      const c = payload.contact;
      if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return u('validation');
      for (const key of ['whatsappUrl', 'instagramUrl', 'facebookUrl']) if (c[key] && !isHttps(c[key])) return u('validation');
    }
    if (res.images) {
      if (form.images.length > 20) return u('validation');
      for (const image of form.images) {
        if (!isHttps(image.url) || !filled(image.alt_text)) return u('validation');
        if (!empty(image.caption) && !filled(image.caption)) return u('validation');
      }
    }
    return '';
  }

  async function save(status) {
    const payload = buildPayload(status);
    const problem = validate(status, payload);
    showError(root, problem);
    if (problem) return;

    setBusy(root, true);
    try {
      const query = row ? client.from(table).update(payload).eq('id', row.id) : client.from(table).insert(payload);
      const { data: saved, error } = await query.select().single();
      if (error) throw error;
      if (res.images) {
        const images = form.images.map((image, i) => ({
          url: image.url,
          storage_path: image.storage_path || null,
          media_id: image.media_id || null,
          alt_text: { ar: image.alt_text.ar.trim(), en: image.alt_text.en.trim() },
          kind: image.kind,
          caption: empty(image.caption) ? null : { ar: image.caption.ar.trim(), en: image.caption.en.trim() },
          position: (i + 1) * 10,
        }));
        const { error: imageError } = await client.rpc('replace_content_images', { p_owner: res.owner, p_owner_id: saved.id, p_images: images });
        if (imageError) throw imageError;
      }
      const finalPaths = new Set([...(form.images ?? []).map((i) => i.storage_path), res.photo ? form[res.photo.path] : null].filter(Boolean));
      const orphans = [...new Set([...originalPaths, ...uploaded])].filter((path) => !finalPaths.has(path));
      modal.onClose = null;
      closeModal();
      toast(u('saved'));
      refresh();
      cleanupPaths(orphans);
    } catch (error) {
      console.error(error);
      setBusy(root, false);
      showError(root, error?.code === '23505' ? u('duplicate') : status === 'published' && table === 'clinical_cases' ? u('saveError') : u('saveError'));
    }
  }
}
