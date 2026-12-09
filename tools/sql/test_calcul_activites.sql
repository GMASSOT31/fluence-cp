-- Essai des activités ajoutées du Zoo de Calcul (migration 20261219) sur la base FACTICE, à la suite de test_mode_maison_calcul.sql.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
\ir ../../supabase/migrations/20261219_calcul_activites_ajoutees.sql
create function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
\set A '''bbbbbbbb-0000-0000-0000-000000000002'''
\set CB '''11111111-0000-0000-0000-000000000001'''
\set T2 'repeat(''2'',64)'
\set T4 'repeat(''4'',64)'
-- repartir de zéro pour l'élève S4 (classe jamais réglée) : base jetable
delete from public.lab_calc_rounds where student_id = '54000000-0000-0000-0000-000000000004';
update public.lab_calc_progress set progress = '{}', wheels_used = 0 where student_id = '54000000-0000-0000-0000-000000000004';
update public.student_progress set pending_coins = 0 where student_id = '54000000-0000-0000-0000-000000000004';
set role anon;
-- 1. Rien ne change pour les activités d'avant
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'addition', 'a5', 5, 5, '{"calcs":["2+3"]}') @> '{"coins":2,"success":true,"level":{"ok":1}}'::jsonb, 'avant : addition réussie, 2 pièces');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'addition', 'a5', 3, 5, '{"pass":true}') @> '{"coins":0,"success":false}'::jsonb, 'avant : « pass » sans effet sur une addition ratée');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64), gen_random_uuid(), 'addition', 'a5', 21, 21, '{}')$$, 'avant : plus de 20 questions refusé');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64), gen_random_uuid(), 'autre', 'a5', 5, 5, '{}')$$, 'activité inconnue refusée');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64), gen_random_uuid(), null, 'a5', 5, 5, '{}')$$, 'activité absente refusée');
-- 2. Je résous / Je place : réussite annoncée par le Zoo
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'resous', 'ajout', 3, 4, '{"pass":true,"ms":4000}') @> '{"inserted":true,"coins":1,"shared":true,"success":true,"level":{"ok":1,"r":1,"q":4,"c":3}}'::jsonb, 'Je résous : 3 sur 4 réussi (moins de 5 questions), 1 pièce');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'resous', 'retrait', 2, 4, '{"pass":false}') @> '{"coins":0,"success":false,"level":{"ok":0,"r":1}}'::jsonb, 'Je résous : série ratée');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'resous', 'retrait', 4, 4, '{}') @> '{"coins":0,"success":false}'::jsonb, 'Je résous : sans « pass », pas de réussite');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'place', 'l10', 6, 6, '{"pass":true}') @> '{"coins":2,"success":true,"level":{"ok":1}}'::jsonb, 'Je place : sans faute, 2 pièces');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'place', 'l20', 1, 6, '{"pass":"oui"}') @> '{"success":false}'::jsonb, 'Je place : « pass » doit être vrai');
-- 3. Je compare : une minute, jusqu'à 60 réponses
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'compare', 'c10', 34, 37, '{"pass":true}') @> '{"coins":1,"success":true,"level":{"ok":1,"q":37,"c":34}}'::jsonb, 'Je compare : 34 bonnes sur 37, réussi');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'compare', 'c20', 60, 60, '{"pass":true}') @> '{"success":true}'::jsonb, 'Je compare : 60 réponses acceptées');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64), gen_random_uuid(), 'compare', 'c20', 61, 61, '{"pass":true}')$$, 'Je compare : 61 réponses refusé');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64), gen_random_uuid(), 'compare', 'c20', 0, 0, '{"pass":true}')$$, 'Je compare : série vide refusée');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'compare', 'c40', 0, 3, '{"pass":true}') @> '{"success":false}'::jsonb, 'Je compare : aucune bonne réponse = pas réussi');
-- 4. Étoiles, roues, calculs gagnés
select pg_temp.expect(public.lab_student_state(:T4) @> '{"wheels":5,"progress":{"levels":{"resous:ajout":{"ok":1},"place:l10":{"ok":1},"compare:c10":{"ok":1},"compare:c20":{"ok":1},"addition:a5":{"ok":1}},"calcs":{"2+3":1}}}'::jsonb, 'état : 5 niveaux réussis, 5 roues');
select pg_temp.expect((select count(*) from jsonb_object_keys(public.lab_student_state(:T4)->'progress'->'calcs')) = 1, 'les activités ajoutées ne touchent pas aux calculs gagnés');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'resous', 'ajout', 4, 4, '{"pass":true}') @> '{"level":{"ok":2}}'::jsonb and (public.lab_student_state(:T4)->>'wheels')::int = 6, 'deuxième étoile : une roue de plus');
reset role;
select pg_temp.expect((select pending_coins = 2+1+2+1+2+2 from public.student_progress where student_id = '54000000-0000-0000-0000-000000000004'), 'pièces versées au portefeuille commun');
-- 5. Mode Maison : entraînement seulement
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":true,"protection":"auto"}');
reset role; select set_config('request.jwt.claim.sub','',false) \gset
create temp table off2 as select progress, test_coins, wheels_used from public.lab_calc_progress where student_id = '52000000-0000-0000-0000-000000000002';
set role anon;
select pg_temp.expect(public.lab_student_submit_round(:T2, gen_random_uuid(), 'place', 'l10', 6, 6, '{"pass":true}') @> '{"coins":0,"home":true,"success":true,"level":{"ok":1}}'::jsonb, 'maison : Je place réussi, 0 pièce, entraînement');
select pg_temp.expect(public.lab_student_state(:T2) @> '{"mode":"home","wheels":0,"progress":{"levels":{"place:l10":{"ok":1}}}}'::jsonb, 'maison : visible pour l''élève, aucune roue');
reset role;
select pg_temp.expect((select (t.progress, t.test_coins, t.wheels_used) = (o.progress, o.test_coins, o.wheels_used) from public.lab_calc_progress t, off2 o where t.student_id = '52000000-0000-0000-0000-000000000002'), 'maison : rien d''officiel n''a bougé');
select pg_temp.expect(has_function_privilege('anon', 'public.lab_student_submit_round(text,uuid,text,text,integer,integer,jsonb)', 'execute'), 'droits gardés pour les élèves');
