-- =====================================================================
--  Baraa Portfolio — PostgreSQL schema for Supabase
--  شغّله مرة وحدة من: Supabase Dashboard → SQL Editor → New query → Run
--  (آمن لإعادة التشغيل: ما بيمسح بيانات موجودة)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0) Helpers
-- ---------------------------------------------------------------------

-- Keeps updated_at fresh on every UPDATE.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Bilingual text is stored as jsonb: {"ar": "...", "en": "..."}.
-- Both languages are mandatory when the value is present.
create or replace function public.is_localized(j jsonb)
returns boolean language sql immutable as $$
  select jsonb_typeof(j) = 'object'
     and length(btrim(coalesce(j->>'ar', ''))) > 0
     and length(btrim(coalesce(j->>'en', ''))) > 0
$$;

-- Generates a URL slug from the English title/name when none is supplied.
create or replace function public.ensure_slug()
returns trigger language plpgsql as $$
declare
  j    jsonb := to_jsonb(new);
  base text;
begin
  if new.slug is null or btrim(new.slug) = '' then
    base := lower(regexp_replace(
              coalesce(j->'title'->>'en', j->'name'->>'en', 'item'),
              '[^a-zA-Z0-9]+', '-', 'g'));
    base := btrim(base, '-');
    if base = '' then base := 'item'; end if;
    new.slug := left(base, 100) || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1) Admins  (who is allowed to edit content)
--    Accounts live in Supabase Auth; this table just says which of them
--    are admins. Nobody can add rows from the website — only from the
--    SQL Editor (see the last section of this file).
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- ---------------------------------------------------------------------
-- 2) Content tables
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id                 uuid primary key default gen_random_uuid(),
  slug               varchar(120) not null,
  status             varchar(20)  not null default 'draft',
  name               jsonb not null,
  headline           jsonb not null,
  bio                jsonb not null,
  education          jsonb not null,
  dental_journey     jsonb,
  academic_interests jsonb,
  goals              jsonb,
  philosophy         jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_slug_format  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint profiles_status_check check (status in ('draft', 'published')),
  constraint profiles_text_check   check (
    is_localized(name) and is_localized(headline) and is_localized(bio) and is_localized(education)
    and (dental_journey     is null or is_localized(dental_journey))
    and (academic_interests is null or is_localized(academic_interests))
    and (goals              is null or is_localized(goals))
    and (philosophy         is null or is_localized(philosophy))
  )
);
create unique index if not exists profiles_slug_unique on public.profiles (slug);
create index if not exists profiles_status_created_idx on public.profiles (status, created_at);

create table if not exists public.clinical_cases (
  id           uuid primary key default gen_random_uuid(),
  slug         varchar(120) not null,
  status       varchar(20)  not null default 'draft',
  title        jsonb not null,
  summary      jsonb not null,
  student_role jsonb not null,
  category     varchar(30)  not null,
  consent      boolean      not null default false,   -- documented publication consent
  created_at   timestamptz  not null default now(),
  updated_at   timestamptz  not null default now(),
  constraint clinical_cases_slug_format  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint clinical_cases_status_check check (status in ('draft', 'published')),
  constraint clinical_cases_category_check check (
    category in ('restorative', 'endodontics', 'periodontics', 'prosthodontics', 'oral-surgery', 'other')),
  constraint clinical_cases_text_check check (
    is_localized(title) and is_localized(summary) and is_localized(student_role))
);
create unique index if not exists clinical_cases_slug_unique on public.clinical_cases (slug);
create index if not exists clinical_cases_public_idx on public.clinical_cases (status, consent, created_at);

create table if not exists public.practical_works (
  id           uuid primary key default gen_random_uuid(),
  slug         varchar(120) not null,
  status       varchar(20)  not null default 'draft',
  title        jsonb not null,
  description  jsonb not null,
  student_role jsonb not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint practical_works_slug_format  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint practical_works_status_check check (status in ('draft', 'published')),
  constraint practical_works_text_check   check (
    is_localized(title) and is_localized(description) and is_localized(student_role))
);
create unique index if not exists practical_works_slug_unique on public.practical_works (slug);
create index if not exists practical_works_status_created_idx on public.practical_works (status, created_at);

