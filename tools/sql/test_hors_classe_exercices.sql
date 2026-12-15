-- Essai des exercices et récompenses hors classe (migration 20261227), après test_mode_hors_classe.sql, même base FACTICE.
-- Deux élèves fictifs : S5 (classe E, case décochée par l'enseignant, puis recochée) et S6 (classe F, aucun choix = case cochée).
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
insert into public.student_sessions select encode(extensions.digest(repeat('6',64),'sha256'),'hex'), '56000000-0000-0000-0000-000000000006', now()+interval '1 day';
\ir ../../supabase/migrations/20261227_hors_classe_exercices.sql
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''
\set E '''55555555-0000-0000-0000-000000000005'''
\set F '''66666666-0000-0000-0000-000000000006'''
\set S5 '''55000000-0000-0000-0000-000000000005'''
\set S6 '''56000000-0000-0000-0000-000000000006'''
\set T5 'repeat(''5'',64)'
\set T6 'repeat(''6'',64)'
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
create function pg_temp.expect_err(sql text, pat text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then
    if sqlerrm ~ pat then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end if;
    raise exception 'ECHEC : % refusé pour une autre raison (%)', label, sqlerrm; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
create function pg_temp.asg(p uuid, n int) returns uuid language sql security definer as $$ select id from public.zoo_out_assign where student_id = p order by created_at, id offset n limit 1 $$;
create function pg_temp.arow(p uuid) returns public.zoo_out_assign language sql security definer as $$ select * from public.zoo_out_assign where id = p $$;
create function pg_temp.ngain(p uuid) returns int language sql security definer as $$ select count(*)::int from public.zoo_out_gains where student_id = p $$;
create function pg_temp.lasg(p uuid) returns public.lab_calc_assignments language sql security definer as $$ select * from public.lab_calc_assignments where student_id = p $$;
create function pg_temp.age(p uuid) returns void language sql security definer as $$ update public.zoo_out_assign set last_done_at = last_done_at - interval '1 minute' where id = p $$;
grant execute on function pg_temp.asg(uuid,int), pg_temp.arow(uuid), pg_temp.ngain(uuid), pg_temp.lasg(uuid), pg_temp.age(uuid) to anon, authenticated;

-- 1. Rien pour personne au départ ; droits
select pg_temp.expect((select count(*) from public.zoo_out_assign) = 0 and (select count(*) from public.zoo_out_students) = 0, 'migration : aucune attribution, aucune case cochée');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_err($$select public.teacher_out_assign('55000000-0000-0000-0000-000000000005','lecture','{"type":"phono","sons":["m"]}')$$, 'Accès refusé|permission', 'anonyme : attribution');
reset role; set role authenticated; select set_config('request.jwt.claim.sub', :C, false) \gset
select pg_temp.expect_err($$select public.teacher_out_assign('55000000-0000-0000-0000-000000000005','lecture','{"type":"phono","sons":["m"]}')$$, 'Accès refusé', 'autre enseignant : attribution');
select pg_temp.expect_err($$select public.teacher_out_rewards('55000000-0000-0000-0000-000000000005', true)$$, 'Accès refusé', 'autre enseignant : case récompenses');
select pg_temp.expect_err($$select public.teacher_out_get('55000000-0000-0000-0000-000000000005')$$, 'Accès refusé', 'autre enseignant : lecture');
select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect_err($$select public.teacher_out_assign('55000000-0000-0000-0000-000000000005','jeux','{"type":"phono"}')$$, 'Matière', 'matière inconnue');
select pg_temp.expect_err($$select public.teacher_out_assign('55000000-0000-0000-0000-000000000005','calcul','{"activity":"addition"}')$$, 'incorrect', 'calcul sans étape');
select pg_temp.expect(public.teacher_out_get(:S5) = '{"rewards":true,"list":[],"stickers":[],"credits":0}', 'élève sans choix enregistré : case cochée par défaut');
select pg_temp.expect(public.teacher_out_rewards(:S5, false) @> '{"rewards":false}', 'S5 : case décochée par l''enseignant');
select pg_temp.expect(public.teacher_out_get(:S5) @> '{"rewards":false}' and public.teacher_out_get(:S6) @> '{"rewards":true}', 'S5 décoché : gardé ; S6 sans choix : coché');

-- 2. Attributions : hors classe à part de la classe
select pg_temp.expect(jsonb_array_length(public.teacher_out_assign(:S5,'lecture','{"type":"phono","sons":["m"]}')->'list') = 1, 'S5 : exercice de lecture hors classe');
select pg_temp.expect(jsonb_array_length(public.teacher_out_assign(:S5,'calcul','{"activity":"addition","level":"a10"}')->'list') = 2, 'S5 : exercice de calcul hors classe');
select pg_temp.expect(jsonb_array_length(public.teacher_out_assign(:S6,'calcul','{"activity":"addition","level":"a5"}')->'list') = 1, 'S6 : exercice de calcul hors classe');
select public.teacher_out_assign(:S5,'lecture','{"type":"listen","sons":["m"]}') \gset
select public.teacher_out_assign(:S5,'lecture','{"type":"write","sons":["m"]}') \gset
reset role; update public.lab_calc_assignments set activity = 'soustraction', level = 's5', completed_at = null, assigned_at = clock_timestamp() where student_id = :S5;
set role authenticated;
select pg_temp.expect((pg_temp.lasg(:S5)).level = 's5' and (pg_temp.lasg(:S5)).completed_at is null, 'S5 : un exercice donné EN CLASSE en calcul, à part');
-- les deux classes passent hors classe (exception du jour)
select public.teacher_class_mode_set(:E, '{"protection":"auto","outside":true,"holidays":[],"override":"home"}') \gset
select public.teacher_class_mode_set(:F, '{"protection":"auto","outside":true,"holidays":[],"override":"home"}') \gset
reset role;
create temp table sp_avant as select progress, sync_version, pending_coins, pending_credits from public.student_progress where student_id = :S5;
create temp table cp_avant as select progress, test_coins, test_credits, wheels_used from public.lab_calc_progress where student_id = :S5;
grant select on sp_avant, cp_avant to anon, authenticated;

-- 3. Élève hors classe : seulement les exercices attribués hors classe
set role anon;
select pg_temp.expect(public.student_out_state(:T5) @> '{"out":true,"rewards":false,"credits":0,"stickers":[]}' and jsonb_array_length(public.student_out_state(:T5)->'list') = 4
  and not public.student_out_state(:T5)->'list' @> '[{"done":true}]', 'S5 : 4 exercices hors classe, aucun fait');
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'soustraction', 's5', 5, 5, '{}')$$, 'HORS_CLASSE', 'calcul : l''exercice donné EN CLASSE n''est pas jouable hors classe');
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'addition', 'a5', 5, 5, '{}')$$, 'HORS_CLASSE', 'calcul : série du parcours');
select pg_temp.expect(public.lab_student_submit_round(:T5, gen_random_uuid(), 'addition', 'a10', 2, 5, '{}') @> '{"inserted":true,"home":true,"coins":0}', 'calcul : exercice hors classe accepté, avec des erreurs, sans pièce');
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('6',64), gen_random_uuid(), 'addition', 'a10', 5, 5, '{}')$$, 'HORS_CLASSE', 'S6 : l''exercice de S5 n''est pas le sien');

