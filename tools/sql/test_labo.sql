-- Essai du laboratoire sur la base FACTICE (voir tools/sql/run_labo_tests.sh). Chaque contrôle affiche OK ou fait échouer le script.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
-- Comptes factices : A admin, B enseignant non autorisé (élèves S2 non autorisé, S3 autorisé nommément), C enseignant autorisé avec ses élèves (S1)
insert into public.teachers values ('aaaaaaaa-0000-0000-0000-000000000001','a@x.test','Admin','admin'),('bbbbbbbb-0000-0000-0000-000000000002','b@x.test','B','teacher'),('cccccccc-0000-0000-0000-000000000003','c@x.test','C','teacher');
insert into public.classes values ('11111111-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','Classe B'),('22222222-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000003','Classe C');
insert into public.students(id,teacher_id,class_id,nickname) values
 ('51000000-0000-0000-0000-000000000001','cccccccc-0000-0000-0000-000000000003','22222222-0000-0000-0000-000000000002','S1'),
 ('52000000-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','S2'),
 ('53000000-0000-0000-0000-000000000003','bbbbbbbb-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','S3');
insert into public.student_sessions select encode(extensions.digest(t.tok,'sha256'),'hex'), t.sid, now()+interval '1 day'
  from (values (repeat('1',64),'51000000-0000-0000-0000-000000000001'::uuid),(repeat('2',64),'52000000-0000-0000-0000-000000000002'::uuid),(repeat('3',64),'53000000-0000-0000-0000-000000000003'::uuid)) t(tok,sid);
insert into public.student_progress values ('51000000-0000-0000-0000-000000000001',null,'{"coins":7}',3,0),('52000000-0000-0000-0000-000000000002',null,'{"coins":9}',5,0);
create temp table before_hash as select md5(string_agg(t::text, '|' order by student_id)) h from public.student_progress t;
grant all on before_hash to public;
\ir ../../supabase/migrations/20261112_labo_calcul.sql
\ir ../../supabase/migrations/20261113_labo_collections.sql
\ir ../../supabase/migrations/20261114_labo_monnaie_commune.sql
\ir ../../supabase/migrations/20261115_labo_demandes.sql
\ir ../../supabase/migrations/20261116_labo_ordre_etapes.sql
\ir ../../supabase/migrations/20261117_labo_roue.sql

create function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''
create function pg_temp.as_anon() returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub','',false); end $$;

-- 1. Labo désactivé par défaut : personne n'a accès, même s'il est dans la liste
reset role; select set_config('request.jwt.claim.sub', :A, false) \gset
insert into public.lab_access(subject_kind, subject_id, scope) values ('teacher','cccccccc-0000-0000-0000-000000000003','self_and_students'),('student','53000000-0000-0000-0000-000000000003','self');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect((public.lab_my_access(repeat('1',64))->>'allowed')::boolean = false, 'labo désactivé : S1 (classe autorisée) sans accès');
select pg_temp.expect((public.lab_my_access(repeat('3',64))->>'allowed')::boolean = false, 'labo désactivé : S3 (nommé) sans accès');
select pg_temp.expect(public.lab_my_access(null)->>'allowed' = 'false', 'anonyme sans jeton : faux');
select pg_temp.expect((public.lab_my_access('zzz')->>'allowed')::boolean = false, 'jeton invalide : faux');
reset role;
-- l'admin active l'interrupteur
select set_config('request.jwt.claim.sub', :A, false) \gset
set role authenticated;
select public.lab_admin_set_enabled(true);
reset role;