create table if not exists public.academic_projects (
  id          uuid primary key default gen_random_uuid(),
  slug        varchar(120) not null,
  status      varchar(20)  not null default 'draft',
  title       jsonb not null,
  summary     jsonb not null,
  description jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint academic_projects_slug_format  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint academic_projects_status_check check (status in ('draft', 'published')),
  constraint academic_projects_text_check   check (
    is_localized(title) and is_localized(summary) and is_localized(description))
);
create unique index if not exists academic_projects_slug_unique on public.academic_projects (slug);
create index if not exists academic_projects_status_created_idx on public.academic_projects (status, created_at);

-- One single row (slug = 'main') with the site title, tagline and contact links.
create table if not exists public.website_settings (
  id         uuid primary key default gen_random_uuid(),
  slug       varchar(120) not null default 'main',
  status     varchar(20)  not null default 'draft',
  site_title jsonb not null,
  tagline    jsonb not null,
  contact    jsonb,        -- {"email", "whatsappUrl", "instagramUrl", "facebookUrl"}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_settings_main_slug    check (slug = 'main'),
  constraint website_settings_status_check check (status in ('draft', 'published')),
  constraint website_settings_text_check   check (is_localized(site_title) and is_localized(tagline))
);
create unique index if not exists website_settings_slug_unique on public.website_settings (slug);

-- Media library: one row per uploaded file (the file itself lives in Supabase Storage).
create table if not exists public.media (
  id           uuid primary key default gen_random_uuid(),
  slug         varchar(120) not null,
  status       varchar(20)  not null default 'draft',
  title        jsonb not null,
  alt_text     jsonb not null,
  url          varchar(2048) not null,
  storage_path varchar(255)  not null,
  format       varchar(20)   not null,
  bytes        integer       not null check (bytes > 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint media_slug_format  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint media_status_check check (status in ('draft', 'published')),
  constraint media_text_check   check (is_localized(title) and is_localized(alt_text))
);
create unique index if not exists media_slug_unique on public.media (slug);
create unique index if not exists media_storage_path_unique on public.media (storage_path);
create index if not exists media_status_created_idx on public.media (status, created_at);

-- Images attached to a case / practical work / academic project.
create table if not exists public.content_images (
  id                  uuid primary key default gen_random_uuid(),
  clinical_case_id    uuid references public.clinical_cases (id)    on delete cascade,
  practical_work_id   uuid references public.practical_works (id)   on delete cascade,
  academic_project_id uuid references public.academic_projects (id) on delete cascade,
  media_id            uuid references public.media (id) on delete set null,
  url                 varchar(2048) not null,
  storage_path        varchar(255),
  alt_text            jsonb not null,
  kind                varchar(20) not null default 'gallery',
  caption             jsonb,
  position            integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint content_images_exactly_one_owner check (
    (clinical_case_id is not null)::int
    + (practical_work_id is not null)::int
    + (academic_project_id is not null)::int = 1),
  constraint content_images_kind_check check (kind in ('gallery', 'before', 'after')),
  constraint content_images_text_check check (
    is_localized(alt_text) and (caption is null or is_localized(caption))),
  constraint content_images_https check (url like 'https://%')
);
create index if not exists content_images_case_idx    on public.content_images (clinical_case_id, position);
create index if not exists content_images_work_idx    on public.content_images (practical_work_id, position);
create index if not exists content_images_project_idx on public.content_images (academic_project_id, position);
create index if not exists content_images_path_idx    on public.content_images (storage_path);

-- Photos: Baraa's portrait (profiles) and the home-page cover image (website_settings).
alter table public.profiles add column if not exists photo_url  varchar(2048);
alter table public.profiles add column if not exists photo_path varchar(255);
alter table public.website_settings add column if not exists hero_image_url  varchar(2048);
alter table public.website_settings add column if not exists hero_image_path varchar(255);

-- Editable website texts (menu names, headings, buttons...).
-- Only texts you changed are stored here; anything missing falls back to the
-- default wording in assets/js/translations.js.
create table if not exists public.site_texts (
  key        varchar(80) primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  constraint site_texts_value_check check (is_localized(value))
);

-- ---------------------------------------------------------------------
-- 3) Triggers
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','clinical_cases','practical_works','academic_projects',
                           'website_settings','media','content_images','site_texts']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
                   t || '_updated_at', t);
  end loop;

  foreach t in array array['profiles','clinical_cases','practical_works','academic_projects','media']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_slug', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.ensure_slug()',
                   t || '_slug', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4) Row Level Security
