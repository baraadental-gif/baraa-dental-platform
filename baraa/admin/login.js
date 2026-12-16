// Admin sign-in. Signs in with Supabase Auth (email + password), confirms the user is listed in
// the `admins` table, stores the session in this browser, then sends the admin to the real site
// with edit mode switched on. All editing happens on the site itself (assets/js/edit.js).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../assets/js/config.js';

const configured = /^https:\/\/.+/.test(SUPABASE_URL) && !SUPABASE_URL.includes('YOUR-PROJECT-REF') && !SUPABASE_ANON_KEY.includes('YOUR-ANON');
const form = document.getElementById('form');
const errorBox = document.getElementById('error');
const fail = (message) => {
  errorBox.textContent = message;
  errorBox.hidden = false;
};

if (!configured) {
  fail('Supabase غير مُعدّ: افتح assets/js/config.js وضع الرابط والمفتاح.');
  form.querySelector('button').disabled = true;
} else {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: false } });
  const isAdmin = async (session) => {
    const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    return !error && Boolean(data);
  };
  const enter = () => {
    try {
      sessionStorage.setItem('baraa-edit-mode', '1');
    } catch {
      /* ignore */
    }
    location.href = '../index.html';
  };

  // Already signed in as admin? Go straight to the site.
  supabase.auth.getSession().then(async ({ data }) => {
    if (data.session && (await isAdmin(data.session))) enter();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    const button = form.querySelector('button');
    button.disabled = true;
    const { data, error } = await supabase.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value });
    if (error || !data.session) {
      button.disabled = false;
      return fail('البريد أو كلمة المرور غير صحيحة.');
    }
    if (!(await isAdmin(data.session))) {
      await supabase.auth.signOut();
      button.disabled = false;
      return fail('هذا الحساب غير مضاف كأدمن.');
    }
    enter();
  });
}
