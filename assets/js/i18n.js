import { translations } from './translations.js';

const STORAGE_KEY = 'baraa-locale';
let locale = 'ar'; // Arabic is the default language

try {
  if (window.localStorage.getItem(STORAGE_KEY) === 'en') locale = 'en';
} catch {
  /* storage can be blocked — fall back to Arabic */
}

export const getLocale = () => locale;
export const getDirection = () => (locale === 'ar' ? 'rtl' : 'ltr');

export function setLocale(next) {
  locale = next === 'en' ? 'en' : 'ar';
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
}

// Texts edited on the site by the admin (table site_texts) win over the defaults in translations.js.
let overrides = {};
export function setTextOverrides(rows) {
  overrides = Object.fromEntries((rows ?? []).filter((r) => r?.key && r.value).map((r) => [r.key, r.value]));
}

/** UI text by key. */
export const t = (key) => overrides[key]?.[locale]?.trim?.() || translations[locale][key] || key;

/** Current wording of a UI text in a given language (override first, then the default). */
export const textValue = (key, lang) => overrides[key]?.[lang]?.trim?.() || translations[lang][key] || '';
export const defaultText = (key, lang) => translations[lang][key] ?? '';
export const textKeys = () => Object.keys(translations.ar);

/** Pick the current language from a {ar, en} value coming from the database. */
export const localized = (value) => (value && typeof value[locale] === 'string' ? value[locale].trim() : '');

/** Escape text before putting it inside HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Only allow http(s) / mailto links coming from the database. */
export function safeHref(url) {
  try {
    const parsed = new URL(url, window.location.href);
    return ['https:', 'http:', 'mailto:'].includes(parsed.protocol) ? parsed.href : '#';
  } catch {
    return '#';
  }
}
