-- ACP PENIEL — réception des messages du formulaire Contact
-- À exécuter une seule fois dans Supabase > SQL Editor.

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  email text not null,
  phone text not null default '',
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new','read','archived')),
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Visitors can submit contact messages" on public.contact_messages;
create policy "Visitors can submit contact messages" on public.contact_messages
  for insert to anon, authenticated
  with check (
    length(trim(first_name)) between 1 and 100
    and length(trim(last_name)) between 1 and 100
    and length(trim(email)) between 3 and 254
    and length(trim(subject)) between 1 and 200
    and length(trim(message)) between 1 and 10000
    and length(trim(phone)) <= 40
  );

drop policy if exists "Admins can read contact messages" on public.contact_messages;
create policy "Admins can read contact messages" on public.contact_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_roles r
      where r.user_id = auth.uid() and r.role = 'admin'
    )
  );

grant insert on public.contact_messages to anon, authenticated;
grant select on public.contact_messages to authenticated;
