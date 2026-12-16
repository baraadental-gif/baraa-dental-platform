// All reads from the database (published content only).
import { supabase as publicClient } from './supabase.js';

// The public client only sees published rows. When the signed-in admin switches on
// edit mode, edit.js swaps in the authenticated client so drafts are visible too.
let client = publicClient;
let adminMode = false;
export function setAdminClient(adminClient) {
  client = adminClient ?? publicClient;
  adminMode = Boolean(adminClient);
  cache.clear();
}
export const isAdminMode = () => adminMode;
const live = (query) => (adminMode ? query : query.eq('status', 'published'));

const cache = new Map();
const once = (key, fn) => {
  if (!cache.has(key)) cache.set(key, fn().catch((error) => { cache.delete(key); throw error; }));
  return cache.get(key);
};
export const clearCache = () => cache.clear();

const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const byPosition = (list) => [...(list ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
const withSortedImages = (row) => ({ ...row, content_images: byPosition(row.content_images) });

const listPublished = (table, extra = (q) => q) =>
  once(table, async () => {
    // Always filter on status explicitly (RLS is the safety net, not the only guard).
    const query = extra(live(client.from(table).select('*, content_images(*)')).order('created_at', { ascending: false }));
    return unwrap(await query).map(withSortedImages);
  });

export const fetchProfiles = () =>
  once('profiles', async () =>
    unwrap(await live(client.from('profiles').select('*')).order('created_at', { ascending: false })),
  );

export const fetchCases = () => listPublished('clinical_cases', (q) => (adminMode ? q : q.eq('consent', true)));
export const fetchPracticalWorks = () => listPublished('practical_works');
export const fetchProjects = () => listPublished('academic_projects');

export const fetchSettings = () =>
  once('settings', async () =>
    unwrap(await live(client.from('website_settings').select('*').eq('slug', 'main')).maybeSingle()),
  );

export async function fetchCaseBySlug(slug) {
  const row = unwrap(
    await (() => {
      const query = live(client.from('clinical_cases').select('*, content_images(*)').eq('slug', slug));
      return (adminMode ? query : query.eq('consent', true)).maybeSingle();
    })(),
  );
  return row ? withSortedImages(row) : null;
}

/** Wrap a promise so one failing section doesn't break the whole page. */
export const safe = (promise) =>
  promise.then(
    (data) => ({ ok: true, data }),
    (error) => {
      console.error(error);
      return { ok: false, data: null, error };
    },
  );

export const fetchTexts = () =>
  once('texts', async () => unwrap(await client.from('site_texts').select('key, value')));

/** One published practical work or academic project by slug. */
export async function fetchItemBySlug(table, slug) {
  if (!['practical_works', 'academic_projects'].includes(table)) return null;
  const row = unwrap(
    await live(client.from(table).select('*, content_images(*)').eq('slug', slug)).maybeSingle(),
  );
  return row ? withSortedImages(row) : null;
}
