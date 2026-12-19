-- « Insérer un exercice de maths » : les étapes du cahier de maths (Je lis les cubes « qc… », Je trouve le voisin « qv… »,
-- Je décompose « qd… ») deviennent attribuables. Le serveur les range déjà sous « addition » (comme les séries enregistrées).
-- Seule la liste des étapes acceptées par lab_teacher_assign change : aucune table, aucune ligne, aucune autre fonction modifiée.
-- Retour arrière : réappliquer la définition de 20261224_traversee_du_pion.sql (même fonction sans les trois lignes « q… »).
CREATE OR REPLACE FUNCTION public.lab_teacher_assign(p_student uuid, p_activity text, p_level text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not public.lab__teacher_allowed() then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  perform 1 from public.students s
    where s.id = p_student and s.teacher_id = auth.uid() and s.ghosted_at is null for share;
  if not found then raise exception 'Élève hors de votre classe' using errcode = '42501'; end if;
  if p_activity is null and p_level is null then
    delete from public.lab_calc_assignments where student_id = p_student and teacher_id = auth.uid();
    return null;
  end if;
  if not coalesce(case p_activity
    when 'nombres' then p_level in ('n0','n1','n2','n3','d20','d30','d40','d50','n4','n5','n6','n7','n8','n9','n10','n11')
    when 'addition' then p_level in ('a0','a1','a2','ad10','a3','a4','a6','a5','a7','ap20','ap30','ac30','ap40','ap50','ap60','ap70','ap80','ap90','a8',
      'qc5','qc10','qc16','qc20','qc29','qc39','qc49','qc59','qc69','qc79','qc89','qc99',
      'qv5','qv10','qv16','qv20','qv29','qv39','qv49','qv59','qv69','qv79','qv89','qv99',
      'qd29','qd39','qd49','qd59','qd69','qd79','qd89','qd99')
    when 'soustraction' then p_level in ('s0','s1','s2','s3','s4','s5','sp20','sp30','sc30','sp40','sp50','sp60','sp70','sp80','sp90')
    when 'echecs' then p_level = 'traversee'
    else false end, false)
  then raise exception 'Exercice inconnu'; end if;
  insert into public.lab_calc_assignments(student_id, teacher_id, activity, level)
    values (p_student, auth.uid(), p_activity, p_level)
    on conflict (student_id) do update
      set teacher_id = excluded.teacher_id, activity = excluded.activity, level = excluded.level,
          assigned_at = excluded.assigned_at, completed_at = null;
  return public.lab__assignment(p_student);
end $function$;