-- 2. Accès direct aux tables et aux fonctions internes refusé
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_fail('select * from public.lab_calc_progress', 'anon lit lab_calc_progress');
select pg_temp.expect_fail('select * from public.lab_access', 'anon lit lab_access');
select pg_temp.expect_fail('insert into public.lab_calc_progress(student_id,test_coins) values (gen_random_uuid(),99999)', 'anon écrit des pièces');
select pg_temp.expect_fail('select public.lab__student_allowed(''51000000-0000-0000-0000-000000000001'')', 'anon appelle une fonction interne');
select pg_temp.expect_fail('select public.lab_admin_state()', 'anon appelle lab_admin_state');
select pg_temp.expect_fail('select public.lab_teacher_results()', 'anon appelle lab_teacher_results');
reset role;
select set_config('request.jwt.claim.sub', :B, false) \gset
set role authenticated;
select pg_temp.expect_fail('select * from public.lab_calc_settings', 'enseignant lit lab_calc_settings');
select pg_temp.expect_fail('select public.lab_admin_state()', 'enseignant non admin : lab_admin_state');
select pg_temp.expect_fail('select public.lab_admin_grant(''teacher'',''bbbbbbbb-0000-0000-0000-000000000002'')', 'enseignant s''autorise lui-même');
select pg_temp.expect_fail('select public.lab_admin_set_enabled(false)', 'enseignant coupe l''interrupteur');
select pg_temp.expect_fail('select public.lab_teacher_settings_get()', 'enseignant B non autorisé : réglages');
select pg_temp.expect_fail('select public.lab_teacher_results()', 'enseignant B non autorisé : résultats');
select pg_temp.expect_fail('update public.app_settings set value = ''{"enabled":false}'' where key=''lab_calcul''', 'enseignant modifie app_settings (RLS)');
select pg_temp.expect(public.lab_my_access()->>'allowed' = 'false', 'enseignant B : lab_my_access faux');
reset role;

-- 3. Élève non autorisé : refus sur toutes les actions
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_fail('select public.lab_student_state(repeat(''2'',64))', 'S2 non autorisé : état');
select pg_temp.expect_fail('select public.lab_student_submit_round(repeat(''2'',64), gen_random_uuid(), ''nombres'', ''n1'', 10, 10)', 'S2 non autorisé : série');
select pg_temp.expect_fail('select public.lab_student_buy_play(repeat(''2'',64), gen_random_uuid())', 'S2 non autorisé : boutique');
select pg_temp.expect_fail('select public.lab_student_state(repeat(''9'',64))', 'jeton inconnu : état');
reset role;

-- 4. Élèves testeurs : S1 (par la classe de C) et S3 (nommément)
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect((public.lab_my_access(repeat('1',64))->>'allowed')::boolean, 'S1 autorisé via son enseignant (self_and_students)');
select pg_temp.expect((public.lab_my_access(repeat('3',64))->>'allowed')::boolean, 'S3 autorisé nommément');
select pg_temp.expect(not (public.lab_my_access(repeat('2',64))->>'allowed')::boolean, 'S2 reste refusé');
select pg_temp.expect_fail('select public.lab_student_submit_round(repeat(''1'',64), gen_random_uuid(), ''divination'', ''n1'', 5, 5)', 'activité inconnue');
select pg_temp.expect_fail('select public.lab_student_submit_round(repeat(''1'',64), gen_random_uuid(), ''nombres'', ''n1'', 11, 10)', 'plus de bonnes réponses que de questions');
select pg_temp.expect_fail('select public.lab_student_submit_round(repeat(''1'',64), gen_random_uuid(), ''nombres'', ''N 1;'', 5, 5)', 'niveau mal formé');
-- série parfaite : 2 pièces de test ; rejouée : pas de double crédit
select set_config('t.r1', gen_random_uuid()::text, false) \gset
select (public.lab_student_submit_round(repeat('1',64), current_setting('t.r1')::uuid, 'nombres', 'n1', 10, 10, '{"replays":3,"helps":0,"ms":2500}'))->>'coins' as c \gset
select pg_temp.expect(:c = 2, 'série parfaite : 2 pièces de test');
select (public.lab_student_submit_round(repeat('1',64), current_setting('t.r1')::uuid, 'nombres', 'n1', 10, 10))->>'coins' as c2 \gset
select pg_temp.expect(:c2 = 0, 'même série rejouée : aucun crédit supplémentaire');
select pg_temp.expect((public.lab_student_state(repeat('1',64))->>'test_coins')::int = 2, 'solde de test = 2 après rejeu');
-- série ratée : pas de pièce ; série à 80 % : 1 pièce
select (public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'addition', 'a1', 4, 10))->>'coins' as c3 \gset
select pg_temp.expect(:c3 = 0, 'série à 40 % : pas de pièce');
select (public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'addition', 'a1', 8, 10))->>'coins' as c4 \gset
select pg_temp.expect(:c4 = 1, 'série à 80 % : 1 pièce');
-- plafond quotidien : 10 séries récompensées par jour
do $$ declare i int; n int := 0; begin
  for i in 1..15 loop n := n + (public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'soustraction', 's1', 10, 10)->>'coins')::int; end loop;
  if n <> 16 then raise exception 'ECHEC : plafond quotidien (16 pièces attendues : 8 séries restantes sur 10, déjà 2 récompensées), obtenu %', n; end if; raise notice 'OK         : plafond de 10 séries récompensées par jour (% pièces pour les 8 restantes)', n; end $$;