--    • Visitors (anon) can only READ published content
--      (clinical cases also need documented consent).
--    • Admins can do everything.
--    • No one else can write anything.
-- ---------------------------------------------------------------------
alter table public.admins            enable row level security;
alter table public.profiles          enable row level security;
alter table public.clinical_cases    enable row level security;
alter table public.practical_works   enable row level security;
alter table public.academic_projects enable row level security;
alter table public.website_settings  enable row level security;
alter table public.media             enable row level security;
alter table public.content_images    enable row level security;
alter table public.site_texts        enable row level security;

-- admins: a signed-in user may only see their own row (used to check "am I admin?").
drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Admin full access on every content table.
do $$
declare t text;
begin
  foreach t in array array['profiles','clinical_cases','practical_works','academic_projects',
                           'website_settings','media','content_images','site_texts']
  loop
    execute format('drop policy if exists "admin full access" on public.%I', t);
    execute format('create policy "admin full access" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Public read access (published only).
drop policy if exists "public read texts" on public.site_texts;
create policy "public read texts" on public.site_texts
  for select to anon, authenticated using (true);

drop policy if exists "public read published" on public.profiles;
create policy "public read published" on public.profiles
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public read published" on public.clinical_cases;
create policy "public read published" on public.clinical_cases
  for select to anon, authenticated using (status = 'published' and consent = true);

drop policy if exists "public read published" on public.practical_works;
create policy "public read published" on public.practical_works
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public read published" on public.academic_projects;
create policy "public read published" on public.academic_projects
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public read published" on public.website_settings;
create policy "public read published" on public.website_settings
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public read published" on public.media;
create policy "public read published" on public.media
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public read published" on public.content_images;
create policy "public read published" on public.content_images
  for select to anon, authenticated using (
    (clinical_case_id is not null and exists (
       select 1 from public.clinical_cases c
       where c.id = clinical_case_id and c.status = 'published' and c.consent = true))
    or (practical_work_id is not null and exists (
       select 1 from public.practical_works w
       where w.id = practical_work_id and w.status = 'published'))
    or (academic_project_id is not null and exists (
       select 1 from public.academic_projects p
       where p.id = academic_project_id and p.status = 'published'))
  );

-- ---------------------------------------------------------------------
-- 5) Functions called from the admin dashboard
-- ---------------------------------------------------------------------

-- Replaces ALL images of one item atomically (delete + insert in one transaction).
create or replace function public.replace_content_images(p_owner text, p_owner_id uuid, p_images jsonb)
returns void
language plpgsql
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_owner not in ('clinical_cases', 'practical_works', 'academic_projects') then
    raise exception 'unknown owner type %', p_owner;
  end if;

  delete from public.content_images
   where (p_owner = 'clinical_cases'    and clinical_case_id    = p_owner_id)
      or (p_owner = 'practical_works'   and practical_work_id   = p_owner_id)
      or (p_owner = 'academic_projects' and academic_project_id = p_owner_id);

  insert into public.content_images
         (clinical_case_id, practical_work_id, academic_project_id,
          media_id, url, storage_path, alt_text, kind, caption, position)
  select case when p_owner = 'clinical_cases'    then p_owner_id end,
         case when p_owner = 'practical_works'   then p_owner_id end,
         case when p_owner = 'academic_projects' then p_owner_id end,
         nullif(i->>'media_id', '')::uuid,
         i->>'url',
         nullif(i->>'storage_path', ''),
         i->'alt_text',
         coalesce(nullif(i->>'kind', ''), 'gallery'),
         case when jsonb_typeof(i->'caption') = 'object' then i->'caption' end,
         coalesce((i->>'position')::int, 0)
    from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as i;
