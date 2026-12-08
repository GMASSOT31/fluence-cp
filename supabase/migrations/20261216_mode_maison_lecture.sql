-- Mode Maison, étape 2 : sauvegarde de la Lecture protégée.
-- En Mode Maison, la progression officielle (student_progress.progress) n'est plus modifiée :
-- le travail est rangé à part dans student_progress.practice. Sans effet pour les classes non réglées (mode « legacy »).
-- Continuité : une tablette qui a chargé ses données en Mode Maison ne peut pas les écrire en Mode Classe
-- (SYNC_CONFLICT → elle recharge la progression officielle). Voir docs/mode-maison/.

alter table public.student_progress add column practice jsonb, add column practice_at timestamptz;
alter table public.student_sessions add column loaded_mode text;   -- mode dans lequel cette tablette a chargé ses données

-- Chargement : renvoie en plus le mode et, en Mode Maison, la progression d'entraînement.
create or replace function public.student_get_progress_v2(p_token text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_hash text := encode(extensions.digest(p_token,'sha256'),'hex'); v_student uuid; v_class uuid; v_info jsonb; v_row public.student_progress;
begin
  select s.id, s.class_id into v_student, v_class from public.student_sessions ss join public.students s on s.id = ss.student_id
    where ss.token_hash = v_hash and ss.expires_at > now() limit 1;
  if v_student is null then return null; end if;
  v_info := public.zoo__mode_info(v_class, v_student, now());
  update public.student_sessions set loaded_mode = v_info->>'mode' where token_hash = v_hash and loaded_mode is distinct from v_info->>'mode';
  select * into v_row from public.student_progress where student_id = v_student;
  return jsonb_build_object('progress', coalesce(v_row.progress, '{}'::jsonb), 'version', coalesce(v_row.sync_version, 0),
      'mode', v_info->>'mode', 'why', v_info->>'why')
    || case when v_info->>'mode' = 'home' then jsonb_build_object('practice', v_row.practice, 'practice_at', v_row.practice_at) else '{}'::jsonb end;
end $$;

create or replace function public.student_save_progress_v2(p_token text, p_progress jsonb, p_version bigint) returns bigint
language plpgsql security definer set search_path to '' as $$
declare v_student uuid; v_teacher uuid; v_version bigint; v_hash text := encode(extensions.digest(p_token,'sha256'),'hex'); v_loaded text; v_mode text;
begin
 if p_progress is null or jsonb_typeof(p_progress)<>'object' or pg_catalog.octet_length(p_progress::text)>100000 then raise exception 'Progression invalide'; end if;
 -- fluence impossible (> 250 corrects/min) : score mis à 0 et marqué « fraud » (valeur d'origine conservée pour l'enseignant)
 if jsonb_typeof(p_progress->'results')='array' then
  p_progress := jsonb_set(p_progress,'{results}', coalesce((select jsonb_agg(case when jsonb_typeof(e)='object' and jsonb_typeof(e->'mclm')='number' and (e->>'mclm')::numeric>250 then e || jsonb_build_object('fraud',(e->>'mclm')::numeric,'mclm',0) else e end order by o) from jsonb_array_elements(p_progress->'results') with ordinality t(e,o)),'[]'::jsonb));
 end if;
 select ss.student_id,s.teacher_id,ss.loaded_mode into v_student,v_teacher,v_loaded from public.student_sessions ss join public.students s on s.id=ss.student_id where ss.token_hash=v_hash and ss.expires_at>now();
 if v_student is null then raise exception 'Session expirée'; end if;
 v_mode := public.zoo__student_mode(v_student, now());
 if v_mode = 'home' then
  -- Mode Maison : rien d'officiel ne change. Le travail va dans « practice », sans les clés économiques.
  p_progress := p_progress - array['coins','credits','wheels','vouchers','arcadeUnlocked','avatarStyle','hi','playLog','evos'];
  insert into public.student_progress(student_id,teacher_id,progress,sync_version,practice,practice_at) values(v_student,v_teacher,'{}'::jsonb,1,p_progress,now())
  on conflict(student_id) do update set practice=excluded.practice,practice_at=now(),sync_version=public.student_progress.sync_version+1
  where public.student_progress.sync_version=p_version
  returning sync_version into v_version;
  if v_version is null then raise exception 'SYNC_CONFLICT'; end if;
  update public.student_sessions set loaded_mode='home' where token_hash=v_hash and loaded_mode is distinct from 'home';
  return v_version;
 end if;
 -- Mode Classe : des données chargées en Mode Maison ne deviennent jamais officielles (la tablette recharge).
 if v_mode = 'class' and v_loaded = 'home' then raise exception 'SYNC_CONFLICT'; end if;
 insert into public.student_progress(student_id,teacher_id,progress,sync_version) values(v_student,v_teacher,p_progress,1)
 on conflict(student_id) do update set progress=excluded.progress,sync_version=public.student_progress.sync_version+1,updated_at=now()
 where public.student_progress.sync_version=p_version
 returning sync_version into v_version;
 if v_version is null then raise exception 'SYNC_CONFLICT'; end if;
 return v_version;
end $$;
