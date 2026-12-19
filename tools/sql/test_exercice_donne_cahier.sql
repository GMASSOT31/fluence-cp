-- Après test_traversee_du_pion.sql, dans la base locale jetable uniquement.
-- « Insérer un exercice de maths » : étapes du cahier de maths (qc…, qv…, qd…) attribuables, migration 20261229.
-- La base jetable n’a pas ces deux lectures (migration 20261121, inchangées) : recopiées telles quelles pour l’essai.
create function public.lab_student_assignment(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.lab__assignment(public.lab__require_student(p_token))
$$;
create function public.lab_teacher_assignments() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.lab__teacher_allowed() then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_object_agg(a.student_id, public.lab__assignment(a.student_id))
    from public.lab_calc_assignments a
    join public.students s on s.id = a.student_id and s.teacher_id = a.teacher_id
    where a.teacher_id = auth.uid() and s.ghosted_at is null
  ), '{}'::jsonb);
end $$;
grant execute on function public.lab_student_assignment(text) to anon, authenticated;
grant execute on function public.lab_teacher_assignments() to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qv10')$$, 'AVANT la migration : le serveur refuse une étape du cahier (la migration est donc indispensable)');
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','a0') @> '{"activity":"addition","level":"a0","done":false}', 'avant : ancienne étape acceptée');
reset role;
\ir ../../supabase/migrations/20261229_exercice_donne_cahier_maths.sql
revoke all on function public.lab_teacher_assign(uuid,text,text) from public, anon, authenticated;
grant execute on function public.lab_teacher_assign(uuid,text,text) to authenticated;
set role anon;
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qv10')$$, 'pas d’attribution sans compte enseignant');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
-- anciens identifiants : inchangés
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','nombres','n0') @> '{"activity":"nombres","level":"n0"}', 'ancien : nombres n0');
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','a8') @> '{"activity":"addition","level":"a8"}', 'ancien : addition a8');
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','soustraction','sp90') @> '{"activity":"soustraction","level":"sp90"}', 'ancien : soustraction sp90');
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','echecs','traversee') @> '{"activity":"echecs","level":"traversee"}', 'ancien : échecs traversée');
-- nouveaux identifiants : les 32 étapes, rien d’autre
select pg_temp.expect((select count(*) from unnest(array['qc5','qc10','qc16','qc20','qc29','qc39','qc49','qc59','qc69','qc79','qc89','qc99',
  'qv5','qv10','qv16','qv20','qv29','qv39','qv49','qv59','qv69','qv79','qv89','qv99','qd29','qd39','qd49','qd59','qd69','qd79','qd89','qd99']) l
  where public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition',l) @> jsonb_build_object('activity','addition','level',l,'done',false)) = 32, 'nouveau : les 32 étapes du cahier acceptées');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qv11')$$, 'étape inexistante du voisin refusée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qd20')$$, 'décomposition sous 21 refusée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qc0')$$, 'cubes : étape inconnue refusée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qx10')$$, 'famille inconnue refusée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','voisin','qv10')$$, 'nom d’activité du navigateur refusé');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','soustraction','qv10')$$, 'étape du cahier sous une autre activité refusée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','x2a')$$, 'tables : toujours pas par ce chemin');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','echecs','fou')$$, 'échecs : toujours la seule traversée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition',null)$$, 'étape absente refusée');
select pg_temp.expect_fail($$select public.lab_teacher_assign('00000000-0000-0000-0000-000000000099','addition','qv10')$$, 'élève hors de la classe de l’enseignant refusé');
-- l’exercice donné : le voisin de 0 à 10
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004','addition','qv10') @> '{"activity":"addition","level":"qv10","done":false}', 'attribution du voisin de 0 à 10');
reset role;
select pg_temp.expect((select count(*) from public.lab_calc_assignments where student_id='54000000-0000-0000-0000-000000000004') = 1, 'un seul exercice par élève (remplacé, pas ajouté)');
set role anon;
select pg_temp.expect(public.lab_student_assignment(repeat('4',64)) @> '{"activity":"addition","level":"qv10","done":false}', 'l’élève reçoit l’étape choisie');
select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'addition','qv5',10,10);
select pg_temp.expect(not (public.lab__assignment('54000000-0000-0000-0000-000000000004')->>'done')::boolean, 'une autre étape du voisin réussie ne termine pas l’exercice');
select public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'addition','qc10',10,10);
select pg_temp.expect(not (public.lab__assignment('54000000-0000-0000-0000-000000000004')->>'done')::boolean, 'une autre activité au même domaine ne le termine pas');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'addition','qv10',5,10) @> '{"success":false}', 'série ratée (5 sur 10)');
select pg_temp.expect(not (public.lab__assignment('54000000-0000-0000-0000-000000000004')->>'done')::boolean, 'série ratée : l’exercice reste à faire');
select pg_temp.expect(public.lab_student_submit_round(repeat('4',64),gen_random_uuid(),'addition','qv10',9,10) @> '{"success":true}', 'série réussie (9 sur 10)');
select pg_temp.expect((public.lab__assignment('54000000-0000-0000-0000-000000000004')->>'done')::boolean, 'série réussie : exercice terminé par le serveur');
select pg_temp.expect((public.lab_student_state(repeat('4',64))->'progress'->'levels'->'addition:qv10'->>'ok')::int = 1, 'la réussite est dans la progression de l’élève');
select pg_temp.expect((public.lab_student_state(repeat('4',64))->'progress'->'levels'->'nombres:c5'->>'ok')::int = 2, 'les acquis précédents restent intacts');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select pg_temp.expect(public.lab_teacher_assignments()->'54000000-0000-0000-0000-000000000004' @> '{"activity":"addition","level":"qv10","done":true}', 'l’enseignant voit l’exercice réussi');
select pg_temp.expect(public.lab_teacher_assign('54000000-0000-0000-0000-000000000004',null,null) is null, 'retrait de l’exercice');
reset role;
select pg_temp.expect((select count(*) from public.lab_calc_assignments where student_id='54000000-0000-0000-0000-000000000004') = 0, 'plus d’exercice donné');
