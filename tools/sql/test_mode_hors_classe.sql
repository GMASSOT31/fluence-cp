-- Essai du mode hors classe (migrations 20261225 et 20261226) sur la base FACTICE du Calcul, après test_mode_maison_calcul.sql
-- (lancé par run_mode_maison_tests.sh). Chaque contrôle affiche OK ou fait échouer le script. Profils fictifs seulement.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
-- B enseignant (déjà là), C autre enseignant ; classe E de B (élève S5), classe F de B (élève S6), classe G de B (élève S7, jamais réglée)
insert into public.teachers values ('cccccccc-0000-0000-0000-000000000003','c@x.test','C','teacher');
insert into public.classes values ('55555555-0000-0000-0000-000000000005','bbbbbbbb-0000-0000-0000-000000000002','Classe E'),('66666666-0000-0000-0000-000000000006','bbbbbbbb-0000-0000-0000-000000000002','Classe F'),('77777777-0000-0000-0000-000000000007','bbbbbbbb-0000-0000-0000-000000000002','Classe G');
insert into public.students(id,teacher_id,class_id,nickname) values
 ('55000000-0000-0000-0000-000000000005','bbbbbbbb-0000-0000-0000-000000000002','55555555-0000-0000-0000-000000000005','S5'),
 ('56000000-0000-0000-0000-000000000006','bbbbbbbb-0000-0000-0000-000000000002','66666666-0000-0000-0000-000000000006','S6'),
 ('57000000-0000-0000-0000-000000000007','bbbbbbbb-0000-0000-0000-000000000002','77777777-0000-0000-0000-000000000007','S7');
insert into public.student_sessions select encode(extensions.digest(repeat('5',64),'sha256'),'hex'), '55000000-0000-0000-0000-000000000005', now()+interval '1 day';
insert into public.student_sessions select encode(extensions.digest(repeat('7',64),'sha256'),'hex'), '57000000-0000-0000-0000-000000000007', now()+interval '1 day';
create temp table avant as select class_id, protection, schedule, frozen from public.zoo_class_mode;
\ir ../../supabase/migrations/20261225_mode_hors_classe.sql
\ir ../../supabase/migrations/20261226_mode_hors_classe_calcul.sql

