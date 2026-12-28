-- PROPOSITION, NON APPLIQUÉE. Ce fichier n’est pas dans supabase/migrations/ exprès : rien ne doit l’appliquer sans un accord
-- séparé de Gabriel. Il décrit le contrôle d’accès d’une carte PRIVÉE des Explorateurs et de ses photos.
-- Essayé seulement sur une base locale jetable, avec des données inventées : sh tools/sql/run_explorateurs_acces.sh
-- Retour arrière : acces-prive-retour-arriere.sql
--
-- Principe
--  * Le contenu d’une carte et la liste de ses photos vivent dans des tables que personne ne peut lire directement (tout est refusé).
--  * Les images vivent dans un espace de stockage PRIVÉ, sous un nom tiré au hasard ; seul l’administrateur propriétaire y touche.
--  * Un élève ne reçoit rien sans session valide ET autorisation NOMINATIVE, donnée par le propriétaire et retirable. Jamais de classe.
--  * Tous les refus se ressemblent (réponse vide) : on ne peut pas savoir si une carte existe.
--  * Interrupteur général éteint au départ (app_settings « explo_prive ») : tant qu’il est éteint, rien ne s’importe et rien ne sort.
begin;

insert into public.app_settings (key, value) values ('explo_prive', '{"actif": false}'::jsonb) on conflict (key) do nothing;

create table public.zoo_explo_private_maps (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$' and id not in ('paris', 'buffon', 'essai')),
  owner_id uuid not null,
  title text not null check (length(title) between 1 and 80),
  data jsonb not null check (jsonb_typeof(data) = 'object' and data ->> 'id' = id and pg_column_size(data) < 2000000),
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create table public.zoo_explo_map_grants (
  map_id text not null references public.zoo_explo_private_maps(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  granted_by uuid not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (map_id, student_id)
);
-- Une photo = son nom de fichier tiré au hasard + deux points du plan du jeu. Ni coordonnées GPS, ni rue, ni appareil : l’import les écarte.
create table public.zoo_explo_private_photos (
  map_id text not null references public.zoo_explo_private_maps(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9-]{1,40}$'),
  path text not null unique check (path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'),
  vue_x real not null, vue_z real not null, objet_x real not null, objet_z real not null,
  angle real not null check (angle >= 0 and angle <= 360),
  note text not null default '' check (length(note) <= 120),
  updated_at timestamptz not null default now(),
  primary key (map_id, id)
);
alter table public.zoo_explo_private_maps enable row level security;
alter table public.zoo_explo_map_grants enable row level security;
alter table public.zoo_explo_private_photos enable row level security;
revoke all on public.zoo_explo_private_maps, public.zoo_explo_map_grants, public.zoo_explo_private_photos from public, anon, authenticated;

create function public.zoo_explo_prive_actif() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select value -> 'actif' = 'true'::jsonb from public.app_settings where key = 'explo_prive'), false)
$$;

-- L’administrateur connecté, non suspendu. Usage interne : arrête tout pour les autres.
create function public.zoo__explo_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_zoo_admin() or exists (select 1 from public.teachers where id = auth.uid() and ghosted_at is not null)
    then raise exception 'reserve a l administrateur' using errcode = '42501'; end if;
  return auth.uid();
end $$;
-- Même chose, pour une carte qui lui appartient ; carte inconnue ou d’un autre administrateur = même refus.
create function public.zoo__explo_owner(p_map text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_moi uuid := public.zoo__explo_admin();
begin
  if not exists (select 1 from public.zoo_explo_private_maps where id = p_map and owner_id = v_moi) then raise exception 'carte introuvable' using errcode = 'P0002'; end if;
  return v_moi;
end $$;
create function public.zoo__explo_prive_ouvert() returns void
language plpgsql stable security definer set search_path = '' as $$
begin if not public.zoo_explo_prive_actif() then raise exception 'cartes privees non activees' using errcode = '55000'; end if; end $$;

-- ---------- images : espace privé ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('explorateurs-prive', 'explorateurs-prive', false, 1500000, array['image/jpeg']) on conflict (id) do nothing;
-- owner_id est écrit par le service de stockage d’après la session. Pas de règle « update » : un fichier ne se remplace pas, il se supprime.
create policy explo_prive_select on storage.objects for select to authenticated
  using (bucket_id = 'explorateurs-prive' and public.is_zoo_admin() and owner_id = auth.uid()::text);
create policy explo_prive_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'explorateurs-prive' and public.is_zoo_admin() and public.zoo_explo_prive_actif() and owner_id = auth.uid()::text
              and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$');
create policy explo_prive_delete on storage.objects for delete to authenticated
  using (bucket_id = 'explorateurs-prive' and public.is_zoo_admin() and owner_id = auth.uid()::text);

-- ---------- élève ----------
-- L’élève de cette session, s’il existe, n’est pas suspendu et si la session n’a pas expiré. Usage interne.
create function public.zoo__explo_student(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.student_sessions ss join public.students s on s.id = ss.student_id
  where p_token is not null and ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and ss.expires_at > now() and s.ghosted_at is null and public.zoo_explo_prive_actif()
$$;
-- Les cartes privées ouvertes à cet élève : titres seulement, jamais le contenu.
create function public.student_explo_maps(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'titre', m.title, 'version', m.version) order by m.title), '[]'::jsonb)
  from public.zoo_explo_map_grants g join public.zoo_explo_private_maps m on m.id = g.map_id
  where g.student_id = public.zoo__explo_student(p_token) and g.revoked_at is null
$$;
-- Le contenu d’une carte privée, ou rien. Carte inconnue, élève non autorisé, autorisation retirée, session absente ou
-- expirée, élève suspendu, interrupteur éteint : même réponse (null).
create function public.student_explo_map(p_token text, p_map text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select m.data
  from public.zoo_explo_map_grants g join public.zoo_explo_private_maps m on m.id = g.map_id
  where g.map_id = p_map and g.student_id = public.zoo__explo_student(p_token) and g.revoked_at is null
$$;
-- Les photos de cette carte, après le même contrôle. Réservée à la fonction serveur qui signe les adresses temporaires
-- (acces-prive-fonction.mjs) : le navigateur ne peut pas l’appeler et ne voit jamais un nom de fichier sans signature.
create function public.zoo_explo_photos_signables(p_token text, p_map text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'path', p.path, 'objet', jsonb_build_array(p.objet_x, p.objet_z), 'note', p.note) order by p.id), '[]'::jsonb)
  from public.zoo_explo_map_grants g join public.zoo_explo_private_photos p on p.map_id = g.map_id
  where g.map_id = p_map and g.student_id = public.zoo__explo_student(p_token) and g.revoked_at is null
