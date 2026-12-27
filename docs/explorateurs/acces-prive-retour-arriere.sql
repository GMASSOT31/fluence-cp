-- Retour arrière de acces-prive-proposition.sql. NON APPLIQUÉ (la proposition ne l’est pas non plus).
-- Avant : supprimer chaque carte depuis l’écran « Carte privée » (il retire les images par le service de stockage, puis les fiches).
-- Ce script refuse de continuer s’il reste une image : supprimer la fiche sans l’image laisserait une photo oubliée.
begin;
do $$ begin
  if exists (select 1 from storage.objects where bucket_id = 'explorateurs-prive') then raise exception 'il reste des images dans explorateurs-prive : les supprimer d''abord'; end if;
end $$;
drop policy explo_prive_select on storage.objects;
drop policy explo_prive_insert on storage.objects;
drop policy explo_prive_delete on storage.objects;
drop function public.student_explo_maps(text), public.student_explo_map(text, text), public.zoo_explo_photos_signables(text, text),
  public.admin_explo_state(), public.admin_explo_map_put(text, text, jsonb), public.admin_explo_photo_put(text, jsonb), public.admin_explo_photos(text),
  public.admin_explo_map_delete(text), public.admin_explo_grant(text, uuid), public.admin_explo_revoke(text, uuid),
  public.zoo__explo_student(text), public.zoo__explo_owner(text), public.zoo__explo_prive_ouvert(), public.zoo__explo_admin(), public.zoo_explo_prive_actif();
drop table public.zoo_explo_private_photos, public.zoo_explo_map_grants, public.zoo_explo_private_maps;
delete from public.app_settings where key = 'explo_prive';
commit;
-- Le compartiment vide « explorateurs-prive » se supprime depuis le tableau de bord (Storage).
