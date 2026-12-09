-- Essai du Mode Maison sur la base FACTICE (voir tools/sql/run_mode_maison_tests.sh). Chaque contrôle affiche OK ou fait échouer le script.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
-- A admin, B et C enseignants ; classe B (élèves S2, S3), classe C (élève S1), classe D de B (jamais réglée)
insert into public.teachers values ('aaaaaaaa-0000-0000-0000-000000000001','a@x.test','Admin','admin'),('bbbbbbbb-0000-0000-0000-000000000002','b@x.test','B','teacher'),('cccccccc-0000-0000-0000-000000000003','c@x.test','C','teacher');
insert into public.classes values ('11111111-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','Classe B'),('22222222-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000003','Classe C'),('44444444-0000-0000-0000-000000000004','bbbbbbbb-0000-0000-0000-000000000002','Classe D');
insert into public.students(id,teacher_id,class_id,nickname) values
 ('51000000-0000-0000-0000-000000000001','cccccccc-0000-0000-0000-000000000003','22222222-0000-0000-0000-000000000002','S1'),
 ('52000000-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','S2'),
 ('53000000-0000-0000-0000-000000000003','bbbbbbbb-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','S3'),
 ('54000000-0000-0000-0000-000000000004','bbbbbbbb-0000-0000-0000-000000000002','44444444-0000-0000-0000-000000000004','S4');
insert into public.student_sessions select encode(extensions.digest(repeat('2',64),'sha256'),'hex'), '52000000-0000-0000-0000-000000000002', now()+interval '1 day';
insert into public.student_progress values ('52000000-0000-0000-0000-000000000002',null,'{"coins":9}',5,0);
alter table public.student_progress add column if not exists updated_at timestamptz not null default now();
create temp table before_hash as select md5(string_agg(concat_ws('~', t.student_id, t.progress, t.sync_version, t.pending_coins), '|' order by student_id)) h from public.student_progress t;
\ir ../../supabase/migrations/20261215_mode_maison_socle.sql

create function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
-- mode de l'élève S2 (classe B) à une heure de Paris donnée
create function pg_temp.m(p_local text, p_student uuid default '52000000-0000-0000-0000-000000000002') returns text language sql as $$
  select public.zoo__student_mode(p_student, p_local::timestamp at time zone 'Europe/Paris') $$;
create function pg_temp.w(p_local text, p_student uuid default '52000000-0000-0000-0000-000000000002') returns text language sql as $$
  select public.zoo__mode_info(s.class_id, s.id, p_local::timestamp at time zone 'Europe/Paris')->>'why' from public.students s where s.id = p_student $$;
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set CB '''11111111-0000-0000-0000-000000000001'''

-- 1. Aucune classe réglée : fonctionnement historique partout
select pg_temp.expect(pg_temp.m('2026-12-07 10:00') = 'legacy', 'classe non réglée, lundi 10 h → historique');
select pg_temp.expect(pg_temp.m('2026-12-06 10:00') = 'legacy', 'classe non réglée, dimanche → historique');
select pg_temp.expect(public.zoo__student_mode('99999999-0000-0000-0000-000000000009') = 'home', 'élève inconnu → rien d''officiel');
select pg_temp.expect(extract(isodow from date '2026-12-07') = 1, 'le 07/12/2026 est un lundi');

-- 2. Droits : anonyme, autre enseignant, élève
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"protection":"auto"}')$$, 'anonyme ne règle rien');
select pg_temp.expect_fail($$select * from public.zoo_class_mode$$, 'anonyme ne lit pas la table');
select pg_temp.expect_fail($$select public.zoo__student_mode('52000000-0000-0000-0000-000000000002')$$, 'fonction interne fermée');
set role authenticated; select set_config('request.jwt.claim.sub', :C, false) \gset
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"protection":"auto"}')$$, 'un autre enseignant ne règle pas la classe B');
select pg_temp.expect_fail($$select public.teacher_class_session('11111111-0000-0000-0000-000000000001',60)$$, 'un autre enseignant n''ouvre pas de séance en classe B');
select pg_temp.expect_fail($$select public.teacher_class_mode_get('11111111-0000-0000-0000-000000000001')$$, 'un autre enseignant ne lit pas la classe B');
select pg_temp.expect_fail($$insert into public.zoo_class_mode(class_id) values ('11111111-0000-0000-0000-000000000001')$$, 'aucune écriture directe');

