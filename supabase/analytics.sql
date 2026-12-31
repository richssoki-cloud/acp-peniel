-- ACP PENIEL — statistiques anonymisées de fréquentation
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.
-- Ne supprime ni ne modifie aucune table/contenu existant.

create table if not exists public.site_visitors (
  visitor_id uuid primary key,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  total_page_views bigint not null default 1
);

create table if not exists public.site_page_visits (
  id bigint generated always as identity primary key,
  visitor_id uuid not null references public.site_visitors(visitor_id) on delete cascade,
  page_path text not null,
  visited_at timestamptz not null default now()
);

create index if not exists site_page_visits_visited_at_idx
  on public.site_page_visits (visited_at desc);
create index if not exists site_page_visits_visitor_date_idx
  on public.site_page_visits (visitor_id, visited_at desc);

alter table public.site_visitors enable row level security;
alter table public.site_page_visits enable row level security;

-- Aucun accès direct aux tables depuis le navigateur.
revoke all on public.site_visitors from anon, authenticated;
revoke all on public.site_page_visits from anon, authenticated;

-- Fonction publique d'enregistrement : uniquement UUID anonyme et chemin de page.
create or replace function public.record_site_visit(p_visitor_id uuid, p_page_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_visitor_id is null then
    raise exception 'visitor id required';
  end if;

  insert into public.site_visitors (visitor_id, first_seen, last_seen, total_page_views)
  values (p_visitor_id, now(), now(), 1)
  on conflict (visitor_id) do update
    set last_seen = now(),
        total_page_views = public.site_visitors.total_page_views + 1;

  insert into public.site_page_visits (visitor_id, page_path)
  values (p_visitor_id, left(coalesce(p_page_path, '/'), 180));
end;
$$;

revoke all on function public.record_site_visit(uuid, text) from public;
grant execute on function public.record_site_visit(uuid, text) to anon, authenticated;

-- Statistiques consultables uniquement par les comptes ACP admin/editor.
create or replace function public.get_site_traffic_stats()
returns table (total_visitors bigint, visitors_today bigint, active_now bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.admin_roles r
    where r.user_id = auth.uid() and r.role in ('admin', 'editor')
  ) then
    raise exception 'not authorized';
  end if;

  return query
  select
    (select count(*) from public.site_visitors),
    (select count(distinct v.visitor_id)
       from public.site_page_visits v
       where v.visited_at >= date_trunc('day', now())),
    (select count(*) from public.site_visitors
       where last_seen >= now() - interval '5 minutes');
end;
$$;

revoke all on function public.get_site_traffic_stats() from public;
grant execute on function public.get_site_traffic_stats() to authenticated;
