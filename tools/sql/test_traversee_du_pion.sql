-- Après test_echecs.sql, dans la base locale jetable uniquement.
alter table public.lab_calc_assignments add constraint lab_calc_assignments_activity_check check (activity in ('nombres','addition','soustraction'));
create function public.lab__assignment(p_student uuid) returns jsonb language sql stable security definer set search_path to '' as $$
 select jsonb_build_object('activity',a.activity,'level',a.level,'done',a.completed_at is not null) from public.lab_calc_assignments a
 join public.students s on s.id=a.student_id and a.teacher_id=s.teacher_id where s.id=p_student
$$;
create function public.lab__teacher_allowed() returns boolean language sql stable as $$ select auth.uid()='bbbbbbbb-0000-0000-0000-000000000002'::uuid $$;
\ir ../../supabase/migrations/20261224_traversee_du_pion.sql
revoke all on function public.lab_teacher_assign(uuid,text,text) from public, anon, authenticated;
grant execute on function public.lab_teacher_assign(uuid,text,text) to authenticated;
update public.echecs_test_fixture set cfg=jsonb_set(cfg,'{calcPaths,classes,44444444-0000-0000-0000-000000000004,chess}','["tour"]');
set role anon;
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','traversee',5,5)$$, 'un parcours personnalisé ne reçoit pas une étape non choisie');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','echecs','traversee')$$, 'pas d’attribution par un élève');
reset role;
update public.echecs_test_fixture set cfg=jsonb_set(cfg,'{calcPaths,classes,44444444-0000-0000-0000-000000000004,chess}','["reperage","traversee","tour"]');
set role anon;
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','traversee',4,5) @> '{"success":true,"coins":1,"level":{"ok":1}}', 'traversée attribuée en parcours et enregistrée séparément');
select pg_temp.expect((public.lab_student_state(repeat('4',64))->'progress'->'levels'->'nombres:c5'->>'ok')::int=2, 'les acquis précédents restent intacts');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','traversee',4,4)$$, 'exactement 5 situations');
reset role;
update public.echecs_test_fixture set cfg=jsonb_set(cfg,'{calcPaths,classes,44444444-0000-0000-0000-000000000004,chess}','["tour"]');
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select pg_temp.expect_fail($$select public.lab_teacher_assign('00000000-0000-0000-0000-000000000099','echecs','traversee')$$, 'élève hors périmètre');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','echecs','fou')$$, 'pas d’ouverture d’autres étapes en attribution directe');
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','echecs','traversee') @> '{"activity":"echecs","level":"traversee","done":false}', 'attribution ponctuelle');
select public.lab_teacher_assign('52000000-0000-0000-0000-000000000002','echecs','traversee');
reset role;
-- Chaque instruction ci-dessous est exécutée comme une transaction autonome, comme le RPC.
set role anon;
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','traversee',3,5) @> '{"success":false,"coins":0}', '3/5 ne réussit pas');
select pg_temp.expect(not (public.lab__assignment('54000000-0000-0000-0000-000000000004')->>'done')::boolean, 'l’exercice reste à faire');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'echecs','traversee',4,5) @> '{"success":true,"coins":1,"level":{"ok":2}}', 'succès ponctuel enregistré');
select pg_temp.expect((public.lab__assignment('54000000-0000-0000-0000-000000000004')->>'done')::boolean, 'attribution terminée à 4/5');
select pg_temp.expect(public.lab_student_submit_round(repeat('2',64),gen_random_uuid(),'echecs','traversee',5,5) @> '{"success":true,"home":true,"coins":0}', 'maison : entraînement sans gain');
select pg_temp.expect(not (public.lab__assignment('52000000-0000-0000-0000-000000000002')->>'done')::boolean, 'maison : l’exercice reste à faire en classe');
select pg_temp.expect((public.lab_student_state(repeat('2',64))->>'wheels')::int=0, 'maison : pas de roue');
reset role;
