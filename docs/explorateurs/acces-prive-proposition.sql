-- PROPOSITION, NON APPLIQUÉE. Ce fichier n’est pas dans supabase/migrations/ exprès : rien ne doit l’appliquer sans un accord
-- séparé de Gabriel. Il décrit le contrôle d’accès d’une carte PRIVÉE des Explorateurs (par exemple une carte familiale).
-- Essayé seulement sur une base locale jetable, avec des données inventées : sh tools/sql/run_explorateurs_acces.sh
--
-- Principe : le contenu d’une carte privée n’existe que dans cette table. Personne ne peut la lire directement (aucune règle
-- d’accès = tout est refusé). Il ne sort que par student_explo_map(), qui exige une session d’élève valide ET une autorisation
-- nominative, donnée par l’administrateur et retirable. Tout le reste reçoit la même réponse vide : on ne peut pas savoir si
-- une carte existe. Rien n’est jamais déposé comme fichier du site.
begin;

create table public.zoo_explo_private_maps (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  owner_id uuid not null,
  title text not null check (length(title) between 1 and 80),
  data jsonb not null check (jsonb_typeof(data) = 'object' and data ->> 'id' = id and pg_column_size(data) < 2000000),
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create table public.zoo_explo_map_grants (
  map_id text not null references public.zoo_explo_private_maps(id) on delete cascade,
  student_id uuid not null,
  granted_by uuid not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (map_id, student_id)
);
alter table public.zoo_explo_private_maps enable row level security;
alter table public.zoo_explo_map_grants enable row level security;
revoke all on public.zoo_explo_private_maps, public.zoo_explo_map_grants from public, anon, authenticated;

-- L’élève de cette session, s’il existe, n’est pas suspendu et si la session n’a pas expiré. Usage interne.
create function public.zoo__explo_student(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.student_sessions ss join public.students s on s.id = ss.student_id
  where p_token is not null and ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and ss.expires_at > now() and s.ghosted_at is null
$$;
revoke all on function public.zoo__explo_student(text) from public, anon, authenticated;

-- Les cartes privées ouvertes à cet élève : titres seulement, jamais le contenu.
create function public.student_explo_maps(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'titre', m.title, 'version', m.version) order by m.title), '[]'::jsonb)
  from public.zoo_explo_map_grants g join public.zoo_explo_private_maps m on m.id = g.map_id
  where g.student_id = public.zoo__explo_student(p_token) and g.revoked_at is null
$$;

-- Le contenu d’une carte privée, ou rien. Carte inconnue, élève non autorisé, autorisation retirée, session absente ou
-- expirée, élève suspendu : même réponse (null).
create function public.student_explo_map(p_token text, p_map text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select m.data
  from public.zoo_explo_map_grants g join public.zoo_explo_private_maps m on m.id = g.map_id
  where g.map_id = p_map and g.student_id = public.zoo__explo_student(p_token) and g.revoked_at is null
$$;

-- Dépôt ou remplacement d’une carte privée : administrateur seulement.
create function public.admin_explo_map_put(p_id text, p_title text, p_data jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if auth.uid() is null or not public.is_zoo_admin() then raise exception 'reserve a l administrateur' using errcode = '42501'; end if;
  insert into public.zoo_explo_private_maps (id, owner_id, title, data) values (p_id, auth.uid(), p_title, p_data)
  on conflict (id) do update set title = excluded.title, data = excluded.data, version = public.zoo_explo_private_maps.version + 1, updated_at = now()
  returning version into v;
  return v;
end $$;

-- Autoriser un élève, nommément. Refusé pour un élève inconnu ou suspendu.
create function public.admin_explo_grant(p_map text, p_student uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_zoo_admin() then raise exception 'reserve a l administrateur' using errcode = '42501'; end if;
  if not exists (select 1 from public.zoo_explo_private_maps where id = p_map) then return false; end if;
  if not exists (select 1 from public.students where id = p_student and ghosted_at is null) then return false; end if;
  insert into public.zoo_explo_map_grants (map_id, student_id, granted_by) values (p_map, p_student, auth.uid())
  on conflict (map_id, student_id) do update set revoked_at = null, granted_by = excluded.granted_by, granted_at = now();
  return true;
end $$;

-- Retirer l’autorisation : effet immédiat (la ligne est gardée, datée, pour l’historique).
create function public.admin_explo_revoke(p_map text, p_student uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_zoo_admin() then raise exception 'reserve a l administrateur' using errcode = '42501'; end if;
  update public.zoo_explo_map_grants set revoked_at = now() where map_id = p_map and student_id = p_student and revoked_at is null;
  return found;
end $$;

-- Qui a accès à cette carte ? Administrateur seulement.
create function public.admin_explo_grants(p_map text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_zoo_admin() then raise exception 'reserve a l administrateur' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('eleve', g.student_id, 'depuis', g.granted_at, 'retire', g.revoked_at) order by g.granted_at), '[]'::jsonb)
          from public.zoo_explo_map_grants g where g.map_id = p_map);
end $$;

revoke all on function public.student_explo_maps(text), public.student_explo_map(text, text) from public;
grant execute on function public.student_explo_maps(text), public.student_explo_map(text, text) to anon, authenticated;
revoke all on function public.admin_explo_map_put(text, text, jsonb), public.admin_explo_grant(text, uuid), public.admin_explo_revoke(text, uuid), public.admin_explo_grants(text) from public, anon;
grant execute on function public.admin_explo_map_put(text, text, jsonb), public.admin_explo_grant(text, uuid), public.admin_explo_revoke(text, uuid), public.admin_explo_grants(text) to authenticated;
commit;
