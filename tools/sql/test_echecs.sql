-- Après test_mode_maison_calcul.sql : base locale jetable uniquement.
\ir ../../supabase/migrations/20261221_initiation_echecs.sql
-- Faux retour de la fonction de lecture des réglages utilisée par l'élève.
create table public.echecs_test_fixture (cfg jsonb);
insert into public.echecs_test_fixture values ('{"calcPaths":{"classes":{"44444444-0000-0000-0000-000000000004":{"steps":["echecs"],"chess":["tour"]},"11111111-0000-0000-0000-000000000001":{"steps":["echecs"],"chess":["cavalier"]}}}}');
create or replace function public.student_get_teacher_settings(p_token text) returns jsonb language sql stable security definer set search_path to '' as $$ select cfg from public.echecs_test_fixture $$;
delete from public.lab_calc_rounds where student_id='54000000-0000-0000-0000-000000000004';
update public.lab_calc_progress set progress='{}', wheels_used=0 where student_id='54000000-0000-0000-0000-000000000004';
set role anon;
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','fou',5,5)$$, 'échecs : étape non attribuée refusée');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','tour',4,4)$$, 'échecs : exactement 5 questions');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','tour',3,5,'{"pass":true}') @> '{"success":false,"coins":0,"level":{"ok":0}}', 'échecs : 3/5 échoue malgré pass=true');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),'32100000-0000-0000-0000-000000000001','echecs','tour',4,5) @> '{"success":true,"coins":1,"level":{"ok":1}}', 'échecs : 4/5, une pièce et première étoile');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),'32100000-0000-0000-0000-000000000001','echecs','tour',4,5) @> '{"inserted":false,"coins":0}', 'échecs : second envoi non compté');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','tour',5,5) @> '{"success":true,"coins":2,"level":{"ok":2}}', 'échecs : 5/5, deux pièces et deuxième étoile');
select pg_temp.expect((public.lab_student_state(repeat('4',64))->>'wheels')::int=2, 'échecs : une roue par étoile');
reset role;
update public.echecs_test_fixture set cfg=jsonb_set(cfg,'{calcPaths,students}','{"54000000-0000-0000-0000-000000000004":{"steps":["addition"]}}');
set role anon;
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','tour',5,5)$$, 'échecs : parcours individuel prioritaire');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select public.teacher_class_mode_set('11111111-0000-0000-0000-000000000001','{"frozen":true,"protection":"auto"}');
reset role;
set role anon;
select pg_temp.expect(public.lab_student_submit_round(repeat('2',64),gen_random_uuid(),'echecs','cavalier',5,5) @> '{"success":true,"coins":0,"home":true,"level":{"ok":1}}', 'échecs : entraînement à la maison sans pièce');
select pg_temp.expect((public.lab_student_state(repeat('2',64))->>'wheels')::int=0, 'échecs : pas de roue à la maison');
reset role;
select pg_temp.expect((select not coalesce(progress->'levels' ? 'echecs:cavalier',false) and practice->'levels'->'echecs:cavalier'->>'ok'='1' from public.lab_calc_progress where student_id='52000000-0000-0000-0000-000000000002'), 'échecs : progrès officiel inchangé à la maison');
-- Même affectation et mêmes contrôles pour les niveaux GS et CE1.
\ir ../../supabase/migrations/20261223_echecs_tous_niveaux.sql
update public.echecs_test_fixture set cfg=jsonb_set(cfg,'{calcPaths,students}','{}');
update public.echecs_test_fixture set cfg=jsonb_set(cfg,'{tracks}','{"54000000-0000-0000-0000-000000000004":{"calcul":"ce1"},"52000000-0000-0000-0000-000000000002":{"calcul":"gs"}}');
update public.lab_calc_progress set progress=jsonb_set(progress,'{levels,nombres:c5}','{"ok":2}') where student_id='54000000-0000-0000-0000-000000000004';
set role anon;
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','tour',5,5) @> '{"success":true,"level":{"ok":3}}', 'CE1 : série d’échecs réussie, historique conservé');
select pg_temp.expect((public.lab_student_state(repeat('4',64))->'progress'->'levels'->'nombres:c5'->>'ok')::int=2, 'CE1 : réussites de nombres intactes');
select pg_temp.expect(public.lab_student_submit_round(repeat('2',64),gen_random_uuid(),'echecs','cavalier',5,5) @> '{"success":true,"home":true,"coins":0}', 'GS : échecs possibles en mode Maison sans pièce');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('2',64),gen_random_uuid(),'echecs','tour',5,5)$$, 'GS : étape non attribuée toujours refusée');
reset role;