create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
create function pg_temp.expect_err(sql text, pat text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then
    if sqlerrm ~ pat then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end if;
    raise exception 'ECHEC : % refusé pour une autre raison (%)', label, sqlerrm; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
-- mode de la classe à une heure de Paris donnée
create function pg_temp.i(p_class uuid, p_local text) returns jsonb language sql as $$
  select public.zoo__mode_info(p_class, null, p_local::timestamp at time zone 'Europe/Paris') $$;
create function pg_temp.nx(p_class uuid, p_local text) returns text language sql as $$
  select to_char(public.zoo__mode_next(p_class, p_local::timestamp at time zone 'Europe/Paris') at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI') $$;
create function pg_temp.sp(p uuid) returns public.student_progress language sql security definer as $$ select * from public.student_progress where student_id = p $$;
create function pg_temp.cp(p uuid) returns public.lab_calc_progress language sql security definer as $$ select * from public.lab_calc_progress where student_id = p $$;
grant execute on function pg_temp.sp(uuid), pg_temp.cp(uuid) to anon, authenticated;
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''
\set E '''55555555-0000-0000-0000-000000000005'''
\set F '''66666666-0000-0000-0000-000000000006'''
\set G '''77777777-0000-0000-0000-000000000007'''
\set S5 '''55000000-0000-0000-0000-000000000005'''
\set S7 '''57000000-0000-0000-0000-000000000007'''
\set T5 'repeat(''5'',64)'
\set T7 'repeat(''7'',64)'

-- 1. La migration ne change rien aux classes existantes
select pg_temp.expect((select count(*) from avant) = (select count(*) from public.zoo_class_mode z join avant a using (class_id) where z.protection = a.protection and z.schedule = a.schedule and z.frozen = a.frozen and not z.outside and z.holidays = '[]' and z.override is null),
  'classes déjà réglées : mêmes réglages, hors classe désactivé');
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 20:00') = '{"mode":"legacy","why":"none"}', 'classe jamais réglée : fonctionnement historique, même le soir');

-- 2. Droits : seul l'enseignant de la classe (ou l'admin) règle
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_err($$select public.teacher_class_mode_set('55555555-0000-0000-0000-000000000005', '{"outside":true}')$$, 'Accès refusé|permission', 'anonyme : réglage');
reset role; set role authenticated; select set_config('request.jwt.claim.sub', :C, false) \gset
select pg_temp.expect_err($$select public.teacher_class_mode_set('55555555-0000-0000-0000-000000000005', '{"outside":true}')$$, 'Accès refusé', 'autre enseignant : réglage');
select pg_temp.expect_err($$select public.teacher_class_mode_get('55555555-0000-0000-0000-000000000005')$$, 'Accès refusé', 'autre enseignant : lecture');
select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect_err($$select public.teacher_class_mode_set('55555555-0000-0000-0000-000000000005', '{"holidays":[{"from":"2026-12-20","to":"2026-12-19"}]}')$$, 'vacances', 'vacances : fin avant le début');
select pg_temp.expect_err($$select public.teacher_class_mode_set('55555555-0000-0000-0000-000000000005', '{"holidays":[{"from":"2026-02-30","to":"2026-03-02"}]}')$$, 'vacances', 'vacances : date impossible');
select pg_temp.expect_err($$select public.teacher_class_mode_set('55555555-0000-0000-0000-000000000005', '{"override":"toujours"}')$$, 'Exception', 'exception inconnue');
select pg_temp.expect_err($$select public.teacher_class_mode_set('55555555-0000-0000-0000-000000000005', '{"outside":"oui"}')$$, 'inconnu', 'hors classe : valeur incorrecte');
reset role;
select pg_temp.expect(not exists (select 1 from public.zoo_class_mode where class_id = :E and (outside or holidays <> '[]' or override is not null)), 'réglages refusés : rien d''enregistré');

-- 3. Activation de la classe E : matin et après-midi, lundi mardi jeudi vendredi, vacances de Noël
set role authenticated;
select pg_temp.expect(public.teacher_class_mode_set(:E, '{"protection":"auto","outside":true,
  "schedule":{"1":[["08:30","11:30"],["13:30","16:30"]],"2":[["08:30","11:30"],["13:30","16:30"]],"4":[["08:30","11:30"],["13:30","16:30"]],"5":[["08:30","11:30"],["13:30","16:30"]]},
  "holidays":[{"from":"2026-12-19","to":"2027-01-03","label":"Noël"}]}') @> '{"set":true,"outside":true,"tz":"Europe/Paris","holidays":[{"label":"Noël"}]}', 'classe E : hors classe activé, fuseau de Paris');
reset role;
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 08:29') @> '{"mode":"home","why":"hours","out":true}', 'lundi 8 h 29 : hors classe (avant le créneau)');
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 08:30') @> '{"mode":"class","why":"ok"}' and not pg_temp.i(:E, '2026-12-07 08:30') ? 'out', 'lundi 8 h 30 : mode classe');
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 11:29') @> '{"mode":"class"}', 'lundi 11 h 29 : mode classe');
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 11:30') @> '{"mode":"home","why":"hours","out":true}', 'lundi 11 h 30 : hors classe (pause de midi)');
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 13:30') @> '{"mode":"class"}', 'lundi 13 h 30 : mode classe (second créneau)');
select pg_temp.expect(pg_temp.i(:E, '2026-12-07 16:30') @> '{"mode":"home","why":"hours","out":true}', 'lundi 16 h 30 : hors classe (après le créneau)');
select pg_temp.expect(pg_temp.i(:E, '2026-12-09 10:00') @> '{"mode":"home","why":"hours","out":true}', 'mercredi 10 h : hors classe (jour sans créneau)');
select pg_temp.expect(pg_temp.i(:E, '2026-12-12 10:00') @> '{"mode":"home","out":true}' and pg_temp.i(:E, '2026-12-13 10:00') @> '{"mode":"home","out":true}', 'samedi et dimanche : hors classe');
select pg_temp.expect(pg_temp.i(:E, '2026-12-18 16:00') @> '{"mode":"class"}', 'vendredi avant les vacances, 16 h : mode classe');
select pg_temp.expect(pg_temp.i(:E, '2026-12-21 10:00') @> '{"mode":"home","why":"holiday","out":true,"label":"Noël"}', 'lundi 21 décembre 10 h : vacances');
select pg_temp.expect(pg_temp.i(:E, '2027-01-03 23:59') @> '{"mode":"home","why":"holiday"}', 'dernier jour des vacances compris');
select pg_temp.expect(pg_temp.i(:E, '2027-01-04 07:00') @> '{"mode":"home","why":"hours"}', 'jour de la reprise 7 h : hors classe par les horaires');
select pg_temp.expect(pg_temp.i(:E, '2027-01-04 10:00') @> '{"mode":"class","why":"ok"}', 'jour de la reprise 10 h : les horaires reprennent seuls');
-- heure d'été : mêmes heures à l'horloge de Paris
select pg_temp.expect(pg_temp.i(:E, '2027-06-07 08:31') @> '{"mode":"class"}' and pg_temp.i(:E, '2027-06-07 16:31') @> '{"mode":"home"}', 'juin (heure d''été) : mêmes horaires à l''heure de Paris');
-- prochain changement
select pg_temp.expect(pg_temp.nx(:E, '2026-12-07 10:00') = '2026-12-07 11:30', 'prochain changement, lundi 10 h : 11 h 30');
select pg_temp.expect(pg_temp.nx(:E, '2026-12-07 12:00') = '2026-12-07 13:30', 'prochain changement, lundi midi : 13 h 30');
select pg_temp.expect(pg_temp.nx(:E, '2026-12-08 17:00') = '2026-12-10 08:30', 'prochain changement, mardi soir : jeudi 8 h 30 (mercredi sans classe)');
select pg_temp.expect(pg_temp.nx(:E, '2026-12-12 10:00') = '2026-12-14 08:30', 'prochain changement, samedi : lundi 8 h 30');
select pg_temp.expect(pg_temp.nx(:E, '2026-12-18 17:00') = '2027-01-04 08:30', 'prochain changement, veille des vacances : la reprise');
select pg_temp.expect(pg_temp.nx(:E, '2026-12-25 10:00') = '2027-01-04 08:30', 'prochain changement, pendant les vacances : la reprise');

-- 4. Deux classes indépendantes : F reste historique, puis reçoit d'autres horaires ; G n'est jamais réglée
select pg_temp.expect(pg_temp.i(:F, '2026-12-09 10:00') @> '{"mode":"legacy"}' and pg_temp.i(:F, '2026-12-21 10:00') @> '{"mode":"legacy"}', 'classe F non réglée : historique pendant que E est hors classe');
set role authenticated;
select pg_temp.expect(public.teacher_class_mode_set(:F, '{"protection":"auto","outside":true,"schedule":{"3":[["09:00","12:00"]]}}') @> '{"set":true,"holidays":[]}', 'classe F : mercredi matin seulement, sans vacances');
reset role;
select pg_temp.expect(pg_temp.i(:F, '2026-12-09 10:00') @> '{"mode":"class"}' and pg_temp.i(:E, '2026-12-09 10:00') @> '{"mode":"home"}', 'mercredi 10 h : F en classe, E hors classe');
select pg_temp.expect(pg_temp.i(:F, '2026-12-07 10:00') @> '{"mode":"home","out":true}' and pg_temp.i(:E, '2026-12-07 10:00') @> '{"mode":"class"}', 'lundi 10 h : F hors classe, E en classe');
select pg_temp.expect(pg_temp.i(:F, '2026-12-23 10:00') @> '{"mode":"class"}' and pg_temp.i(:E, '2026-12-23 10:00') @> '{"why":"holiday"}', 'mercredi 23 décembre : vacances pour E seulement');
select pg_temp.expect(pg_temp.i(:G, '2026-12-23 22:00') @> '{"mode":"legacy"}', 'classe G jamais réglée : toujours historique');

-- 5. Exception manuelle jusqu'à la fin de la journée (heure réelle du serveur) : elle gagne sur les vacances et les horaires
set role authenticated;
select public.teacher_class_mode_set(:E, jsonb_build_object('schedule', '{}'::jsonb, 'holidays', jsonb_build_array(jsonb_build_object('from', to_char((now() at time zone 'Europe/Paris')::date - 1, 'YYYY-MM-DD'), 'to', to_char((now() at time zone 'Europe/Paris')::date + 1, 'YYYY-MM-DD'), 'label', 'Essai'))));
select pg_temp.expect(public.teacher_class_mode_get(:E)->'now' @> '{"mode":"home","why":"holiday","out":true}', 'aujourd''hui en vacances : hors classe');
select pg_temp.expect(public.teacher_class_mode_set(:E, '{"override":"class"}') @> '{"override":"class","now":{"mode":"class","why":"override"}}', 'exception « mode classe » : gagne sur les vacances');
reset role;
select pg_temp.expect((select override_until = (((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris') from public.zoo_class_mode where class_id = :E), 'exception : jusqu''à minuit, heure de Paris');
select pg_temp.expect((select public.zoo__mode_info(:E, null, override_until - interval '1 second') @> '{"mode":"class","why":"override"}' and public.zoo__mode_info(:E, null, override_until) @> '{"mode":"home","why":"holiday"}' from public.zoo_class_mode where class_id = :E), 'exception : expire à minuit, les vacances reprennent seules');
select pg_temp.expect((select public.zoo__mode_next(:E, now()) = override_until from public.zoo_class_mode where class_id = :E), 'prochain changement : la fin de l''exception');
select pg_temp.expect(public.zoo__mode_info(:F, null, now())->>'why' <> 'override', 'exception de E : sans effet sur F');
set role authenticated;
select pg_temp.expect(public.teacher_class_mode_set(:E, '{"override":null}') @> '{"override":null,"now":{"mode":"home","why":"holiday"}}', 'exception annulée : retour aux vacances');
select public.teacher_class_mode_set(:E, '{"holidays":[],"schedule":{"1":[["00:00","24:00"]],"2":[["00:00","24:00"]],"3":[["00:00","24:00"]],"4":[["00:00","24:00"]],"5":[["00:00","24:00"]],"6":[["00:00","24:00"]],"7":[["00:00","24:00"]]}}');
select pg_temp.expect(public.teacher_class_mode_get(:E) @> '{"now":{"mode":"class","why":"ok"}}' and public.teacher_class_mode_get(:E)->'next' = 'null', 'créneaux toute la semaine : mode classe, aucun changement prévu');
select pg_temp.expect(public.teacher_class_mode_set(:E, '{"override":"home"}') @> '{"override":"home","now":{"mode":"home","why":"override","out":true}}', 'exception « hors classe » : gagne sur les horaires');
reset role;

-- 6. Lecture : en hors classe, la sauvegarde ne change rien (ni officiel, ni entraînement) ; cadeaux en attente
insert into public.student_progress(student_id, teacher_id, progress, sync_version, pending_coins) values (:S5, :B, '{"coins":9,"credits":2,"listen":{"done":{"a":1}}}', 5, 10);
insert into public.lab_calc_assignments(student_id, teacher_id, activity, level) values (:S5, :B, 'addition', 'a5');
create temp table repere as select md5(concat_ws('~', progress, pending_coins, pending_credits, given_vouchers, pending_level, updated_at)) h from public.student_progress where student_id = :S5;
grant select on repere to anon;
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.student_mode(:T5) @> '{"mode":"home","why":"override","out":true}', 'élève : mode hors classe annoncé');
select pg_temp.expect(public.student_get_progress_v2(:T5) @> '{"mode":"home","version":5,"progress":{"coins":9}}', 'élève : chargement, progression officielle');
select pg_temp.expect(public.student_save_progress_v2(:T5, '{"coins":999,"credits":50,"listen":{"done":{"a":1,"b":1,"c":1}},"remed":{"done":{"x":1}}}', 5) = 6, 'sauvegarde hors classe : acceptée sans erreur');
select pg_temp.expect((select md5(concat_ws('~', (r).progress, (r).pending_coins, (r).pending_credits, (r).given_vouchers, (r).pending_level, (r).updated_at)) = (select h from repere) from pg_temp.sp(:S5) r), 'sauvegarde hors classe : progression, pièces et cadeaux inchangés');
select pg_temp.expect((select (r).practice is null and (r).practice_at is null from pg_temp.sp(:S5) r), 'sauvegarde hors classe : aucun entraînement rangé');
select pg_temp.expect((public.student_claim_coins(:T5, 6)->>'claimed')::int = 0 and (select (r).pending_coins = 10 from pg_temp.sp(:S5) r), 'cadeau de pièces : reste en attente');
select pg_temp.expect(public.student_submit_score(:T5, 'memory', 40, 6) @> '{"gain":0,"home":true,"coins":9}' and (select not ((r).progress ? 'hi') from pg_temp.sp(:S5) r), 'score de jeu : rien d''écrit');

-- 7. Calcul : en hors classe, seule la série de l'exercice donné est acceptée ; elle ne donne rien et ne le termine pas
select pg_temp.expect(public.lab_student_state(:T5) @> '{"mode":"home","wheels":0}', 'calcul : état en mode maison, aucune roue');
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'soustraction', 's5', 5, 5, '{}')$$, 'HORS_CLASSE', 'calcul : série du parcours');
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'addition', 'a10', 5, 5, '{}')$$, 'HORS_CLASSE', 'calcul : autre étape de la même activité');
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'gs', 'chiffres-1', 5, 5, '{}')$$, 'HORS_CLASSE', 'calcul : série du parcours GS');
select pg_temp.expect((select r is null or ((r).practice is null and (r).progress = '{}') from pg_temp.cp(:S5) r), 'calcul : série refusée, rien d''écrit');
select pg_temp.expect(public.lab_student_submit_round(:T5, gen_random_uuid(), 'addition', 'a5', 5, 5, '{"calcs":["2+3"]}') @> '{"inserted":true,"home":true,"coins":0,"success":true}', 'calcul : exercice donné réussi, ni pièce ni roue');
select pg_temp.expect_err($$select public.lab_student_spin_wheel(repeat('5',64))$$, 'Aucune roue', 'calcul : roue');
reset role;
select pg_temp.expect((select completed_at is null from public.lab_calc_assignments where student_id = :S5), 'calcul : l''exercice donné n''est pas consommé');
select pg_temp.expect((select coalesce(progress, '{}') = '{}' and test_coins = 0 from public.lab_calc_progress where student_id = :S5), 'calcul : progression officielle inchangée');
select pg_temp.expect((select count(*) = 1 and bool_and(practice) from public.lab_calc_rounds where student_id = :S5), 'calcul : une seule série gardée, marquée hors classe');
select pg_temp.expect((select md5(concat_ws('~', progress, pending_coins, pending_credits, given_vouchers, pending_level, updated_at)) = (select h from repere) from public.student_progress where student_id = :S5), 'après les essais du calcul : portefeuille inchangé');
-- un exercice déjà terminé n'ouvre plus rien
update public.lab_calc_assignments set completed_at = now() where student_id = :S5;
set role anon;
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'addition', 'a5', 5, 5, '{}')$$, 'HORS_CLASSE', 'calcul : exercice déjà terminé');
reset role;
update public.lab_calc_assignments set completed_at = null where student_id = :S5;

