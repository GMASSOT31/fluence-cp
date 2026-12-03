-- Présence des élèves (« 📱 sur le Zoo » de Ma classe), 03/12/2026, demandé par Gabriel.
-- Le Zoo de Lecture, le Zoo de Calcul et la salle de jeux envoient « je suis là » au plus une fois par minute
-- tant que l'élève touche l'écran ou lit. Avant : seule la sauvegarde du Zoo de Lecture servait de signal,
-- les élèves du Zoo de Calcul n'apparaissaient jamais.
alter table public.student_sessions add column if not exists seen_at timestamptz;

create or replace function public.student_here(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.student_sessions set seen_at = now()
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and expires_at > now()
    and (seen_at is null or seen_at < now() - interval '20 seconds');
$$;

-- Dernier signe de présence de chaque élève demandé, pour son enseignant (ou l'admin)
create or replace function public.teacher_students_seen(p_students uuid[])
returns table(student_id uuid, seen_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select ss.student_id, max(ss.seen_at)
  from public.student_sessions ss
  join public.students s on s.id = ss.student_id
  where ss.student_id = any(p_students[1:200]) and ss.seen_at > now() - interval '1 hour'
    and (s.teacher_id = auth.uid() or public.is_zoo_admin())
  group by ss.student_id;
$$;

revoke all on function public.student_here(text) from public;
revoke all on function public.teacher_students_seen(uuid[]) from public, anon;
grant execute on function public.student_here(text) to anon, authenticated;
grant execute on function public.teacher_students_seen(uuid[]) to authenticated;