-- 3. L'enseignant B active la protection automatique (valeurs par défaut)
select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect((public.teacher_class_mode_get(:CB)->>'set')::boolean = false, 'avant réglage : set = false');
select pg_temp.expect(public.teacher_class_mode_set(:CB,'{"protection":"auto"}')->>'protection' = 'auto', 'B active la protection automatique');
reset role;
select pg_temp.expect(pg_temp.m('2026-12-07 10:00') = 'class', 'lundi 10 h → Classe');
select pg_temp.expect(pg_temp.m('2026-12-07 08:29') = 'home',  'lundi 8 h 29 → Maison');
select pg_temp.expect(pg_temp.m('2026-12-07 08:30') = 'class', 'lundi 8 h 30 → Classe');
select pg_temp.expect(pg_temp.m('2026-12-07 16:29') = 'class', 'lundi 16 h 29 → Classe');
select pg_temp.expect(pg_temp.m('2026-12-07 16:30') = 'home',  'lundi 16 h 30 → Maison');
select pg_temp.expect(pg_temp.m('2026-12-07 19:00') = 'home' and pg_temp.w('2026-12-07 19:00') = 'hours', 'lundi soir → Maison (horaires)');
select pg_temp.expect(pg_temp.m('2026-12-09 10:00') = 'home',  'mercredi → Maison');
select pg_temp.expect(pg_temp.m('2026-12-12 10:00') = 'home',  'samedi → Maison');
select pg_temp.expect(pg_temp.m('2026-12-13 10:00') = 'home',  'dimanche → Maison');
select pg_temp.expect(pg_temp.m('2026-12-08 10:00') = 'class' and pg_temp.m('2026-12-10 10:00') = 'class' and pg_temp.m('2026-12-11 10:00') = 'class', 'mardi, jeudi, vendredi → Classe');
-- les autres classes ne bougent pas
select pg_temp.expect(pg_temp.m('2026-12-13 10:00','51000000-0000-0000-0000-000000000001') = 'legacy', 'classe C inchangée');
select pg_temp.expect(pg_temp.m('2026-12-13 10:00','54000000-0000-0000-0000-000000000004') = 'legacy', 'classe D du même enseignant inchangée');

-- 4. Changement d'heure (dimanche 28/03/2027) : 8 h 45 à Paris reste « en classe » avant et après
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002','2027-03-22 07:45+00') = 'class', 'heure d''hiver : 7 h 45 UTC = 8 h 45 → Classe');
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002','2027-03-29 06:45+00') = 'class', 'heure d''été : 6 h 45 UTC = 8 h 45 → Classe');
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002','2027-03-22 06:45+00') = 'home',  'heure d''hiver : 6 h 45 UTC = 7 h 45 → Maison');

-- 5. Vacances automatiques : rien sans zone, Maison avec la zone
insert into public.zoo_holidays(zone,starts,ends,label) values ('C','2027-02-06','2027-02-21','Hiver'),('*','2027-05-13','2027-05-13','Ascension');
select pg_temp.expect(pg_temp.m('2027-02-08 10:00') = 'class', 'sans zone : pas de vacances automatiques');
set role authenticated; select set_config('request.jwt.claim.sub', :B, false) \gset
select pg_temp.expect(public.teacher_class_mode_set(:CB,'{"zone":"C"}')->>'zone' = 'C', 'B choisit la zone C');
reset role;
select pg_temp.expect(pg_temp.m('2027-02-08 10:00') = 'home' and pg_temp.w('2027-02-08 10:00') = 'holiday', 'lundi des vacances d''hiver zone C → Maison');
select pg_temp.expect(pg_temp.m('2027-02-22 10:00') = 'class', 'lundi de la rentrée → Classe');
select pg_temp.expect(pg_temp.m('2027-02-05 10:00') = 'class', 'vendredi d''avant les vacances → Classe');
select pg_temp.expect(pg_temp.m('2027-05-13 10:00') = 'home', 'jeudi férié (toutes zones) → Maison');
set role authenticated;
select pg_temp.expect(public.teacher_class_mode_set(:CB,'{"zone":"A"}')->>'zone' = 'A', 'B passe en zone A');
reset role;
select pg_temp.expect(pg_temp.m('2027-02-08 10:00') = 'class', 'zone A : pas en vacances ce lundi-là');