end $$;

-- Deletes a media row (and every image that uses the same file).
-- Returns the storage path so the browser can then delete the file itself.
create or replace function public.delete_media(p_id uuid)
returns text
language plpgsql
as $$
declare v_path text;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select storage_path into v_path from public.media where id = p_id;
  if not found then
    raise exception 'media not found';
  end if;
  delete from public.content_images where storage_path = v_path;
  delete from public.media where id = p_id;
  return v_path;
end $$;

-- Dashboard overview: counts per section + the 8 most recently updated items.
create or replace function public.admin_overview()
returns jsonb
language plpgsql stable
as $$
declare result jsonb;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  with items as (
    select 'profiles'::text as resource, id, slug, status, updated_at, name as label from public.profiles
    union all select 'clinical-cases',     id, slug, status, updated_at, title      from public.clinical_cases
    union all select 'practical-works',    id, slug, status, updated_at, title      from public.practical_works
    union all select 'academic-projects',  id, slug, status, updated_at, title      from public.academic_projects
    union all select 'website-settings',   id, slug, status, updated_at, site_title from public.website_settings
    union all select 'media',              id, slug, status, updated_at, title      from public.media
  )
  select jsonb_build_object(
    'stats', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'resource', s.resource, 'drafts', s.drafts, 'published', s.published, 'total', s.total)), '[]'::jsonb)
        from (select resource,
                     count(*) filter (where status = 'draft')     as drafts,
                     count(*) filter (where status = 'published') as published,
                     count(*)                                     as total
                from items group by resource) s),
    'recent', (
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb)
        from (select * from items order by updated_at desc limit 8) r)
  ) into result;
  return result;
end $$;

revoke all on function public.replace_content_images(text, uuid, jsonb) from public, anon;
revoke all on function public.delete_media(uuid)                        from public, anon;
revoke all on function public.admin_overview()                          from public, anon;
grant execute on function public.replace_content_images(text, uuid, jsonb) to authenticated;
grant execute on function public.delete_media(uuid)                        to authenticated;
grant execute on function public.admin_overview()                          to authenticated;
grant execute on function public.is_admin()                                to anon, authenticated;

-- ---------------------------------------------------------------------
-- Table privileges.
-- Newer Supabase projects do NOT grant table access to the API roles
-- automatically, so we grant it explicitly. RLS (above) still decides
-- which rows each role can actually read or write.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.profiles, public.clinical_cases, public.practical_works,
                public.academic_projects, public.website_settings, public.media,
                public.content_images, public.site_texts
  to anon;

grant select, insert, update, delete on public.profiles, public.clinical_cases,
                public.practical_works, public.academic_projects,
                public.website_settings, public.media, public.content_images,
                public.site_texts
  to authenticated;

-- Anonymous visitors never need to touch the admins table.
revoke all on public.admins from anon;
grant select on public.admins to authenticated;

-- ---------------------------------------------------------------------
-- 6) Storage bucket for images (public read, admin-only write)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 10485760,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "portfolio admin select" on storage.objects;
drop policy if exists "portfolio admin insert" on storage.objects;
drop policy if exists "portfolio admin update" on storage.objects;
drop policy if exists "portfolio admin delete" on storage.objects;

create policy "portfolio admin select" on storage.objects
  for select to authenticated using (bucket_id = 'portfolio' and public.is_admin());
create policy "portfolio admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'portfolio' and public.is_admin());
create policy "portfolio admin update" on storage.objects
  for update to authenticated using (bucket_id = 'portfolio' and public.is_admin())
  with check (bucket_id = 'portfolio' and public.is_admin());
create policy "portfolio admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'portfolio' and public.is_admin());

-- =====================================================================
--  آخر خطوة (بعد ما تعمل حساب الأدمن من Authentication → Users):
--  بدّل الإيميل ونفّذ هالسطر لحاله:
--
--    insert into public.admins (user_id)
--    select id from auth.users where email = 'PUT-ADMIN-EMAIL-HERE';
-- =====================================================================