-- 8. Retour en classe : la tablette restée ouverte recharge, puis tout reprend là où c'était
set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect(public.teacher_class_mode_set(:E, '{"override":"class"}') @> '{"now":{"mode":"class"}}', 'retour en mode classe');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_err($$select public.student_save_progress_v2(repeat('5',64), '{"coins":999}', 6)$$, 'SYNC_CONFLICT', 'tablette restée ouverte : sauvegarde tardive');
select pg_temp.expect(public.student_get_progress_v2(:T5) @> '{"mode":"class","progress":{"coins":9,"credits":2,"listen":{"done":{"a":1}}}}', 'rechargement : la progression officielle est intacte');
select pg_temp.expect(public.student_save_progress_v2(:T5, '{"coins":9,"credits":2,"listen":{"done":{"a":1,"b":1}}}', 6) = 7 and (select (r).progress->'listen'->'done' ? 'b' from pg_temp.sp(:S5) r), 'en classe : la progression avance de nouveau');
select pg_temp.expect((public.student_claim_coins(:T5, 7)->>'claimed')::int = 10, 'en classe : le cadeau en attente est versé');
select pg_temp.expect(public.lab_student_state(:T5) @> '{"mode":"class","progress":{}}', 'calcul en classe : aucune trace de la série hors classe dans la progression');
select pg_temp.expect(public.lab_student_submit_round(:T5, gen_random_uuid(), 'soustraction', 's5', 5, 5, '{}') @> '{"inserted":true}', 'calcul en classe : le parcours est rouvert');
select pg_temp.expect(public.lab_student_submit_round(:T5, gen_random_uuid(), 'addition', 'a5', 5, 5, '{"calcs":["2+3"]}') @> '{"inserted":true,"success":true}' and (public.lab_student_submit_round(:T5, gen_random_uuid(), 'addition', 'a5', 5, 5, '{}')->>'home') is distinct from 'true', 'calcul en classe : l''exercice donné compte');
reset role;
select pg_temp.expect((select completed_at is not null from public.lab_calc_assignments where student_id = :S5), 'calcul en classe : l''exercice donné est terminé');