-- 6. Gel manuel : prioritaire, puis retour ; Mode Vacances jusqu'à une date
set role authenticated;
select pg_temp.expect((public.teacher_class_mode_set(:CB,'{"frozen":true}')->'now'->>'why') = 'frozen', 'gel manuel → Maison tout de suite');
reset role;
select pg_temp.expect(pg_temp.m('2026-12-07 10:00') = 'home', 'gel pendant la classe → Maison');
set role authenticated;
select pg_temp.expect((public.teacher_class_mode_set(:CB,'{"frozen":false}')->>'frozen')::boolean = false, 'fin du gel');
reset role;
select pg_temp.expect(pg_temp.m('2026-12-07 10:00') = 'class', 'après le gel → Classe');
set role authenticated;
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"frozen":true,"frozen_until":"2020-01-01T00:00:00Z"}')$$, 'date de fin passée refusée');
select public.teacher_class_mode_set(:CB, jsonb_build_object('frozen', true, 'frozen_until', now() + interval '3 days'));
reset role;
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002', now() + interval '1 day') = 'home', 'Mode Vacances manuel : Maison avant la date');
select pg_temp.expect(public.zoo__mode_info('11111111-0000-0000-0000-000000000001', null, now() + interval '4 days')->>'why' <> 'frozen', 'Mode Vacances manuel : retour automatique après la date');
-- gel + protection désactivée : le gel gagne (priorité 1), puis historique
set role authenticated;
select public.teacher_class_mode_set(:CB,'{"frozen":true,"frozen_until":null,"protection":"off"}');
reset role;
select pg_temp.expect(pg_temp.m('2026-12-07 10:00') = 'home', 'gel + protection désactivée → Maison');
set role authenticated; select public.teacher_class_mode_set(:CB,'{"frozen":false}'); reset role;
select pg_temp.expect(pg_temp.m('2026-12-13 23:00') = 'legacy', 'protection désactivée → historique à toute heure');

-- 7. Protection renforcée : il faut une séance ; élève absent ; fin de séance ; gel pendant une séance
set role authenticated; select public.teacher_class_mode_set(:CB,'{"protection":"strict","schedule":{"1":[["00:00","24:00"]],"2":[["00:00","24:00"]],"3":[["00:00","24:00"]],"4":[["00:00","24:00"]],"5":[["00:00","24:00"]],"6":[["00:00","24:00"]],"7":[["00:00","24:00"]]}}'); reset role;
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002') = 'home', 'renforcée sans séance → Maison');
set role authenticated;
select pg_temp.expect_fail($$select public.teacher_class_session('11111111-0000-0000-0000-000000000001',3)$$, 'séance de 3 min refusée');
select pg_temp.expect((public.teacher_class_session(:CB,60,array['53000000-0000-0000-0000-000000000003'::uuid])->'now'->>'mode') = 'class', 'B démarre une séance de 60 min');
reset role;
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002') = 'class', 'séance ouverte → Classe pour S2');
select pg_temp.expect(public.zoo__student_mode('53000000-0000-0000-0000-000000000003') = 'home', 'S3 absent de la séance → Maison');
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002', now() + interval '61 minutes') = 'home', 'fin automatique de la séance → Maison');
set role authenticated; select public.teacher_class_mode_set(:CB,'{"frozen":true}'); reset role;
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002') = 'home', 'gel pendant une séance → Maison prioritaire');
set role authenticated; select public.teacher_class_mode_set(:CB,'{"frozen":false}');
select pg_temp.expect(public.teacher_class_session(:CB,0)->>'session_until' is null, 'B termine la séance');
reset role;
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002') = 'home', 'séance terminée → Maison');

