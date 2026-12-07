-- Contenu de base de la Lecture = fiches de lecture CP (07/12/2026, demandé par Gabriel).
-- Le nouveau contenu est dans le code (ORIGINAL_TEXTS d'enseignants.html, DEFAULTS de zoo-connecte.html).
-- Dix anciens contenus enregistrés en base (sons l, f, ch, s, m) prenaient le dessus : on les retire pour que
-- tout le monde (admin, modèle des nouveaux comptes, modèle figé de chaque enseignant) reçoive le contenu de base.
-- « s:voy » (voyelles, pas de fiche) est gardé. Les sons retirés ou réactivés (sounds) ne sont pas touchés.
update public.app_settings
   set value = jsonb_set(value, '{texts}', (value->'texts') - array['s:l','m:l','t:l','m:f','t:f','m:ch','t:ch','m:s','m:m'])
 where key = 'exo_defaults' and jsonb_typeof(value->'texts') = 'object';

update public.teacher_zoo_settings
   set settings = jsonb_set(settings, '{texts}', (settings->'texts') - array['s:l','m:l','t:l','m:f','t:f','m:ch','t:ch','m:s','m:m'])
 where jsonb_typeof(settings->'texts') = 'object';

update public.zoo_pedagogy_defaults
   set reading = jsonb_set(reading, '{texts}', (reading->'texts') - array['s:l','m:l','t:l','m:f','t:f','m:ch','t:ch','m:s','m:m'])
 where jsonb_typeof(reading->'texts') = 'object';
