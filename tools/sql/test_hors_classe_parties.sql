-- Essai de « Parties gagnées par exercice réussi » (migration 20261228), après test_hors_classe_exercices.sql, même base FACTICE.
-- Élèves fictifs S5 (classe E) et S6 (classe F), déjà passés par les essais 20261227 (autocollants gagnés, parties jouées).
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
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
create temp table avant_gains as select assign_id, sticker, played_at from public.zoo_out_gains;
create temp table sp_avant as select student_id, progress, sync_version, pending_coins, pending_credits from public.student_progress;
create temp table cp_avant as select student_id, progress, test_coins, test_credits, wheels_used from public.lab_calc_progress;
create temp table la_avant as select * from public.lab_calc_assignments;
\ir ../../supabase/migrations/20261228_hors_classe_parties.sql
create function pg_temp.last(p uuid) returns uuid language sql security definer as $$ select id from public.zoo_out_assign where student_id = p and removed_at is null order by created_at desc, id desc limit 1 $$;
create function pg_temp.undone(p uuid) returns uuid language sql security definer as $$ select id from public.zoo_out_assign where student_id = p and removed_at is null and done_at is null order by created_at, id limit 1 $$;
create function pg_temp.age(p uuid) returns void language sql security definer as $$ update public.zoo_out_assign set last_done_at = last_done_at - interval '1 minute' where id = p $$;
grant execute on function pg_temp.last(uuid), pg_temp.undone(uuid), pg_temp.age(uuid) to anon, authenticated;

-- 1. Compatibilité : rien ne bouge pour les profils et gains existants
select pg_temp.expect((select count(*) from public.zoo_out_gains g join avant_gains a using (assign_id) where g.sticker = a.sticker and g.played_at is not distinct from a.played_at and g.games = 1 and g.played = case when a.played_at is null then 0 else 1 end) = (select count(*) from avant_gains) and (select count(*) from avant_gains) > 0, 'gains existants : 1 partie chacun, parties jouées reconnues');
set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect(public.teacher_out_get(:S5) @> '{"games":1,"credits":0}' and public.teacher_out_get(:S6) @> '{"games":1,"credits":0}', 'défaut : 1 partie par exercice (avec ou sans réglage enregistré)');

-- 2. Droits : mêmes que la case « Récompenses hors classe »
select set_config('request.jwt.claim.sub', :C, false) \gset
select pg_temp.expect_err($$select public.teacher_out_games('55000000-0000-0000-0000-000000000005', 3)$$, 'Accès refusé', 'autre enseignant : nombre de parties');
reset role; set role anon;
select pg_temp.expect_err($$select public.teacher_out_games('55000000-0000-0000-0000-000000000005', 3)$$, 'Accès refusé|permission', 'anonyme : nombre de parties');
reset role; set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect_err($$select public.teacher_out_games('55000000-0000-0000-0000-000000000005', 0)$$, 'Réglage', 'valeur 0 refusée');
select pg_temp.expect_err($$select public.teacher_out_games('55000000-0000-0000-0000-000000000005', 4)$$, 'Réglage', 'valeur 4 refusée');
select pg_temp.expect_err($$select public.teacher_out_games('55000000-0000-0000-0000-000000000005', null)$$, 'Réglage', 'valeur vide refusée');

-- 3. Réglage individuel, gardé quand la case est décochée puis recochée
select pg_temp.expect(public.teacher_out_games(:S5, 3) @> '{"games":3,"rewards":true}', 'S5 : 3 parties par exercice');
select pg_temp.expect(public.teacher_out_get(:S6) @> '{"games":1}', 'S6 : toujours 1 (profils distincts)');
select pg_temp.expect(public.teacher_out_rewards(:S5, false) @> '{"games":3,"rewards":false}', 'case décochée : 3 gardé');
select pg_temp.expect(public.teacher_out_get(:S5) @> '{"games":3,"rewards":false}', 'relu : 3 gardé, case décochée');
select pg_temp.expect(public.teacher_out_rewards(:S5, true) @> '{"games":3,"rewards":true}', 'case recochée : 3 retrouvé');
select pg_temp.expect(public.teacher_out_games(:S5, 3) @> '{"games":3,"rewards":true}', 'choix du nombre : ne recoche ni ne décoche la case');
select public.teacher_class_mode_set(:E, '{"protection":"auto","outside":true,"holidays":[],"override":"home"}') \gset
select public.teacher_class_mode_set(:F, '{"protection":"auto","outside":true,"holidays":[],"override":"home"}') \gset
select public.teacher_out_assign(:S5, 'lecture', '{"type":"compr","sons":["m"]}') \gset
reset role;