-- boutique de test : 3 pièces = 1 droit ; opération rejouée sans effet
select set_config('t.o1', gen_random_uuid()::text, false) \gset
select (public.lab_student_buy_play(repeat('1',64), current_setting('t.o1')::uuid))->>'done' as d1 \gset
select pg_temp.expect(:'d1' = 'true', 'achat d''un droit de jeu de test');
select (public.lab_student_buy_play(repeat('1',64), current_setting('t.o1')::uuid))->>'done' as d2 \gset
select pg_temp.expect(:'d2' = 'false', 'achat rejoué : sans effet');
select set_config('t.o2', gen_random_uuid()::text, false) \gset
select (public.lab_student_use_play(repeat('1',64), current_setting('t.o2')::uuid))->>'done' as d3 \gset
select pg_temp.expect(:'d3' = 'true', 'partie de test lancée (1 droit consommé)');
select (public.lab_student_use_play(repeat('1',64), current_setting('t.o2')::uuid))->>'done' as d4 \gset
select pg_temp.expect(:'d4' = 'false', 'lancement rejoué : sans effet');
select (public.lab_student_use_play(repeat('1',64), gen_random_uuid()))->>'reason' as d5 \gset
select pg_temp.expect(:'d5' = 'no_play', 'plus de droit : partie refusée');
reset role;

-- 4b. Collections : nombres reconnus et calculs gagnés (bornés par les bonnes réponses, formats et signes contrôlés)
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'nombres', 'n7', 5, 5, '{"nums":[73,73,71,100,101,-4,"x",1000]}') as r \gset
select pg_temp.expect((public.lab_student_state(repeat('1',64))->'progress'->'nums') = '{}', 'collections : 8 éléments annoncés pour 5 bonnes réponses → tout ignoré');
select public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'nombres', 'n7', 7, 7, '{"nums":[73,73,71,100,101,-4,"x"]}') as r \gset
select pg_temp.expect((public.lab_student_state(repeat('1',64))->'progress'->'nums') = '{"71":1,"73":2,"100":1}', 'nombres : 73×2, 71, 100 gardés ; 101, -4, "x" écartés');
select public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'addition', 'a2', 6, 6, '{"calcs":["7+5","7+5","3-1","abc","999+1","1000+1"]}') as r \gset
select pg_temp.expect((public.lab_student_state(repeat('1',64))->'progress'->'calcs') = '{"7+5":2,"999+1":1}', 'addition : 7+5×2 gardé, soustraction/format invalide écartés');
select public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'soustraction', 's1', 5, 5, '{"calcs":["9-2","3+4"]}') as r \gset
select pg_temp.expect((public.lab_student_state(repeat('1',64))->'progress'->'calcs'->>'9-2') = '1' and (public.lab_student_state(repeat('1',64))->'progress'->'calcs'->>'3+4') is null, 'soustraction : 9-2 gardé, 3+4 (mauvais signe) écarté');
select pg_temp.expect((public.lab_student_state(repeat('1',64))->'progress'->'levels'->'nombres:n7'->>'r')::int = 2, 'niveaux toujours enregistrés (2 séries n7)');
reset role;

