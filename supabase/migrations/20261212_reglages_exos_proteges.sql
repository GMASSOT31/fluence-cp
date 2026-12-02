-- Réglages des exercices protégés contre l'écrasement (02/12/2026)
-- Une page de l'espace enseignant restée ouverte avec une ancienne version du site renvoie tous les
-- réglages d'un bloc, sans l'ordre des sons : le retrait d'un phonème (« é et è ») était effacé.
-- Le serveur garde désormais les clés d'exercices déjà enregistrées quand un envoi ne les contient pas
-- (une liste vidée volontairement, ex. textes rétablis, reste présente et est respectée ;
-- l'ordre des sons n'est jamais vide). Aucune version actuelle du site n'omet une clé déjà enregistrée.
create or replace function public.zoo__keep_exo_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
declare k text;
begin
  if jsonb_typeof(old.settings) = 'object' and jsonb_typeof(new.settings) = 'object' then
    foreach k in array array['sounds','texts','dictee','listenCfg','comprehension'] loop
      if coalesce(old.settings -> k, 'null'::jsonb) not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
         and (not (new.settings ? k)
              or (k = 'sounds' and coalesce(new.settings -> k, 'null'::jsonb) in ('null'::jsonb, '[]'::jsonb))) then
        new.settings := jsonb_set(new.settings, array[k], old.settings -> k, true);
      end if;
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists zoo_keep_exo_settings on public.teacher_zoo_settings;
create trigger zoo_keep_exo_settings
  before update on public.teacher_zoo_settings
  for each row execute function public.zoo__keep_exo_settings();

revoke all on function public.zoo__keep_exo_settings() from public, anon, authenticated;
