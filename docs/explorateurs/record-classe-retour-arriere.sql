-- Retour arrière de supabase/migrations/20270101_explorateurs_record_classe.sql (à n'appliquer qu'avec l'accord de Gabriel).
-- Efface les temps vérifiés de la classe ; ne touche ni aux records personnels (progress.hi), ni aux pièces, ni aux autres jeux.
-- Le jeu continue avec le record personnel seul (il le détecte à la prochaine ouverture de la page).
drop function if exists public.student_explo_start(text, text, text);
drop function if exists public.student_explo_finish(text, uuid, integer);
drop function if exists public.student_explo_reward(text, uuid, bigint);
drop function if exists public.student_explo_records(text);
drop function if exists public.zoo__explo_best(uuid, text, text);
drop function if exists public.zoo__explo_refus(uuid, text, text);
drop function if exists public.zoo__explo_epreuve(text, text);
drop function if exists public.zoo__explo_session(text);
drop table if exists public.zoo_explo_runs;
drop table if exists public.zoo_explo_records;