-- 4. « Fait hors classe » sans récompense (case décochée), quel que soit le score
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 1), '{"ok":false,"good":2,"total":5}') @> '{"done":true,"first":true,"gain":false,"credits":0}', 'S5 calcul : fait hors classe avec des erreurs, aucun gain (case décochée)');
select pg_temp.expect((pg_temp.arow(pg_temp.asg(:S5, 1))).done_count = 1 and (pg_temp.arow(pg_temp.asg(:S5, 1))).done_at is not null and pg_temp.ngain(:S5) = 0, 'S5 : statut enregistré pour l''enseignant');
select pg_temp.expect_err($$select public.student_out_done(repeat('6',64), pg_temp.asg('55000000-0000-0000-0000-000000000005', 0), null)$$, 'inconnu', 'S6 : ne peut pas déclarer l''exercice de S5');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"off"}', 'S5 : pas de jeu hors classe, case décochée');

-- 5. Case cochée : pas de gain rétroactif, puis exactement un autocollant et une partie au premier achèvement
reset role; set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect(public.teacher_out_rewards(:S5, true) @> '{"rewards":true,"stickers":[],"credits":0}' and public.teacher_out_get(:S5)->'list' @> '[{"done_count":1}]', 'case cochée : rien de rétroactif, statut visible');
reset role; select pg_temp.age(pg_temp.asg(:S5, 1)); set role anon;
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 1), null) @> '{"first":false,"gain":false,"credits":0}' and (pg_temp.arow(pg_temp.asg(:S5, 1))).done_count = 2, 'exercice déjà fait avant la case : refait = compté, toujours sans gain');
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 0), '{"ok":false}') @> '{"first":true,"gain":true,"sticker":0,"credits":1}', 'S5 lecture : premier achèvement (avec erreurs) = 1 autocollant + 1 partie');
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 0), '{"ok":true}') @> '{"first":false,"gain":false,"credits":1}' and (pg_temp.arow(pg_temp.asg(:S5, 0))).done_count = 1, 'double envoi immédiat : ni second gain ni second comptage');
reset role; select pg_temp.age(pg_temp.asg(:S5, 0)); set role anon;
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 0), '{"ok":true}') @> '{"gain":false,"credits":1}' and (pg_temp.arow(pg_temp.asg(:S5, 0))).done_count = 2 and pg_temp.ngain(:S5) = 1, 'répétition : comptée, aucun second gain');
select pg_temp.expect(public.student_out_state(:T5) @> '{"rewards":true,"stickers":[0],"credits":1}', 'S5 : 1 autocollant, 1 partie gardée');

