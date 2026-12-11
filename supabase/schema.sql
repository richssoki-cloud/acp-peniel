-- ACP PENIEL — schéma initial Supabase
-- À exécuter dans Supabase > SQL Editor, avec le compte propriétaire du projet.
-- Après création du compte Auth, attribuer le rôle admin en utilisant son UUID.

create extension if not exists pgcrypto;

create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin','editor')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_content (
  id text primary key check (id = 'main'),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_roles enable row level security;
alter table public.site_content enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Un utilisateur connecté ne peut lire que son propre rôle.
drop policy if exists "admin can read own role" on public.admin_roles;
create policy "admin can read own role" on public.admin_roles
  for select to authenticated using (user_id = auth.uid());

-- Le contenu publié est lisible par les visiteurs du site.
drop policy if exists "public can read site content" on public.site_content;
create policy "public can read site content" on public.site_content
  for select to anon, authenticated using (true);

-- Seuls les comptes explicitement autorisés peuvent écrire le contenu.
drop policy if exists "admins can insert site content" on public.site_content;
create policy "admins can insert site content" on public.site_content
  for insert to authenticated with check (
    exists (select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor'))
  );
drop policy if exists "admins can update site content" on public.site_content;
create policy "admins can update site content" on public.site_content
  for update to authenticated using (
    exists (select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor'))
  ) with check (
    exists (select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor'))
  );

-- Journal : un administrateur peut ajouter et consulter les événements du journal.
drop policy if exists "admins can insert audit logs" on public.admin_audit_logs;
create policy "admins can insert audit logs" on public.admin_audit_logs
  for insert to authenticated with check (
    actor_id = auth.uid() and exists (select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor'))
  );
drop policy if exists "admins can read audit logs" on public.admin_audit_logs;
create policy "admins can read audit logs" on public.admin_audit_logs
  for select to authenticated using (
    exists (select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role = 'admin')
  );

-- Stockage des photos publiques : lecture publique, écriture réservée aux administrateurs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('church-media', 'church-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "public can view church media" on storage.objects;
create policy "public can view church media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'church-media');
drop policy if exists "admins can upload church media" on storage.objects;
create policy "admins can upload church media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'church-media' and exists (
      select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor')
    )
  );
drop policy if exists "admins can update church media" on storage.objects;
create policy "admins can update church media" on storage.objects
  for update to authenticated using (
    bucket_id = 'church-media' and exists (
      select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor')
    )
  ) with check (
    bucket_id = 'church-media' and exists (
      select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor')
    )
  );
drop policy if exists "admins can delete church media" on storage.objects;
create policy "admins can delete church media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'church-media' and exists (
      select 1 from public.admin_roles r where r.user_id = auth.uid() and r.role in ('admin','editor')
    )
  );

-- La première ligne contient les données actuelles du site.
insert into public.site_content (id, content)
values ('main', '{}'::jsonb)
on conflict (id) do nothing;

-- Après avoir créé un utilisateur dans Authentication > Users, exécuter :
-- insert into public.admin_roles (user_id, role)
-- values ('UUID_DE_L_UTILISATEUR', 'admin');
