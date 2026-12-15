-- Mode hors classe (demande Studioy #547), étape 2 : Zoo de Calcul.
-- NON APPLIQUÉE : accord de Gabriel avant toute application, après 20261225_mode_hors_classe.sql.
-- En mode « home », le serveur range déjà les séries à part (practice), sans pièce, sans roue et sans terminer
-- l'exercice donné (20261218). En mode hors classe, il refuse en plus toute série qui n'est pas l'exercice donné
-- à l'élève : le parcours est en pause, même par un appel direct. Une série refusée n'écrit rien (tout est annulé).
-- Un déclencheur suffit : lab_student_submit_round et lab__gs_round ne sont pas modifiées.

create function public.lab__outside_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_class uuid;
begin
  select s.class_id into v_class from public.students s where s.id = new.student_id;
  if coalesce((public.zoo__mode_info(v_class, new.student_id, now())->>'out')::boolean, false)
    and not exists (select 1 from public.lab_calc_assignments a join public.students s on s.id = a.student_id and s.teacher_id = a.teacher_id
      where a.student_id = new.student_id and a.activity = new.activity and a.level = new.level and a.completed_at is null) then
    raise exception 'HORS_CLASSE' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger lab_calc_outside_guard before insert on public.lab_calc_rounds
  for each row when (new.practice) execute function public.lab__outside_guard();

revoke all on function public.lab__outside_guard() from public, anon, authenticated;