-- 6. La partie : consommée une seule fois
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":true,"credits":0}', 'S5 : joue sa partie');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"none"}', 'S5 : pas de seconde partie');
select pg_temp.expect(public.student_out_state(:T5) @> '{"stickers":[0],"credits":0}', 'S5 : autocollant gardé après la partie');

-- 7. S6, aucun choix enregistré : récompenses actives ; indépendant de S5
select pg_temp.expect(public.lab_student_submit_round(:T6, gen_random_uuid(), 'addition', 'a5', 5, 5, '{}') @> '{"inserted":true,"home":true,"coins":0}', 'S6 calcul : exercice hors classe accepté');
select pg_temp.expect(public.student_out_done(:T6, pg_temp.asg(:S6, 0), '{"ok":true}') @> '{"done":true,"first":true,"gain":true,"sticker":0,"credits":1}' and pg_temp.ngain(:S6) = 1, 'S6 (sans choix) : fait hors classe, 1 autocollant + 1 partie');
select pg_temp.expect(public.student_out_state(:T6) @> '{"rewards":true,"stickers":[0],"credits":1}' and public.student_out_state(:T5) @> '{"stickers":[0],"credits":0}', 'S6 garde sa partie ; les gains de S5 ne bougent pas');
select pg_temp.expect(public.student_out_play(:T6) = '{"ok":true,"credits":0}' and public.student_out_play(:T6) = '{"ok":false,"reason":"none"}', 'S6 : joue sa partie une seule fois');

-- 8. Décocher : coupe les nouveaux gains et le jeu, sans rien effacer
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 2), null) @> '{"gain":true,"sticker":1,"credits":1}', 'S5 : deuxième exercice = deuxième autocollant');
reset role; set role authenticated;
select pg_temp.expect(public.teacher_out_rewards(:S5, false) @> '{"rewards":false,"stickers":[0,1],"credits":1}', 'case décochée : gains passés gardés');
reset role; set role anon;
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"off"}', 'case décochée : partie gardée non jouable');
select pg_temp.expect(public.student_out_done(:T5, pg_temp.asg(:S5, 3), null) @> '{"done":true,"first":true,"gain":false,"credits":1}', 'case décochée : nouvel exercice fait, sans gain');
reset role; set role authenticated;
select pg_temp.expect(public.teacher_out_rewards(:S5, true) @> '{"rewards":true,"stickers":[0,1],"credits":1}', 'case recochée : rien de rétroactif pour l''exercice fait entre-temps');
reset role; set role anon;
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":true,"credits":0}', 'case recochée : la partie gardée est jouable');

-- 9. Rien de la classe n'a bougé
reset role;
select pg_temp.expect((select count(*) from public.student_progress p, sp_avant a where p.student_id = :S5 and p.progress = a.progress and p.sync_version = a.sync_version
  and p.pending_coins is not distinct from a.pending_coins and p.pending_credits is not distinct from a.pending_credits) = 1, 'S5 Lecture : pièces, parties, progression et cadeaux en attente inchangés');
select pg_temp.expect((select count(*) from public.lab_calc_progress p, cp_avant a where p.student_id = :S5 and p.progress - 'practice' = a.progress - 'practice' and p.test_coins = a.test_coins and p.test_credits = a.test_credits and p.wheels_used = a.wheels_used) = 1, 'S5 Calcul : progression, pièces et roues de classe inchangées');
select pg_temp.expect((pg_temp.lasg(:S5)).completed_at is null, 'S5 : l''exercice donné en classe n''est pas consommé');