-- 8. Horaires personnalisés (deux créneaux, mercredi matin) et refus des valeurs incorrectes
set role authenticated;
select public.teacher_class_mode_set(:CB,'{"protection":"auto","schedule":{"1":[["08:30","11:30"],["13:30","16:30"]],"3":[["09:00","12:00"]]}}');
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"schedule":{"8":[["08:30","11:30"]]}}')$$, 'jour 8 refusé');
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"schedule":{"1":[["16:30","08:30"]]}}')$$, 'créneau à l''envers refusé');
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"tz":"Mars/Olympus"}')$$, 'fuseau inconnu refusé');
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"protection":"max"}')$$, 'protection inconnue refusée');
select pg_temp.expect_fail($$select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"zone":"Z"}')$$, 'zone inconnue refusée');
reset role;
select pg_temp.expect(pg_temp.m('2026-12-07 12:00') = 'home' and pg_temp.m('2026-12-07 14:00') = 'class', 'pause de midi → Maison, après-midi → Classe');
select pg_temp.expect(pg_temp.m('2026-12-09 10:00') = 'class' and pg_temp.m('2026-12-08 10:00') = 'home', 'mercredi matin travaillé, mardi non');
-- autre fuseau : La Réunion (UTC+4), lundi 9 h locales = 5 h UTC
set role authenticated; select public.teacher_class_mode_set(:CB,'{"tz":"Indian/Reunion"}'); reset role;
select pg_temp.expect(public.zoo__student_mode('52000000-0000-0000-0000-000000000002','2026-12-07 05:00+00') = 'class', 'fuseau de La Réunion respecté');
set role authenticated; select public.teacher_class_mode_set(:CB,'{"tz":"Europe/Paris"}'); reset role;

-- 9. L'admin peut régler la classe d'un autre ; l'élève lit son mode avec son jeton
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select pg_temp.expect(public.teacher_class_mode_set(:CB,'{"frozen":true}')->'now'->>'mode' = 'home', 'l''admin gèle la classe B');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.student_mode(repeat('2',64))->>'why' = 'frozen', 'l''élève lit son mode (Maison, gel)');
select pg_temp.expect(public.student_mode(repeat('9',64)) is null, 'jeton inconnu → rien');
reset role;