-- 5. Résultats séparés + enseignants
select set_config('request.jwt.claim.sub', :C, false) \gset
set role authenticated;
select pg_temp.expect(public.lab_my_access()->>'allowed' = 'true', 'enseignant C autorisé');
select pg_temp.expect(jsonb_array_length(public.lab_teacher_results()) = 1, 'C voit uniquement ses élèves');
select pg_temp.expect((public.lab_teacher_results()->0->'progress'->'levels'->'nombres:n1'->>'c')::int = 10, 'résultat « nombres:n1 » enregistré');
select public.lab_teacher_settings_set('{"pass":10,"questions":99,"voice":true,"levels":{"nombres":["n1","n2","x;drop"]},"evil":1}') as s \gset
select pg_temp.expect((public.lab_teacher_settings_get()->>'pass')::int = 50 and (public.lab_teacher_settings_get()->>'questions')::int = 20 and not public.lab_teacher_settings_get() ? 'evil', 'réglages bornés et nettoyés');
select pg_temp.expect(jsonb_array_length(public.lab_teacher_settings_get()->'levels'->'nombres') = 2, 'identifiants de niveau invalides écartés');
reset role;
select set_config('request.jwt.claim.sub', :A, false) \gset
set role authenticated;
select pg_temp.expect(jsonb_array_length(public.lab_teacher_results()) = 3, 'admin : résultats de tous les élèves');
select pg_temp.expect(jsonb_array_length(public.lab_admin_state()->'access') = 2, 'admin : liste des accès');
reset role;

-- 5b. Retrait d'un accès : la ligne est conservée (revoked_at) et l'élève perd l'accès tout de suite
select set_config('request.jwt.claim.sub', :A, false) \gset
select a.id as revoke_id from public.lab_access a where a.subject_id = '53000000-0000-0000-0000-000000000003' \gset
set role authenticated;
select public.lab_admin_revoke(:'revoke_id');
select pg_temp.expect(jsonb_array_length(public.lab_admin_state()->'access') = 1, 'admin : accès retiré de la liste');
reset role;
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(not (public.lab_my_access(repeat('3',64))->>'allowed')::boolean, 'S3 : accès retiré, refusé immédiatement');
reset role;
select pg_temp.expect((select count(*) from public.lab_access where revoked_at is not null) = 1, 'la ligne retirée est conservée (aucune suppression)');
select set_config('request.jwt.claim.sub', :A, false) \gset
set role authenticated; select public.lab_admin_grant('student','53000000-0000-0000-0000-000000000003'); reset role;
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect((public.lab_my_access(repeat('3',64))->>'allowed')::boolean, 'S3 : accès rétabli par une nouvelle autorisation');
reset role;

-- 6. Interrupteur coupé : tout se referme d'un coup
select set_config('request.jwt.claim.sub', :A, false) \gset
set role authenticated; select public.lab_admin_set_enabled(false); reset role;
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_fail('select public.lab_student_state(repeat(''1'',64))', 'interrupteur coupé : S1 refusé');
reset role;
select set_config('request.jwt.claim.sub', :C, false) \gset
set role authenticated; select pg_temp.expect_fail('select public.lab_teacher_results()', 'interrupteur coupé : C refusé'); reset role;

-- 7. Aucune modification des vraies données
select pg_temp.expect((select md5(string_agg(t::text, '|' order by student_id)) from public.student_progress t) = (select h from before_hash), 'student_progress strictement inchangée (pièces et progression de lecture)');