-- 10. Retrait et retour en classe
set role authenticated;
select pg_temp.expect(jsonb_array_length(public.teacher_out_remove(pg_temp.asg(:S5, 1))->'list') = 3, 'retrait de l''exercice de calcul hors classe');
reset role; set role anon;
select pg_temp.expect_err($$select public.lab_student_submit_round(repeat('5',64), gen_random_uuid(), 'addition', 'a10', 5, 5, '{}')$$, 'HORS_CLASSE', 'exercice retiré : plus jouable');
select pg_temp.expect_err($$select public.student_out_done(repeat('5',64), pg_temp.asg('55000000-0000-0000-0000-000000000005', 1), null)$$, 'inconnu', 'exercice retiré : plus déclarable');
reset role; set role authenticated;
select public.teacher_class_mode_set(:E, '{"override":"class"}') \gset
select pg_temp.expect(public.teacher_out_get(:S5)->'list' @> '[{"done_count":2}]' and public.teacher_out_get(:S5) @> '{"stickers":[0,1]}', 'en classe : l''enseignant voit toujours « fait hors classe »');
reset role; set role anon;
select pg_temp.expect(public.student_out_state(:T5) @> '{"out":false}', 'S5 en classe : plus hors classe');
select pg_temp.expect_err($$select public.student_out_done(repeat('5',64), pg_temp.asg('55000000-0000-0000-0000-000000000005', 0), null)$$, 'EN_CLASSE', 'en classe : rien à déclarer hors classe');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"class"}', 'en classe : pas de jeu hors classe');
select pg_temp.expect(public.lab_student_submit_round(:T5, gen_random_uuid(), 'soustraction', 's5', 5, 5, '{}') @> '{"inserted":true,"success":true}', 'en classe : l''exercice donné en classe se fait normalement');
reset role;
select pg_temp.expect((pg_temp.lasg(:S5)).completed_at is not null, 'en classe : et il est terminé en classe');
select pg_temp.expect(public.student_out_state(:T6) @> '{"out":true}', 'classe F : toujours hors classe, indépendante');
set role authenticated;
select public.teacher_class_mode_set(:E, '{"protection":"off"}') \gset
select public.teacher_class_mode_set(:F, '{"protection":"off"}') \gset
-- 9. Limite : dix exercices hors classe en cours par élève, lecture et calcul réunis ; un dépassement déjà présent n'est pas effacé
do $$ declare n int; begin
  n := jsonb_array_length(public.teacher_out_get('56000000-0000-0000-0000-000000000006')->'list');
  while n < 10 loop
    perform public.teacher_out_assign('56000000-0000-0000-0000-000000000006', case when n % 2 = 0 then 'lecture' else 'calcul' end, case when n % 2 = 0 then jsonb_build_object('type','phono','sons',jsonb_build_array('m')) else jsonb_build_object('activity','addition','level','a5') end);
    n := n + 1;
  end loop;
end $$;
select pg_temp.expect(jsonb_array_length(public.teacher_out_get(:S6)->'list') = 10, 'S6 : dix exercices hors classe, lecture et calcul mélangés');
select pg_temp.expect_err($$select public.teacher_out_assign('56000000-0000-0000-0000-000000000006','lecture','{"type":"compr","sons":["m"]}')$$, 'Dix', 'onzième exercice (lecture) refusé');
select pg_temp.expect_err($$select public.teacher_out_assign('56000000-0000-0000-0000-000000000006','calcul','{"activity":"addition","level":"a10"}')$$, 'Dix', 'onzième exercice (calcul) refusé : la limite est commune aux deux matières');
reset role;
insert into public.zoo_out_assign(student_id, teacher_id, subject, spec) select '56000000-0000-0000-0000-000000000006', teacher_id, 'lecture', '{"type":"write","sons":["m"]}' from public.zoo_out_assign where student_id = '56000000-0000-0000-0000-000000000006' limit 1;
set role authenticated;
select pg_temp.expect(jsonb_array_length(public.teacher_out_get(:S6)->'list') = 11, 'dépassement déjà présent (11) : tout reste listé, rien n''est effacé');
select pg_temp.expect_err($$select public.teacher_out_assign('56000000-0000-0000-0000-000000000006','lecture','{"type":"compr","sons":["m"]}')$$, 'Dix', 'à 11 : ajout toujours refusé');
select pg_temp.expect(jsonb_array_length(public.teacher_out_get(:S6)->'list') = 11, 'à 11 : le refus n''a rien retiré');
select pg_temp.expect(jsonb_array_length(public.student_out_state(:T6)->'list') = 11, 'élève : ses 11 exercices lui sont tous proposés');
reset role;
\o
select '=== EXERCICES HORS CLASSE : TOUS LES CONTROLES PASSENT ===';