$$;

-- ---------- administrateur propriétaire ----------
create function public.admin_explo_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_moi uuid := public.zoo__explo_admin();
begin
  return jsonb_build_object('actif', public.zoo_explo_prive_actif(), 'cartes', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'titre', m.title, 'version', m.version, 'maj', m.updated_at,
    'limites', m.data -> 'limites',
    'photos', (select count(*) from public.zoo_explo_private_photos p where p.map_id = m.id),
    'eleves', (select coalesce(jsonb_agg(g.student_id order by g.granted_at), '[]'::jsonb) from public.zoo_explo_map_grants g where g.map_id = m.id and g.revoked_at is null)) order by m.title), '[]'::jsonb)
    from public.zoo_explo_private_maps m where m.owner_id = v_moi));
end $$;
-- Dépôt ou remplacement. Une carte n’est visible par personne tant qu’aucun élève n’est autorisé.
create function public.admin_explo_map_put(p_id text, p_title text, p_data jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v int; v_moi uuid := public.zoo__explo_admin();
begin
  perform public.zoo__explo_prive_ouvert();
  insert into public.zoo_explo_private_maps as m (id, owner_id, title, data) values (p_id, v_moi, p_title, p_data)
  on conflict (id) do update set title = excluded.title, data = excluded.data, version = m.version + 1, updated_at = now() where m.owner_id = v_moi
  returning version into v;
  if v is null then raise exception 'carte introuvable' using errcode = 'P0002'; end if;
  return v;
end $$;
-- Range une photo déjà déposée dans l’espace privé par ce même administrateur. Rend l’ancien fichier à supprimer (même photo réimportée), ou null.
create function public.admin_explo_photo_put(p_map text, p_photo jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_moi uuid := public.zoo__explo_owner(p_map); v_old text; v_lim jsonb; v_pt numeric[];
begin
  perform public.zoo__explo_prive_ouvert();
  if not exists (select 1 from storage.objects o where o.bucket_id = 'explorateurs-prive' and o.name = p_photo ->> 'path' and o.owner_id = v_moi::text) then raise exception 'image absente' using errcode = 'P0002'; end if;
  v_pt := array[(p_photo #>> '{vue,0}')::numeric, (p_photo #>> '{vue,1}')::numeric, (p_photo #>> '{objet,0}')::numeric, (p_photo #>> '{objet,1}')::numeric];
  select data -> 'limites' into v_lim from public.zoo_explo_private_maps where id = p_map for update;
  if array_position(v_pt, null) is not null or v_pt[1] < (v_lim ->> 0)::numeric or v_pt[3] < (v_lim ->> 0)::numeric or v_pt[1] > (v_lim ->> 2)::numeric or v_pt[3] > (v_lim ->> 2)::numeric
     or v_pt[2] < (v_lim ->> 1)::numeric or v_pt[4] < (v_lim ->> 1)::numeric or v_pt[2] > (v_lim ->> 3)::numeric or v_pt[4] > (v_lim ->> 3)::numeric then raise exception 'point hors de la carte' using errcode = '22023'; end if;
  if (select count(*) from public.zoo_explo_private_photos where map_id = p_map and id <> p_photo ->> 'id') >= 200 then raise exception 'trop de photos' using errcode = '54000'; end if;
  select path into v_old from public.zoo_explo_private_photos where map_id = p_map and id = p_photo ->> 'id';
  insert into public.zoo_explo_private_photos (map_id, id, path, vue_x, vue_z, objet_x, objet_z, angle, note)
  values (p_map, p_photo ->> 'id', p_photo ->> 'path', v_pt[1], v_pt[2], v_pt[3], v_pt[4], (p_photo ->> 'angle')::real, coalesce(p_photo ->> 'note', ''))
  on conflict (map_id, id) do update set path = excluded.path, vue_x = excluded.vue_x, vue_z = excluded.vue_z, objet_x = excluded.objet_x, objet_z = excluded.objet_z, angle = excluded.angle, note = excluded.note, updated_at = now();
  return nullif(v_old, p_photo ->> 'path');
end $$;
create function public.admin_explo_photos(p_map text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.zoo__explo_owner(p_map);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'path', path, 'note', note) order by id), '[]'::jsonb) from public.zoo_explo_private_photos where map_id = p_map);
end $$;
-- Suppression complète. Les images d’abord (service de stockage), la fiche ensuite : refusée tant qu’une image reste, pour ne pas en oublier.
create function public.admin_explo_map_delete(p_map text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__explo_owner(p_map);
  if exists (select 1 from public.zoo_explo_private_photos p join storage.objects o on o.bucket_id = 'explorateurs-prive' and o.name = p.path where p.map_id = p_map) then raise exception 'images encore presentes' using errcode = '55006'; end if;
  delete from public.zoo_explo_private_maps where id = p_map;
  return true;
end $$;
-- Autoriser un élève, nommément. Refusé pour un élève inconnu ou suspendu. Il n’existe aucune autorisation pour une classe.
create function public.admin_explo_grant(p_map text, p_student uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_moi uuid := public.zoo__explo_owner(p_map);
begin
  perform public.zoo__explo_prive_ouvert();
  if not exists (select 1 from public.students where id = p_student and ghosted_at is null) then return false; end if;
  insert into public.zoo_explo_map_grants (map_id, student_id, granted_by) values (p_map, p_student, v_moi)
  on conflict (map_id, student_id) do update set revoked_at = null, granted_by = excluded.granted_by, granted_at = now();
  return true;
end $$;
-- Retirer l’autorisation : effet immédiat, possible même interrupteur éteint (la ligne est gardée, datée, pour l’historique).
create function public.admin_explo_revoke(p_map text, p_student uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__explo_owner(p_map);
  update public.zoo_explo_map_grants set revoked_at = now() where map_id = p_map and student_id = p_student and revoked_at is null;
  return found;
end $$;

-- ---------- droits ----------
revoke all on function public.zoo__explo_admin(), public.zoo__explo_owner(text), public.zoo__explo_prive_ouvert(), public.zoo__explo_student(text) from public, anon, authenticated;
revoke all on function public.zoo_explo_photos_signables(text, text) from public, anon, authenticated;
grant execute on function public.zoo_explo_photos_signables(text, text) to service_role;
revoke all on function public.zoo_explo_prive_actif() from public, anon;
grant execute on function public.zoo_explo_prive_actif() to authenticated;
revoke all on function public.student_explo_maps(text), public.student_explo_map(text, text) from public;
grant execute on function public.student_explo_maps(text), public.student_explo_map(text, text) to anon, authenticated;
revoke all on function public.admin_explo_state(), public.admin_explo_map_put(text, text, jsonb), public.admin_explo_photo_put(text, jsonb), public.admin_explo_photos(text), public.admin_explo_map_delete(text), public.admin_explo_grant(text, uuid), public.admin_explo_revoke(text, uuid) from public, anon;
grant execute on function public.admin_explo_state(), public.admin_explo_map_put(text, text, jsonb), public.admin_explo_photo_put(text, jsonb), public.admin_explo_photos(text), public.admin_explo_map_delete(text), public.admin_explo_grant(text, uuid), public.admin_explo_revoke(text, uuid) to authenticated;
commit;