-- 9. Classe jamais réglée et Mode Maison simple (sans hors classe) : comme avant
set role anon;
select pg_temp.expect(public.lab_student_submit_round(:T7, gen_random_uuid(), 'addition', 'a5', 5, 5, '{}') @> '{"inserted":true,"success":true}' and public.student_mode(:T7) @> '{"mode":"legacy"}', 'classe G : parcours libre, mode historique');
select pg_temp.expect(public.student_save_progress_v2(:T7, '{"coins":3}', 0) >= 1 and (select (r).progress @> '{"coins":3}' from pg_temp.sp(:S7) r), 'classe G : sauvegarde officielle');
reset role; set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select public.teacher_class_mode_set(:E, '{"override":"home","outside":false}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.student_mode(:T5) @> '{"mode":"home","out":false}', 'Mode Maison simple : pas de restriction hors classe');
select pg_temp.expect((public.student_get_progress_v2(:T5)->>'version')::int = 8, 'Mode Maison simple : chargement');
select pg_temp.expect(public.student_save_progress_v2(:T5, '{"coins":999,"listen":{"done":{"z":1}}}', 8) = 9 and (select (r).practice @> '{"listen":{"done":{"z":1}}}' and not ((r).practice ? 'coins') and (r).progress->>'coins' = '19' from pg_temp.sp(:S5) r), 'Mode Maison simple : entraînement rangé à part, comme avant');
select pg_temp.expect(public.lab_student_submit_round(:T5, gen_random_uuid(), 'soustraction', 's10', 5, 5, '{}') @> '{"inserted":true,"home":true}', 'Mode Maison simple : parcours du calcul ouvert en entraînement');
reset role;
-- désactivation : retour au fonctionnement historique, réglages gardés
set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect(public.teacher_class_mode_set(:E, '{"protection":"off","outside":true}') @> '{"protection":"off","outside":true,"now":{"mode":"legacy","why":"off"}}', 'désactivation : fonctionnement historique, même avec une exception en cours');
reset role;
\o
select '=== MODE HORS CLASSE : TOUS LES CONTROLES PASSENT ===';
