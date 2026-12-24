-- Modes Simple et Expert, lot 1b (24/12/2026) : les maths sans demande.
-- Chaque compte enseignant reçoit d'office l'accès au Zoo de Calcul pour lui et ses élèves
-- (une ligne lab_access 'teacher' / 'self_and_students', comme celle que l'admin accordait à la main).
-- Additif : aucune table, colonne ni fonction existante n'est modifiée ; rien n'est supprimé.
-- Un accès retiré volontairement par l'admin (revoked_at) n'est PAS rétabli : sa ligne existe, on n'y touche pas.
-- Pour revenir en arrière : drop trigger zoo_maths_d_office on public.teachers; (les accès déjà donnés restent, retirables par l'admin).

create or replace function public.zoo__maths_d_office()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.lab_access(subject_kind, subject_id, scope, note)
    values ('teacher', new.id, 'self_and_students', 'd''office')
    on conflict (subject_kind, subject_id) do nothing;
  return new;
end $function$;

revoke all on function public.zoo__maths_d_office() from public, anon, authenticated;

drop trigger if exists zoo_maths_d_office on public.teachers;
create trigger zoo_maths_d_office after insert on public.teachers
  for each row execute function public.zoo__maths_d_office();

-- Comptes déjà inscrits qui n'ont jamais eu de ligne d'accès
insert into public.lab_access(subject_kind, subject_id, scope, note)
  select 'teacher', t.id, 'self_and_students', 'd''office'
  from public.teachers t
  on conflict (subject_kind, subject_id) do nothing;
