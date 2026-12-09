-- Mode Maison, étape 4 : scores des jeux et cadeaux protégés par le serveur.
-- En Mode Maison : student_submit_score n'écrit rien (ni record officiel, ni pièces, ni classement) ;
-- student_claim_coins / _credits / _vouchers / _level laissent tout en attente (versé au retour en classe).
-- student_save_progress_v2 : des données chargées en Mode Maison ne deviennent jamais officielles,
-- même si la protection est désactivée entre-temps (avant : seulement refusé en Mode Classe).
-- Sans effet pour les classes non réglées (mode « legacy »). Voir docs/mode-maison/.
create or replace function public.student_claim_coins(p_token text, p_version bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_student uuid; v_pending integer; v_version bigint; v_progress jsonb; v_coins integer;
begin
  select ss.student_id into v_student from public.student_sessions ss
   where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now();
  if v_student is null then raise exception 'Session expirée'; end if;
  -- Mode Maison : rien n'est versé, tout reste en attente pour le retour en classe
  if public.zoo__student_mode(v_student, now()) = 'home' then
    return jsonb_build_object('claimed', 0, 'home', true,
      'version', coalesce((select sync_version from public.student_progress where student_id = v_student), 0));
  end if;
  select pending_coins, sync_version, progress into v_pending, v_version, v_progress
    from public.student_progress where student_id = v_student for update;
  if not found or v_pending = 0 then
    return jsonb_build_object('claimed', 0, 'version', coalesce(v_version, 0));
  end if;
  if v_version is distinct from p_version then raise exception 'SYNC_CONFLICT'; end if;
  v_coins := case when jsonb_typeof(v_progress->'coins') = 'number'
                  then floor((v_progress->>'coins')::numeric)::int else 0 end + v_pending;
  update public.student_progress
     set progress = progress || jsonb_build_object('coins', v_coins), pending_coins = 0,
         sync_version = sync_version + 1
   where student_id = v_student
  returning sync_version into v_version;
  return jsonb_build_object('claimed', v_pending, 'coins', v_coins, 'version', v_version);
end $$;
create or replace function public.student_claim_credits(p_token text, p_version bigint) returns jsonb language plpgsql security definer set search_path to ''
as $$ declare v_student uuid; v_pending integer; v_version bigint; v_progress jsonb; v_credits integer;
begin
  select ss.student_id into v_student from public.student_sessions ss
   where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now();
  if v_student is null then raise exception 'Session expirée'; end if;
  -- Mode Maison : rien n'est versé, tout reste en attente pour le retour en classe
  if public.zoo__student_mode(v_student, now()) = 'home' then
    return jsonb_build_object('claimed', 0, 'home', true,
      'version', coalesce((select sync_version from public.student_progress where student_id = v_student), 0));
  end if;
  select pending_credits, sync_version, progress into v_pending, v_version, v_progress
    from public.student_progress where student_id = v_student for update;
  if not found or v_pending = 0 then
    return jsonb_build_object('claimed', 0, 'version', coalesce(v_version, 0));
  end if;
  if v_version is distinct from p_version then raise exception 'SYNC_CONFLICT'; end if;
  v_credits := case when jsonb_typeof(v_progress->'credits') = 'number'
                    then floor((v_progress->>'credits')::numeric)::int else 0 end + v_pending;
  update public.student_progress
     set progress = progress || jsonb_build_object('credits', v_credits), pending_credits = 0, sync_version = sync_version + 1
   where student_id = v_student
  returning sync_version into v_version;
  return jsonb_build_object('claimed', v_pending, 'credits', v_credits, 'version', v_version);
end $$;
create or replace function public.student_claim_vouchers(p_token text, p_version bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_student uuid; v_given jsonb; v_version bigint; v_progress jsonb; v_vouchers jsonb;
begin
  select ss.student_id into v_student from public.student_sessions ss
   where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now();
  if v_student is null then raise exception 'Session expirée'; end if;
  -- Mode Maison : rien n'est versé, tout reste en attente pour le retour en classe
  if public.zoo__student_mode(v_student, now()) = 'home' then
    return jsonb_build_object('claimed', 0, 'home', true,
      'version', coalesce((select sync_version from public.student_progress where student_id = v_student), 0));
  end if;
  select given_vouchers, sync_version, progress into v_given, v_version, v_progress
    from public.student_progress where student_id = v_student for update;
  if not found or jsonb_array_length(coalesce(v_given, '[]'::jsonb)) = 0 then
    return jsonb_build_object('claimed', 0, 'version', coalesce(v_version, 0));
  end if;
  if v_version is distinct from p_version then raise exception 'SYNC_CONFLICT'; end if;
  select coalesce(jsonb_agg(case when v ? 'id' and v_given ? (v->>'id') then v || '{"done": true}'::jsonb else v end), '[]'::jsonb)
    into v_vouchers
    from jsonb_array_elements(case when jsonb_typeof(v_progress->'vouchers') = 'array' then v_progress->'vouchers' else '[]'::jsonb end) v;
  update public.student_progress
     set progress = progress || jsonb_build_object('vouchers', v_vouchers), given_vouchers = '[]'::jsonb,
         sync_version = sync_version + 1
   where student_id = v_student
  returning sync_version into v_version;
  return jsonb_build_object('claimed', jsonb_array_length(v_given), 'ids', v_given, 'version', v_version);
end $$;
create or replace function public.student_claim_level(p_token text, p_version bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_student uuid; v_pending jsonb; v_version bigint; v_progress jsonb; v_results jsonb; v_listen jsonb; e jsonb; v_ts bigint;
begin
  select ss.student_id into v_student from public.student_sessions ss
   where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now();
  if v_student is null then raise exception 'Session expirée'; end if;
  -- Mode Maison : rien n'est versé, tout reste en attente pour le retour en classe
  if public.zoo__student_mode(v_student, now()) = 'home' then
    return jsonb_build_object('claimed', 0, 'home', true,
      'version', coalesce((select sync_version from public.student_progress where student_id = v_student), 0));
  end if;
  select pending_level, sync_version, progress into v_pending, v_version, v_progress
    from public.student_progress where student_id = v_student for update;
  if not found or jsonb_array_length(coalesce(v_pending, '[]'::jsonb)) = 0 then
    return jsonb_build_object('claimed', 0, 'version', coalesce(v_version, 0));
  end if;
  if v_version is distinct from p_version then raise exception 'SYNC_CONFLICT'; end if;
  v_results := case when jsonb_typeof(v_progress->'results') = 'array' then v_progress->'results' else '[]'::jsonb end;
  v_listen := case when jsonb_typeof(v_progress->'listen') = 'object' then v_progress->'listen' else '{}'::jsonb end;
  if jsonb_typeof(v_listen->'done') is distinct from 'object' then v_listen := jsonb_set(v_listen, '{done}', '{}'::jsonb, true); end if;
  if jsonb_typeof(v_listen->'passes') is distinct from 'object' then v_listen := jsonb_set(v_listen, '{passes}', '{}'::jsonb, true); end if;
  v_ts := (extract(epoch from now()) * 1000)::bigint;
  for e in select * from jsonb_array_elements(v_pending) loop
    if e->>'k' = 'l' then
      if (e->>'on')::boolean then
        v_listen := jsonb_set(v_listen, '{done}', (v_listen->'done') || jsonb_build_object(e->>'sound', true), true);
      else
        v_listen := jsonb_set(jsonb_set(v_listen, '{done}', (v_listen->'done') - (e->>'sound'), true),
                              '{passes}', (v_listen->'passes') || jsonb_build_object(e->>'sound', 0), true);
      end if;
    elsif (e->>'on')::boolean then
      v_results := v_results || jsonb_build_array(jsonb_build_object('id', gen_random_uuid()::text, 'sid', v_student,
        'sound', e->>'sound', 'k', e->>'k', 'n', 0, 'e', 0, 't', 0, 'mclm', (e->>'mclm')::numeric, 'ts', v_ts, 'src', 'adj', 'adj', true));
    else
      select coalesce(jsonb_agg(case when r->>'sound' = e->>'sound' and r->>'k' = e->>'k' and coalesce(r->>'src', '') <> 'train'
                                     then r || '{"void": true}'::jsonb else r end), '[]'::jsonb)
        into v_results from jsonb_array_elements(v_results) r;
    end if;
  end loop;
  update public.student_progress
     set progress = progress || jsonb_build_object('results', v_results, 'listen', v_listen), pending_level = '[]'::jsonb,
         sync_version = sync_version + 1
   where student_id = v_student
  returning sync_version into v_version;
  return jsonb_build_object('claimed', jsonb_array_length(v_pending), 'results', v_results, 'listen', v_listen, 'version', v_version);
end $$;
create or replace function public.student_submit_score(p_token text, p_game text, p_value numeric, p_version bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_student uuid; v_teacher uuid; v_class uuid; v_mode text; v_lo numeric; v_hi numeric;
  v_progress jsonb; v_version bigint; v_old jsonb; v_prev numeric; v_better boolean;
  v_count int; v_abs_val numeric; v_abs_nick text; v_abs_avatar text; v_abs_mine boolean;
  v_absolute boolean := false; v_gain int := 0; v_coins int; v_entry jsonb;
begin
  select s.id, s.teacher_id, s.class_id into v_student, v_teacher, v_class
  from public.student_sessions ss join public.students s on s.id = ss.student_id
  where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now();
  if v_student is null then raise exception 'Session expirée'; end if;

  select g.mode, g.lo, g.hi into v_mode, v_lo, v_hi from (values
    ('memory', 'min', 6, 500), ('order', 'min', 0, 600), ('safari', 'min', 1, 600000),
    ('catch', 'max', 0, 200), ('count', 'max', 0, 6000), ('simon', 'max', 0, 25),
    ('stack', 'max', 0, 200), ('tiles', 'max', 0, 400), ('tiles_e', 'max', 0, 400), ('snake', 'max', 0, 200),
    ('flap', 'max', 0, 150)) g(id, mode, lo, hi)
  where g.id = p_game;
  if v_mode is null then raise exception 'Jeu inconnu'; end if;
  if p_value is null or p_value <> trunc(p_value) or p_value < v_lo or p_value > v_hi then
    raise exception 'Score invalide';
  end if;

  -- Mode Maison : le score n'est pas enregistré (ni record, ni pièces, ni classement) ; on renvoie l'état officiel
  if public.zoo__student_mode(v_student, now()) = 'home' then
    select progress, sync_version into v_progress, v_version from public.student_progress where student_id = v_student;
    return jsonb_build_object('record', false, 'first', false, 'prev', null, 'absolute', false, 'gain', 0, 'home', true,
      'coins', case when jsonb_typeof(v_progress->'coins') = 'number' then floor((v_progress->>'coins')::numeric)::int else 0 end,
      'entry', coalesce(v_progress->'hi'->p_game, '{"best":null,"last":null,"n":0}'::jsonb),
      'version', coalesce(v_version, 0), 'prevAbs', null);
  end if;

  -- un seul « record absolu » à la fois par classe et par jeu
  perform pg_advisory_xact_lock(hashtextextended(v_class::text || ':' || p_game, 0));

  select progress, sync_version into v_progress, v_version
  from public.student_progress where student_id = v_student for update;
  if not found then
    if coalesce(p_version, 0) <> 0 then raise exception 'SYNC_CONFLICT'; end if;
    v_progress := '{}'::jsonb; v_version := 0;
  elsif v_version is distinct from p_version then
    raise exception 'SYNC_CONFLICT';
  end if;

  v_old := v_progress->'hi'->p_game;
  v_prev := case when jsonb_typeof(v_old->'best') = 'number' then (v_old->>'best')::numeric end;
  v_better := case when v_prev is null then (v_mode = 'min' or p_value > 0)
                   when v_mode = 'min' then p_value < v_prev
                   else p_value > v_prev end;

  -- record de la classe AVANT ce score (même règle que student_get_class_records)
  select count(*) into v_count from public.students where class_id = v_class;
  if v_better and v_count >= 2 then
    select x.val, x.nickname, x.avatar, x.mine into v_abs_val, v_abs_nick, v_abs_avatar, v_abs_mine
    from (
      select (p.progress->'hi'->p_game->>'best')::numeric as val, s.nickname,
             coalesce(nullif(p.progress->>'avatar', ''), s.avatar) as avatar, s.id = v_student as mine,
             case when jsonb_typeof(p.progress->'hi'->p_game->'bts') = 'number'
                  then (p.progress->'hi'->p_game->>'bts')::numeric else 0 end as ts
      from public.students s join public.student_progress p on p.student_id = s.id
      where s.class_id = v_class
        and jsonb_typeof(p.progress->'hi'->p_game->'best') = 'number'
    ) x
    where x.val between v_lo and v_hi and (v_mode = 'min' or x.val > 0)
    order by case when v_mode = 'min' then x.val end asc,
             case when v_mode = 'max' then x.val end desc,
             x.ts asc
    limit 1;
    v_absolute := v_abs_val is not null and
      case when v_mode = 'min' then p_value < v_abs_val else p_value > v_abs_val end;
  end if;
  v_gain := case when v_absolute and not coalesce(v_abs_mine, false) then 10
                 when v_better and v_prev is not null then 3 else 0 end;   -- 10 : record pris à un camarade ; 3 : record perso battu (y compris son propre record de classe)

  v_entry := jsonb_build_object(
    'best', case when v_better then p_value else v_prev end,
    'last', p_value,
    'n', case when jsonb_typeof(v_old->'n') = 'number' then floor((v_old->>'n')::numeric)::int else 0 end + 1,
    'bts', case when v_better then floor(extract(epoch from clock_timestamp()) * 1000)::bigint
                when jsonb_typeof(v_old->'bts') = 'number' then (v_old->>'bts')::numeric end);
  v_coins := case when jsonb_typeof(v_progress->'coins') = 'number' then floor((v_progress->>'coins')::numeric)::int else 0 end + v_gain;
  v_progress := v_progress || jsonb_build_object(
    'hi', coalesce(v_progress->'hi', '{}'::jsonb) || jsonb_build_object(p_game, v_entry),
    'coins', v_coins);

  insert into public.student_progress(student_id, teacher_id, progress, sync_version)
  values (v_student, v_teacher, v_progress, 1)
  on conflict (student_id) do update
    set progress = excluded.progress, sync_version = public.student_progress.sync_version + 1, updated_at = now()
  returning sync_version into v_version;

  return jsonb_build_object(
    'record', v_better, 'first', v_better and v_prev is null, 'prev', v_prev,
    'absolute', v_absolute, 'gain', v_gain, 'coins', v_coins, 'entry', v_entry, 'version', v_version,
    'prevAbs', case when v_absolute then jsonb_build_object(
      'value', v_abs_val, 'nickname', v_abs_nick, 'avatar', v_abs_avatar, 'mine', v_abs_mine) end);
end $function$;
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
 -- Hors Mode Maison (classe ou historique) : des données chargées en Mode Maison ne deviennent jamais officielles (la tablette recharge).
 if v_loaded = 'home' then raise exception 'SYNC_CONFLICT'; end if;
 insert into public.student_progress(student_id,teacher_id,progress,sync_version) values(v_student,v_teacher,p_progress,1)
 on conflict(student_id) do update set progress=excluded.progress,sync_version=public.student_progress.sync_version+1,updated_at=now()
 where public.student_progress.sync_version=p_version
 returning sync_version into v_version;
 if v_version is null then raise exception 'SYNC_CONFLICT'; end if;
 return v_version;
end $$;
