-- Essai du plafond hors classe par classe (migration 20261230), après test_hors_classe_parties.sql, même base FACTICE.
-- Profils fictifs uniquement : classes H (enseignant B) et I (enseignant B), élèves P1 à P4, admin A, autre enseignant C.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''
\set H '''88888888-0000-0000-0000-000000000008'''
\set I '''99999999-0000-0000-0000-000000000009'''
\set P1 '''81000000-0000-0000-0000-000000000001'''
\set P2 '''82000000-0000-0000-0000-000000000002'''
\set P3 '''83000000-0000-0000-0000-000000000003'''
\set P4 '''84000000-0000-0000-0000-000000000004'''
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
create function pg_temp.expect_err(sql text, pat text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then
    if sqlerrm ~ pat then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end if;
    raise exception 'ECHEC : % refusé pour une autre raison (%)', label, sqlerrm; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
insert into public.teachers values ('aaaaaaaa-0000-0000-0000-000000000001','a@x.test','Admin','admin') on conflict do nothing;
insert into public.teachers values ('cccccccc-0000-0000-0000-000000000003','c@x.test','C','teacher') on conflict do nothing;
insert into public.classes values (:H, :B, 'Classe H'), (:I, :B, 'Classe I');
insert into public.students(id,teacher_id,class_id,nickname) values (:P1, :B, :H, 'P1'), (:P2, :B, :H, 'P2'), (:P3, :B, :H, 'P3'), (:P4, :B, :I, 'P4');
-- Avant la migration : état de référence de tout ce qui ne doit pas bouger
create temp table asg_avant as select * from public.zoo_out_assign;
create temp table gains_avant as select * from public.zoo_out_gains;
create temp table ost_avant as select * from public.zoo_out_students;
create temp table sp_avant as select student_id, progress, sync_version, pending_coins, pending_credits from public.student_progress;
create temp table cp_avant as select student_id, progress, test_coins, test_credits, wheels_used from public.lab_calc_progress;
create temp table la_avant as select * from public.lab_calc_assignments;
create temp table mode_avant as select * from public.zoo_class_mode;
grant select on asg_avant to authenticated;
\ir ../../supabase/migrations/20261230_hors_classe_plafond.sql
create function pg_temp.fill(p uuid, n int) returns void language plpgsql as $$
declare i int; begin for i in 1..n loop perform public.teacher_out_assign(p, 'lecture', jsonb_build_object('type','phono','sons',jsonb_build_array('s' || i || '_' || clock_timestamp()))); end loop; end $$;
create function pg_temp.n(p uuid) returns int language sql security definer as $$ select count(*)::int from public.zoo_out_assign where student_id = p and removed_at is null $$;
create function pg_temp.first(p uuid) returns uuid language sql security definer as $$ select id from public.zoo_out_assign where student_id = p and removed_at is null order by created_at, id limit 1 $$;
grant execute on function pg_temp.fill(uuid,int), pg_temp.n(uuid), pg_temp.first(uuid) to authenticated;

-- 1. Réglage absent : 10, comme avant ; vues existantes inchangées (seule la clé « max » s'ajoute)
select pg_temp.expect(not exists (select 1 from public.zoo_out_classes), 'aucune classe réglée après la migration');
set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect(public.teacher_out_max_get(:H) = '{"max":10,"set":false,"over":0}', 'classe sans réglage : 10');
select pg_temp.expect(public.teacher_out_get(:P1) @> '{"max":10,"list":[]}', 'fiche élève : plafond 10 lu au serveur');
select pg_temp.expect((select bool_and(public.teacher_out_get(s.id) ? 'max' and (public.teacher_out_get(s.id)->>'max')::int = 10) from (select distinct student_id as id from asg_avant) s), 'élèves déjà suivis : max = 10');
select pg_temp.fill(:P1, 10);
select pg_temp.expect(pg_temp.n(:P1) = 10, 'P1 : 10 exercices');
select pg_temp.expect_err($$select public.teacher_out_assign('81000000-0000-0000-0000-000000000001','lecture','{"type":"phono","sons":["x"]}')$$, '^Dix exercices hors classe au plus$', 'sans réglage : 11e refusé, message inchangé');

-- 2. Droits : propriétaire de la classe ou admin ; ni autre enseignant, ni anonyme ; valeurs 10, 15, 20 seulement
select set_config('request.jwt.claim.sub', :C, false) \gset
select pg_temp.expect_err($$select public.teacher_out_max_set('88888888-0000-0000-0000-000000000008', 20)$$, 'Accès refusé', 'autre enseignant : réglage refusé');
select pg_temp.expect_err($$select public.teacher_out_max_get('88888888-0000-0000-0000-000000000008')$$, 'Accès refusé', 'autre enseignant : lecture refusée');
select set_config('request.jwt.claim.sub', '', false) \gset
select pg_temp.expect_err($$select public.teacher_out_max_set('88888888-0000-0000-0000-000000000008', 20)$$, 'Accès refusé', 'sans compte : refusé');
reset role; set role anon;
select pg_temp.expect_err($$select public.teacher_out_max_set('88888888-0000-0000-0000-000000000008', 20)$$, 'permission', 'rôle anonyme : refusé');
select pg_temp.expect_err($$select public.teacher_out_max_get('88888888-0000-0000-0000-000000000008')$$, 'permission', 'rôle anonyme : lecture refusée');
reset role; set role authenticated;
select pg_temp.expect_err($$select public.zoo__out_max('81000000-0000-0000-0000-000000000001')$$, 'permission', 'fonction interne non appelable');
select pg_temp.expect_err($$select * from public.zoo_out_classes$$, 'permission', 'table du réglage non lisible directement');
select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect_err($$select public.teacher_out_max_set('88888888-0000-0000-0000-000000000008', 12)$$, 'Réglage inconnu', 'valeur 12 refusée');
select pg_temp.expect_err($$select public.teacher_out_max_set('88888888-0000-0000-0000-000000000008', 0)$$, 'Réglage inconnu', 'valeur 0 refusée');
select pg_temp.expect_err($$select public.teacher_out_max_set('88888888-0000-0000-0000-000000000008', null)$$, 'Réglage inconnu', 'valeur vide refusée');
select pg_temp.expect_err($$select public.teacher_out_max_set('00000000-0000-0000-0000-00000000dead', 15)$$, 'Accès refusé', 'classe inconnue refusée');
reset role; select pg_temp.expect(not exists (select 1 from public.zoo_out_classes), 'refus : rien écrit'); set role authenticated;

-- 3. 15 puis 20 : la limite suit la classe, pour toutes les attributions
select pg_temp.expect(public.teacher_out_max_set(:H, 15) = '{"max":15,"set":true,"over":0}', 'classe H : 15');
select pg_temp.expect(public.teacher_out_get(:P1) @> '{"max":15}' and public.teacher_out_get(:P4) @> '{"max":10}', 'P1 (H) : 15 ; P4 (I) : toujours 10');
select pg_temp.fill(:P1, 5);
select pg_temp.expect(pg_temp.n(:P1) = 15, 'P1 : 15 exercices');
select pg_temp.expect_err($$select public.teacher_out_assign('81000000-0000-0000-0000-000000000001','calcul','{"activity":"addition","level":"a5"}')$$, '^Quinze exercices hors classe au plus$', 'plafond 15 : 16e refusé (calcul aussi)');
select set_config('request.jwt.claim.sub', :A, false) \gset
select pg_temp.expect(public.teacher_out_max_set(:H, 20) @> '{"max":20}', 'admin : passe H à 20');
select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.fill(:P1, 5);
select pg_temp.expect(pg_temp.n(:P1) = 20, 'P1 : 20 exercices');
select pg_temp.expect_err($$select public.teacher_out_assign('81000000-0000-0000-0000-000000000001','lecture','{"type":"phono","sons":["y"]}')$$, '^Vingt exercices hors classe au plus$', 'plafond 20 : 21e refusé');
select pg_temp.fill(:P2, 12);
select pg_temp.expect(pg_temp.n(:P2) = 12, 'P2 : 12 exercices (sous 20)');

-- 4. Baisse à 10 : rien n'est effacé, les ajouts sont bloqués jusqu'à repasser sous la limite
reset role; create temp table h_avant as select * from public.zoo_out_assign where student_id in (:P1, :P2); set role authenticated;
select pg_temp.expect(public.teacher_out_max_set(:H, 10) = '{"max":10,"set":true,"over":2}', 'baisse à 10 : 2 élèves au-dessus, signalés');
reset role; select pg_temp.expect(pg_temp.n(:P1) = 20 and pg_temp.n(:P2) = 12 and not exists (select * from h_avant except select * from public.zoo_out_assign), 'baisse : aucun exercice retiré ni modifié'); set role authenticated;
select pg_temp.expect(jsonb_array_length(public.teacher_out_get(:P1)->'list') = 20 and public.teacher_out_get(:P1) @> '{"max":10}', 'fiche : 20 affichés, plafond 10');
select pg_temp.expect_err($$select public.teacher_out_assign('82000000-0000-0000-0000-000000000002','lecture','{"type":"phono","sons":["z"]}')$$, '^Dix exercices', 'P2 (12) : ajout bloqué');
select public.teacher_out_remove(pg_temp.first(:P2)) \gset
select pg_temp.expect(pg_temp.n(:P2) = 11, 'P2 : un retiré, 11 (toujours au-dessus)');
select pg_temp.expect_err($$select public.teacher_out_assign('82000000-0000-0000-0000-000000000002','lecture','{"type":"phono","sons":["z"]}')$$, '^Dix exercices', 'P2 (11) : toujours bloqué');
select public.teacher_out_remove(pg_temp.first(:P2)) \gset
select public.teacher_out_remove(pg_temp.first(:P2)) \gset
select pg_temp.expect(jsonb_array_length(public.teacher_out_assign(:P2,'lecture','{"type":"phono","sons":["z"]}')->'list') = 10, 'P2 repassé à 9 : un ajout permis (10)');
select pg_temp.expect_err($$select public.teacher_out_assign('82000000-0000-0000-0000-000000000002','lecture','{"type":"phono","sons":["w"]}')$$, '^Dix exercices', 'P2 à 10 : bloqué');
select pg_temp.expect(public.teacher_out_max_get(:H) @> '{"over":1}', 'H : 1 élève encore au-dessus (P1)');
reset role; select pg_temp.expect((select count(*) from public.zoo_out_assign where student_id = :P2 and removed_at is not null) = 3, 'retraits : historique gardé'); set role authenticated;

-- 5. Remonter à 15 : les places reviennent, rien d'autre
select pg_temp.expect(public.teacher_out_max_set(:H, 15) @> '{"max":15,"over":1}', 'H remonte à 15');
select pg_temp.expect(jsonb_array_length(public.teacher_out_assign(:P2,'calcul','{"activity":"addition","level":"a10"}')->'list') = 11, 'P2 : 11e permis à 15');

-- 6. Le plafond suit la classe actuelle de l'élève
reset role; update public.students set class_id = :I where id = :P3; set role authenticated;
select pg_temp.expect(public.teacher_out_get(:P3) @> '{"max":10}', 'P3 changé de classe : plafond de sa nouvelle classe (10)');
reset role; update public.students set class_id = :H where id = :P3; set role authenticated;

-- 7. Rien d'autre ne change
reset role;
select pg_temp.expect(not exists (select * from asg_avant except select * from public.zoo_out_assign), 'exercices des autres élèves inchangés');
select pg_temp.expect(not exists (select * from gains_avant except select * from public.zoo_out_gains) and (select count(*) from public.zoo_out_gains) = (select count(*) from gains_avant), 'autocollants et parties inchangés');
select pg_temp.expect(not exists (select * from ost_avant except select * from public.zoo_out_students) and (select count(*) from public.zoo_out_students) = (select count(*) from ost_avant), 'case des récompenses et nombre de parties inchangés');
select pg_temp.expect((select count(*) from public.student_progress p join sp_avant a using (student_id) where p.progress = a.progress and p.sync_version = a.sync_version and p.pending_coins is not distinct from a.pending_coins and p.pending_credits is not distinct from a.pending_credits) = (select count(*) from sp_avant), 'Lecture : progression, pièces, parties de classe inchangées');
select pg_temp.expect((select count(*) from public.lab_calc_progress p join cp_avant a using (student_id) where p.progress = a.progress and p.test_coins = a.test_coins and p.test_credits = a.test_credits and p.wheels_used = a.wheels_used) = (select count(*) from cp_avant), 'Calcul : progression, pièces, roues inchangées');
select pg_temp.expect(not exists (select * from public.lab_calc_assignments except select * from la_avant) and (select count(*) from public.lab_calc_assignments) = (select count(*) from la_avant), 'exercices donnés en classe inchangés');
select pg_temp.expect(not exists (select * from public.zoo_class_mode except select * from mode_avant) and (select count(*) from public.zoo_class_mode) = (select count(*) from mode_avant), 'réglages du mode hors classe inchangés');
\o
select '=== PLAFOND HORS CLASSE : TOUS LES CONTROLES PASSENT ===';