-- 8. Monnaie commune (interrupteur shared_wallet) : les pièces de calcul vont dans pending_coins du vrai portefeuille, une seule fois par série
update public.app_settings set value = '{"enabled": true, "shared_wallet": true}' where key = 'lab_calcul';
select md5(t::text) as s1_before from public.student_progress t where student_id = '51000000-0000-0000-0000-000000000001' \gset
select pg_temp.expect((select count(*) from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 0, 'S3 n''a pas encore de ligne de progression de lecture');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select set_config('t.r9', gen_random_uuid()::text, false) \gset
select (public.lab_student_submit_round(repeat('3',64), current_setting('t.r9')::uuid, 'nombres', 'n1', 10, 10))->>'shared' as sh, (public.lab_student_state(repeat('3',64)))->>'test_coins' as tc \gset
select pg_temp.expect(:'sh' = 'true' and :'tc' = '0', 'monnaie commune : série parfaite → portefeuille réel, aucune pièce de test');
reset role;
select pg_temp.expect((select pending_coins from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 2, 'S3 : pending_coins = 2 (ligne créée)');
select pg_temp.expect((select sync_version from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 0 and (select progress from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = '{}', 'S3 : progression de lecture intacte (version 0, vide)');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select public.lab_student_submit_round(repeat('3',64), current_setting('t.r9')::uuid, 'nombres', 'n1', 10, 10) as r \gset
reset role;
select pg_temp.expect((select pending_coins from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 2, 'même série rejouée : aucun double crédit sur le vrai portefeuille');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select public.lab_student_submit_round(repeat('3',64), gen_random_uuid(), 'addition', 'a1', 8, 10) as r \gset
reset role;
select pg_temp.expect((select pending_coins from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 3, 'série à 80 % : +1 pièce réelle (total 3)');
-- l'élève S1 a déjà atteint le plafond du jour : rien n'est ajouté
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select public.lab_student_submit_round(repeat('1',64), gen_random_uuid(), 'nombres', 'n1', 10, 10) as r \gset
reset role;
select pg_temp.expect((select md5(t::text) from public.student_progress t where student_id = '51000000-0000-0000-0000-000000000001') = :'s1_before', 'S1 (plafond du jour atteint) : sa ligne de lecture n''a pas bougé');
-- un élève non autorisé ne crédite rien
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_fail('select public.lab_student_submit_round(repeat(''2'',64), gen_random_uuid(), ''nombres'', ''n1'', 10, 10)', 'S2 non autorisé : aucune série, aucun crédit');
reset role;
select pg_temp.expect((select pending_coins from public.student_progress where student_id = '52000000-0000-0000-0000-000000000002') = 0, 'S2 : pending_coins toujours 0');
-- interrupteur « monnaie commune » coupé : retour aux pièces de test
update public.app_settings set value = '{"enabled": true, "shared_wallet": false}' where key = 'lab_calcul';
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select (public.lab_student_submit_round(repeat('3',64), gen_random_uuid(), 'soustraction', 's1', 10, 10))->>'shared' as sh2 \gset
select pg_temp.expect(:'sh2' = 'false' and (public.lab_student_state(repeat('3',64))->>'test_coins')::int = 2, 'monnaie commune coupée : pièces de TEST (2), vrai portefeuille inchangé');
reset role;
select pg_temp.expect((select pending_coins from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 3, 'S3 : pending_coins reste 3');

-- ===== Demandes d'accès des enseignants (migration 20261115) =====
update public.app_settings set value = '{"enabled": true, "shared_wallet": false}' where key = 'lab_calcul';
select set_config('request.jwt.claim.sub', :B, false) \gset
set role authenticated;
select pg_temp.expect((public.lab_my_access()->>'requestable')::boolean and not (public.lab_my_access()->>'requested')::boolean, 'B : peut demander, rien en attente');
select pg_temp.expect((public.lab_request_access()->>'requested')::boolean, 'B envoie sa demande');
select pg_temp.expect((public.lab_request_access()->>'requested')::boolean, 'B renvoie : toujours une seule demande');
select pg_temp.expect((public.lab_my_access()->>'requested')::boolean, 'B : demande en attente visible');
select pg_temp.expect_fail('select * from public.lab_requests', 'enseignant lit lab_requests (RLS)');
select pg_temp.expect_fail('select public.lab_admin_decline(''bbbbbbbb-0000-0000-0000-000000000002'')', 'B refuse sa propre demande');
reset role;
select set_config('request.jwt.claim.sub', :C, false) \gset
set role authenticated;
select pg_temp.expect(not (public.lab_my_access()->>'requestable')::boolean and (public.lab_request_access()->>'allowed')::boolean, 'C déjà autorisé : rien à demander');
reset role;
select set_config('request.jwt.claim.sub', :A, false) \gset
set role authenticated;
select pg_temp.expect(jsonb_array_length(public.lab_admin_state()->'requests') = 1, 'admin voit 1 demande en attente');
select public.lab_admin_grant('teacher', 'bbbbbbbb-0000-0000-0000-000000000002', 'self_and_students');
select pg_temp.expect(jsonb_array_length(public.lab_admin_state()->'requests') = 0, 'accordée : plus en attente');
reset role;
select set_config('request.jwt.claim.sub', :B, false) \gset
set role authenticated;
select pg_temp.expect((public.lab_my_access()->>'allowed')::boolean and not (public.lab_my_access()->>'requested')::boolean, 'B autorisé après acceptation');
reset role;
update public.lab_access set revoked_at = now() where subject_id = 'bbbbbbbb-0000-0000-0000-000000000002';
select set_config('request.jwt.claim.sub', :B, false) \gset
set role authenticated;
select pg_temp.expect((public.lab_request_access()->>'requested')::boolean = false, 'redemande le jour même après traitement : refusée en silence (1 par jour)');
reset role;
update public.lab_requests set handled_at = now() - interval '2 days';
set role authenticated;
select pg_temp.expect((public.lab_request_access()->>'requested')::boolean, 'redemande après 1 jour : acceptée');
reset role;
select set_config('request.jwt.claim.sub', :A, false) \gset
set role authenticated;
select public.lab_admin_decline('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.expect(jsonb_array_length(public.lab_admin_state()->'requests') = 0, 'refusée : plus en attente');
reset role;

-- ===== Ordre des étapes conservé (migration 20261116) =====
select set_config('request.jwt.claim.sub', :C, false) \gset
set role authenticated;
select public.lab_teacher_settings_set('{"levels":{"nombres":["n3","n1","n10","n1","n2","BAD!"],"addition":["a2","a1"]}}'::jsonb) as r \gset
select pg_temp.expect((:'r'::jsonb)->'levels'->'nombres' = '["n3","n1","n10","n2"]'::jsonb, 'ordre conservé, doublon et identifiant invalide retirés');
select pg_temp.expect((:'r'::jsonb)->'levels'->'addition' = '["a2","a1"]'::jsonb, 'addition : ordre a2, a1 conservé');
select pg_temp.expect((public.lab_teacher_settings_get())->'levels'->'nombres' = '["n3","n1","n10","n2"]'::jsonb, 'relu tel qu''enregistré');
reset role;

-- réglages anciens dans le désordre : remis dans l'ordre des étapes par la migration (rejouée)
update public.lab_calc_settings set settings = '{"pass":70,"levels":{"nombres":["n9","n2","n10","n1"],"addition":["a8","a1"]}}'::jsonb where teacher_id = 'cccccccc-0000-0000-0000-000000000003';
\ir ../../supabase/migrations/20261116_labo_ordre_etapes.sql
select pg_temp.expect((select settings from public.lab_calc_settings where teacher_id = 'cccccccc-0000-0000-0000-000000000003') = '{"pass":70,"levels":{"nombres":["n1","n2","n9","n10"],"addition":["a1","a8"]}}'::jsonb, 'anciens réglages remis dans l''ordre des étapes, le reste intact');

-- la roue contrôlée ci-dessous est celle de 20261118 (lot « pièces » ou « parties », champ kind) : cette migration manquait à l’essai. Elle est rejouée ici,
-- après le contrôle n° 7 : elle ajoute une colonne à student_progress, ce qui changerait l’empreinte de ce contrôle sans toucher aux données.
\ir ../../supabase/migrations/20261118_labo_roue_identique.sql
-- ===== Roue de la 2e étoile (migration 20261117) =====
reset role;
update public.app_settings set value = '{"enabled": true, "shared_wallet": false}' where key = 'lab_calcul';
update public.lab_calc_progress set progress = '{"levels":{"nombres:n1":{"ok":2},"addition:a1":{"ok":2},"addition:a2":{"ok":1}}}'::jsonb, wheels_used = 0 where student_id = '53000000-0000-0000-0000-000000000003';
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect((public.lab_student_state(repeat('3',64))->>'wheels')::int = 2, 'S3 : 2 étapes maîtrisées = 2 roues (la 3e n''a qu''une étoile)');
select pg_temp.expect_fail('select public.lab_student_spin_wheel(repeat(''2'',64))', 'S2 non autorisé : pas de roue');
select pg_temp.expect_fail('select public.lab_student_spin_wheel(''zzz'')', 'jeton invalide : pas de roue');
select public.lab_student_spin_wheel(repeat('3',64)) as w1 \gset
select pg_temp.expect(((:'w1'::jsonb->>'kind' = 'coins' and (:'w1'::jsonb->>'coins')::int in (5,10)) or (:'w1'::jsonb->>'kind' = 'plays' and (:'w1'::jsonb->>'plays')::int in (1,2,3))) and (:'w1'::jsonb->>'slice')::int between 0 and 7 and (:'w1'::jsonb->>'wheels')::int = 1 and (:'w1'::jsonb->>'shared')::boolean = false, '1re roue : un lot, une case, 1 roue restante, pièces de TEST');
select public.lab_student_spin_wheel(repeat('3',64)) as w2 \gset
select pg_temp.expect((:'w2'::jsonb->>'wheels')::int = 0, '2e roue : plus aucune restante');
select pg_temp.expect_fail('select public.lab_student_spin_wheel(repeat(''3'',64))', '3e roue refusée (aucune restante)');
reset role;
select pg_temp.expect((select test_coins from public.lab_calc_progress where student_id = '53000000-0000-0000-0000-000000000003') = (:'w1'::jsonb->>'coins')::int + (:'w2'::jsonb->>'coins')::int + 2 and (select test_credits from public.lab_calc_progress where student_id = '53000000-0000-0000-0000-000000000003') = (:'w1'::jsonb->>'plays')::int + (:'w2'::jsonb->>'plays')::int and (select wheels_used from public.lab_calc_progress where student_id = '53000000-0000-0000-0000-000000000003') = 2, 'pièces de test = lots des 2 roues (+2 déjà là), 2 roues utilisées');
select pg_temp.expect((select pending_coins from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 3, 'S3 : vrai portefeuille inchangé (monnaie commune coupée)');
-- monnaie commune : le lot va dans pending_coins
update public.app_settings set value = '{"enabled": true, "shared_wallet": true}' where key = 'lab_calcul';
update public.lab_calc_progress set progress = '{"levels":{"nombres:n1":{"ok":2},"addition:a1":{"ok":2},"addition:a2":{"ok":2}}}'::jsonb where student_id = '53000000-0000-0000-0000-000000000003';
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select public.lab_student_spin_wheel(repeat('3',64)) as w3 \gset
reset role;
select pg_temp.expect((:'w3'::jsonb->>'shared')::boolean and (select pending_coins from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = 3 + (:'w3'::jsonb->>'coins')::int and (select pending_credits from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = (:'w3'::jsonb->>'plays')::int, 'monnaie commune : le lot est crédité dans pending_coins (pièces) ou pending_credits (parties de jeu)');
select pg_temp.expect((select progress from public.student_progress where student_id = '53000000-0000-0000-0000-000000000003') = '{}'::jsonb, 'progression de lecture non réécrite');
\o