-- 9 bis. Sauvegarde de la Lecture (migration 20261216) : S2 en classe B gelée = Mode Maison
\ir ../../supabase/migrations/20261216_mode_maison_lecture.sql
create function pg_temp.off() returns jsonb language sql as $$ select progress from public.student_progress where student_id = '52000000-0000-0000-0000-000000000002' $$;
create function pg_temp.pra() returns jsonb language sql as $$ select practice from public.student_progress where student_id = '52000000-0000-0000-0000-000000000002' $$;
set role anon;
select pg_temp.expect(public.student_get_progress_v2(repeat('2',64))->>'mode' = 'home' and (public.student_get_progress_v2(repeat('2',64))->>'version')::int = 5, 'chargement en Mode Maison : mode et version');
select pg_temp.expect(public.student_save_progress_v2(repeat('2',64), '{"coins":999,"credits":50,"results":[{"s":"l","mclm":40},{"s":"l","mclm":400}],"listen":{"done":{"l":1}},"hi":{"snake":{"best":99}},"arcadeUnlocked":["snake"],"wheels":[1]}', 5) = 6, 'sauvegarde en Mode Maison acceptée');
reset role;
select pg_temp.expect(pg_temp.off() = '{"coins":9}'::jsonb, 'Maison : progression officielle et pièces inchangées');
select pg_temp.expect(pg_temp.pra()->'listen'->'done'->>'l' = '1' and not (pg_temp.pra() ?| array['coins','credits','hi','arcadeUnlocked','wheels']), 'Maison : entraînement rangé à part, sans pièces ni jeux');
select pg_temp.expect((pg_temp.pra()->'results'->1->>'mclm')::int = 0 and (pg_temp.pra()->'results'->1->>'fraud')::int = 400, 'plafond de fluence appliqué aussi à l''entraînement');
set role anon;
select pg_temp.expect_fail($$select public.student_save_progress_v2(repeat('2',64), '{"coins":1}', 5)$$, 'ancienne version refusée (deux appareils)');
select pg_temp.expect(public.student_get_progress_v2(repeat('2',64))->'practice'->'listen'->'done'->>'l' = '1', 'reconnexion : entraînement retrouvé');
-- retour en classe : la tablette restée ouverte depuis la maison ne peut rien écrire d'officiel
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":false,"schedule":{"1":[["00:00","24:00"]],"2":[["00:00","24:00"]],"3":[["00:00","24:00"]],"4":[["00:00","24:00"]],"5":[["00:00","24:00"]],"6":[["00:00","24:00"]],"7":[["00:00","24:00"]]}}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.student_mode(repeat('2',64))->>'mode' = 'class', 'la classe B repasse en Mode Classe');
select pg_temp.expect_fail($$select public.student_save_progress_v2(repeat('2',64), '{"coins":999,"listen":{"done":{"l":1,"f":1}}}', 6)$$, 'données chargées à la maison refusées en classe');
reset role; select pg_temp.expect(pg_temp.off() = '{"coins":9}'::jsonb, 'toujours rien d''officiel'); set role anon;
select pg_temp.expect(public.student_get_progress_v2(repeat('2',64))->>'mode' = 'class' and not (public.student_get_progress_v2(repeat('2',64)) ? 'practice'), 'rechargement en classe : progression officielle seule');
select pg_temp.expect(public.student_save_progress_v2(repeat('2',64), '{"coins":11,"listen":{"done":{"l":1}}}', 6) = 7, 'en classe : sauvegarde officielle acceptée');
reset role; select pg_temp.expect(pg_temp.off()->>'coins' = '11' and pg_temp.pra()->'listen' is not null, 'en classe : officiel mis à jour, entraînement conservé');
-- la classe passe en Mode Maison pendant que la tablette est ouverte : pas d'interruption, mais plus rien d'officiel
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":true}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.student_save_progress_v2(repeat('2',64), '{"coins":500,"listen":{"done":{"l":1,"f":1}}}', 7) = 8, 'exercice fini après le passage en Mode Maison : accepté sans interruption');
reset role; select pg_temp.expect(pg_temp.off()->>'coins' = '11' and pg_temp.pra()->'listen'->'done'->>'f' = '1', '… enregistré comme entraînement, pièces inchangées');
-- classe non réglée (S4, classe D) : comme avant
insert into public.student_sessions select encode(extensions.digest(repeat('4',64),'sha256'),'hex'), '54000000-0000-0000-0000-000000000004', now()+interval '1 day';
set role anon;
select pg_temp.expect(public.student_get_progress_v2(repeat('4',64)) = '{"progress":{},"version":0,"mode":"legacy","why":"none"}'::jsonb, 'classe non réglée : chargement comme avant (+ mode)');
select pg_temp.expect(public.student_save_progress_v2(repeat('4',64), '{"coins":3}', 0) = 1 and public.student_save_progress_v2(repeat('4',64), '{"coins":5}', 1) = 2, 'classe non réglée : sauvegarde comme avant');
select pg_temp.expect(public.student_get_progress_v2(repeat('9',64)) is null, 'jeton inconnu : rien');
reset role;
select pg_temp.expect((select progress->>'coins' = '5' and practice is null from public.student_progress where student_id = '54000000-0000-0000-0000-000000000004'), 'classe non réglée : officiel écrit, pas d''entraînement');

-- 9 ter. Scores et cadeaux (migration 20261217) : S2 est en Mode Maison (classe B gelée), officiel = 11 pièces, version 8
alter table public.student_progress add column if not exists pending_credits int not null default 0, add column if not exists given_vouchers jsonb not null default '[]', add column if not exists pending_level jsonb not null default '[]';
alter table public.students add column if not exists avatar text;
\ir ../../supabase/migrations/20261217_mode_maison_scores_cadeaux.sql
update public.student_progress set pending_coins = 7, pending_credits = 2, given_vouchers = '["b1"]', pending_level = '[{"k":"l","sound":"m","on":true}]',
  progress = progress || '{"vouchers":[{"id":"b1"}],"hi":{"memory":{"best":20,"last":20,"n":1}}}' where student_id = '52000000-0000-0000-0000-000000000002';