-- 4. Premier achèvement : 3 parties + 1 autocollant ; pas de cumul ensuite
set role anon;
select pg_temp.expect(public.student_out_done(:T5, pg_temp.last(:S5), '{"ok":true}') @> '{"first":true,"gain":true,"parties":3,"sticker":2,"credits":3}', 'S5 : premier exercice réussi = 3 parties + 1 autocollant');
select pg_temp.expect(public.student_out_done(:T5, pg_temp.last(:S5), '{"ok":true}') @> '{"first":false,"gain":false,"credits":3}', 'double envoi : rien de plus');
reset role; select pg_temp.age(pg_temp.last(:S5)); set role anon;
select pg_temp.expect(public.student_out_done(:T5, pg_temp.last(:S5), '{"ok":true}') @> '{"first":false,"gain":false,"credits":3}', 'refaire (nouvelle tentative) : rien de plus');
select pg_temp.expect(public.student_out_state(:T5) @> '{"credits":3,"stickers":[0,1,2]}', 'rechargement : toujours 3 parties, un seul nouvel autocollant');
-- 5. Jouer à hauteur du solde
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":true,"credits":2}', 'partie 1 sur 3');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":true,"credits":1}', 'partie 2 sur 3');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":true,"credits":0}', 'partie 3 sur 3');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"none"}', 'pas de 4e partie');
reset role;
select pg_temp.expect((select played = 3 and played_at is not null from public.zoo_out_gains where assign_id = pg_temp.last(:S5)), 'gain épuisé : 3 jouées, date de fin posée');

-- 6. Pas de rétroactivité : changer le nombre ne touche pas un gain déjà accordé
set role authenticated;
select pg_temp.expect(public.teacher_out_games(:S5, 2) @> '{"games":2}', 'S5 : passe à 2');
select public.teacher_out_assign(:S5, 'lecture', '{"type":"phono","sons":["l"]}') \gset
reset role; set role anon;
select pg_temp.expect(public.student_out_done(:T5, pg_temp.last(:S5), null) @> '{"gain":true,"parties":2,"credits":2}', 'S5 : exercice suivant = 2 parties');
reset role; set role authenticated;
select pg_temp.expect(public.teacher_out_games(:S5, 1) @> '{"games":1,"credits":2}', 'passer à 1 : les 2 parties gagnées restent');
select pg_temp.expect(public.teacher_out_games(:S5, 3) @> '{"games":3,"credits":2}', 'passer à 3 : rien de rétroactif');
reset role;

-- 7. Case décochée : aucun gain ; recochée : rien pour le passé
set role authenticated;
select public.teacher_out_rewards(:S5, false) \gset
select public.teacher_out_assign(:S5, 'lecture', '{"type":"write","sons":["l"]}') \gset
reset role; set role anon;
select pg_temp.expect(public.student_out_done(:T5, pg_temp.last(:S5), null) @> '{"first":true,"gain":false,"credits":2}', 'case décochée : exercice fait, aucune partie ni autocollant');
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"off"}', 'case décochée : parties gardées non jouables');
reset role; set role authenticated;
select pg_temp.expect(public.teacher_out_rewards(:S5, true) @> '{"rewards":true,"games":3,"credits":2,"stickers":[0,1,2,3]}', 'case recochée : 3 retrouvé, rien de rétroactif');
reset role; set role anon;
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":true,"credits":1}' and public.student_out_play(:T5) = '{"ok":true,"credits":0}' and public.student_out_play(:T5) = '{"ok":false,"reason":"none"}', 'S5 joue ses 2 parties, pas une de plus');
reset role;

-- 8. Même exercice donné à deux élèves aux réglages différents
set role authenticated;
select public.teacher_out_games(:S5, 2) \gset
select public.teacher_out_assign(:S5, 'calcul', '{"activity":"addition","level":"a5"}') \gset
reset role; set role anon;
select pg_temp.expect(public.student_out_done(:T6, pg_temp.undone(:S6), null) @> '{"first":true,"gain":true,"parties":1,"credits":1}', 'S6 (réglage 1) : 1 partie');
select pg_temp.expect(public.student_out_done(:T5, pg_temp.last(:S5), null) @> '{"first":true,"gain":true,"parties":2,"credits":2}', 'S5 (réglage 2), même type d''exercice : 2 parties');
select pg_temp.expect(public.student_out_play(:T6) = '{"ok":true,"credits":0}' and public.student_out_state(:T5) @> '{"credits":2}', 'S6 joue : les parties de S5 ne bougent pas');
reset role;

-- 9. Rien d'autre ne change ; en classe, pas de jeu hors classe
select pg_temp.expect((select count(*) from public.student_progress p join sp_avant a using (student_id) where p.progress = a.progress and p.sync_version = a.sync_version and p.pending_coins is not distinct from a.pending_coins and p.pending_credits is not distinct from a.pending_credits) = (select count(*) from sp_avant), 'Lecture : progression, pièces, parties de classe inchangées');
select pg_temp.expect((select count(*) from public.lab_calc_progress p join cp_avant a using (student_id) where p.progress = a.progress and p.test_coins = a.test_coins and p.test_credits = a.test_credits and p.wheels_used = a.wheels_used) = (select count(*) from cp_avant), 'Calcul : progression, pièces, roues inchangées');
select pg_temp.expect((select count(*) from public.lab_calc_assignments) = (select count(*) from la_avant) and not exists (select * from public.lab_calc_assignments except select * from la_avant), 'exercices donnés en classe inchangés');
set role authenticated;
select public.teacher_class_mode_set(:E, '{"override":"class"}') \gset
reset role; set role anon;
select pg_temp.expect(public.student_out_play(:T5) = '{"ok":false,"reason":"class"}', 'en classe : parties hors classe non jouables');
reset role; set role authenticated;
select public.teacher_class_mode_set(:E, '{"protection":"off"}') \gset
select public.teacher_class_mode_set(:F, '{"protection":"off"}') \gset
reset role;
\o
select '=== PARTIES HORS CLASSE : TOUS LES CONTROLES PASSENT ===';
