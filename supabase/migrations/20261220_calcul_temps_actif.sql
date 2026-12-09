-- Temps de travail dans le Zoo de Calcul (demandé par Gabriel le 09/12/2026, pour « La classe en chiffres » de Ma classe du Calcul).
-- Le Zoo de Lecture compte déjà le temps actif (stats.days) ; le Calcul n'enregistrait que l'heure des séries.
-- La tablette envoie au plus une fois par minute les secondes pendant lesquelles l'élève a touché l'écran ;
-- le serveur les range dans lab_calc_progress.progress -> 'days' = {"AAAA-MM-JJ": secondes} (45 jours gardés, jour de Paris).
-- Rien n'est compté en Mode Maison (le temps de classe ne contient pas le travail à la maison).
create or replace function public.lab_student_time(p_token text, p_secs integer)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare v uuid; v_state public.lab_calc_progress; v_prog jsonb; v_days jsonb; v_day text; v_last timestamptz; v_max integer; v_secs integer;
begin
  v := public.lab__require_student(p_token);
  if p_secs is null or p_secs < 1 then return; end if;
  insert into public.lab_calc_progress(student_id) values (v) on conflict (student_id) do nothing;
  select * into v_state from public.lab_calc_progress where student_id = v for update;
  if public.zoo__student_mode(v, now()) = 'home' then return; end if;
  v_prog := coalesce(v_state.progress, '{}'::jsonb);
  -- jamais plus de secondes que de temps écoulé depuis le dernier envoi (+ 5 s), 120 s au plus par envoi
  v_last := case when coalesce(v_prog->>'daysAt', '') ~ '^[0-9]{4}-' then (v_prog->>'daysAt')::timestamptz else null end;
  v_max := case when v_last is null then 120 else least(120, greatest(0, floor(extract(epoch from now() - v_last))::integer) + 5) end;
  v_secs := least(p_secs, v_max);
  if v_secs < 1 then return; end if;
  v_day := to_char(now() at time zone 'Europe/Paris', 'YYYY-MM-DD');
  v_days := case when jsonb_typeof(v_prog->'days') = 'object' then v_prog->'days' else '{}'::jsonb end;
  v_days := v_days || jsonb_build_object(v_day, least(coalesce((v_days->>v_day)::integer, 0) + v_secs, 43200));
  select coalesce(jsonb_object_agg(k, v_days->k), '{}'::jsonb) into v_days from (
    select k from jsonb_object_keys(v_days) k order by k desc limit 45) s;
  v_prog := v_prog || jsonb_build_object('days', v_days, 'daysAt', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'));
  update public.lab_calc_progress set progress = v_prog where student_id = v;
end $function$;
revoke all on function public.lab_student_time(text, integer) from public;
grant execute on function public.lab_student_time(text, integer) to anon, authenticated;