create function pg_temp.row2() returns public.student_progress language sql as $$ select * from public.student_progress where student_id = '52000000-0000-0000-0000-000000000002' $$;
create temp table snap as select progress, sync_version, pending_coins, pending_credits, given_vouchers, pending_level from public.student_progress where student_id = '52000000-0000-0000-0000-000000000002';
grant select on snap to anon;
set role anon;
select pg_temp.expect(public.student_claim_coins(repeat('2',64), 8) = '{"claimed":0,"home":true,"version":8}'::jsonb, 'Maison : les pièces offertes restent en attente');
select pg_temp.expect((public.student_claim_credits(repeat('2',64), 8)->>'claimed')::int = 0, 'Maison : les parties offertes restent en attente');
select pg_temp.expect((public.student_claim_vouchers(repeat('2',64), 8)->>'claimed')::int = 0, 'Maison : les bons remis restent en attente');
select pg_temp.expect((public.student_claim_level(repeat('2',64), 8)->>'claimed')::int = 0, 'Maison : le changement de niveau reste en attente');
select pg_temp.expect(public.student_submit_score(repeat('2',64), 'memory', 8, 8) @> '{"record":false,"gain":0,"coins":11,"home":true,"version":8,"entry":{"best":20}}'::jsonb, 'Maison : score non enregistré, aucune pièce');
select pg_temp.expect(public.student_submit_score(repeat('2',64), 'snake', 50, 0)->>'gain' = '0', 'Maison : score d''un jeu jamais joué, même avec une mauvaise version → rien');
select pg_temp.expect_fail($$select public.student_submit_score(repeat('2',64), 'memory', 1, 8)$$, 'Maison : score hors bornes toujours refusé');
select pg_temp.expect_fail($$select public.student_claim_coins(repeat('9',64), 0)$$, 'jeton inconnu refusé');
reset role;
select pg_temp.expect((select (t.progress, t.sync_version, t.pending_coins, t.pending_credits, t.given_vouchers, t.pending_level) = (s.progress, s.sync_version, s.pending_coins, s.pending_credits, s.given_vouchers, s.pending_level) from public.student_progress t, snap s where t.student_id = '52000000-0000-0000-0000-000000000002'), 'Maison : rien n''a bougé (officiel, version, files d''attente)');
-- protection désactivée pendant que la tablette a ses données de la maison : refusé (avant la migration : accepté comme officiel)
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":false,"protection":"off"}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.student_mode(repeat('2',64))->>'mode' = 'legacy', 'protection désactivée → historique');
select pg_temp.expect_fail($$select public.student_save_progress_v2(repeat('2',64), '{"coins":999}', 8)$$, 'historique : données chargées à la maison refusées');
select pg_temp.expect(public.student_get_progress_v2(repeat('2',64))->>'mode' = 'legacy', 'la tablette recharge');
-- hors Mode Maison : tout est versé comme avant
select pg_temp.expect(public.student_claim_coins(repeat('2',64), 8) @> '{"claimed":7,"coins":18,"version":9}'::jsonb, 'retour : 7 pièces versées');
select pg_temp.expect(public.student_claim_credits(repeat('2',64), 9) @> '{"claimed":2,"credits":2,"version":10}'::jsonb, 'retour : 2 parties versées');
select pg_temp.expect(public.student_claim_vouchers(repeat('2',64), 10) @> '{"claimed":1,"version":11}'::jsonb, 'retour : bon remis');
select pg_temp.expect(public.student_claim_level(repeat('2',64), 11) @> '{"claimed":1,"version":12,"listen":{"done":{"m":true}}}'::jsonb, 'retour : niveau appliqué');
select pg_temp.expect(public.student_submit_score(repeat('2',64), 'memory', 8, 12) @> '{"record":true,"gain":3,"coins":21,"version":13}'::jsonb, 'retour : record battu, 3 pièces');
select pg_temp.expect(public.student_save_progress_v2(repeat('2',64), '{"coins":21}', 13) = 14, 'retour : sauvegarde officielle acceptée après rechargement');
reset role;
drop table snap;
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"protection":"auto"}');
reset role; select set_config('request.jwt.claim.sub','',false) \gset
update public.student_progress set pending_coins = 0 where student_id = '52000000-0000-0000-0000-000000000002';
update public.student_progress set progress = '{"coins":9}', sync_version = 5, practice = null, practice_at = null where student_id = '52000000-0000-0000-0000-000000000002';
delete from public.student_progress where student_id = '54000000-0000-0000-0000-000000000004';

-- 10. La migration n'a touché à aucune progression ; suppression d'une classe = réglage supprimé
select pg_temp.expect((select h from before_hash) = (select md5(string_agg(concat_ws('~', t.student_id, t.progress, t.sync_version, t.pending_coins), '|' order by student_id)) from public.student_progress t), 'aucune progression modifiée');
delete from public.classes where id = '11111111-0000-0000-0000-000000000001';
select pg_temp.expect(not exists(select 1 from public.zoo_class_mode), 'réglage supprimé avec la classe');
