-- Zoo de Calcul : échecs en parcours CP, seulement sur attribution.
-- Cinq réponses, quatre bonnes ; mêmes pièces, étoiles, roue et Mode Maison.

create or replace function public.lab_student_submit_round(p_token text, p_round uuid, p_activity text, p_level text, p_correct integer, p_total integer, p_stats jsonb default '{}'::jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v uuid; v_prog jsonb; v_cur jsonb; v_key text; v_pass integer; v_ok boolean; v_coins integer := 0; v_today integer; v_new jsonb; v_ins integer;
  v_rp integer; v_h integer; v_ms integer; v_state public.lab_calc_progress; v_hist jsonb; v_nums jsonb; v_calcs jsonb; x text; v_shared boolean := false;
  v_home boolean; v_x boolean; v_paths jsonb; v_path jsonb; v_class text; v_teacher_cfg jsonb;
begin
  v := public.lab__require_student(p_token);
  if p_round is null or p_activity is null or p_activity not in ('nombres', 'addition', 'soustraction', 'gs', 'resous', 'compare', 'place', 'echecs') or p_level !~ '^[a-z0-9_-]{1,20}$'
     or p_total is null or p_total < 1 or p_total > 20 + 40 * (p_activity in ('resous', 'compare', 'place'))::integer or p_correct is null or p_correct < 0 or p_correct > p_total
     or p_stats is null or jsonb_typeof(p_stats) <> 'object' or pg_catalog.octet_length(p_stats::text) > 500 then
    raise exception 'Données invalides';
  end if;
  if p_activity = 'echecs' then
    v_teacher_cfg := public.student_get_teacher_settings(p_token);
    v_paths := v_teacher_cfg->'calcPaths';
    select class_id::text into v_class from public.students where id = v;
    v_path := coalesce(v_paths->'students'->(v::text), v_paths->'classes'->v_class);
    if p_total <> 5 or p_level is null or p_level not in ('reperage','placement','tour','fou','dame','roi','pion','cavalier')
       or not coalesce(v_path->'steps' ? 'echecs', false)
       or coalesce(v_teacher_cfg->'tracks'->(v::text)->>'calcul', 'cp') in ('gs','ce1')
       or (jsonb_typeof(v_path->'chess') = 'array' and v_path->'chess' <> '[]'::jsonb and not (v_path->'chess' ? p_level)) then
      raise exception 'Étape d’échecs indisponible';
    end if;
  end if;
  v_rp :=least(greatest(coalesce((p_stats->>'replays')::integer, 0), 0), 500);
  v_h := least(greatest(coalesce((p_stats->>'helps')::integer, 0), 0), 500);
  v_ms := least(greatest(coalesce((p_stats->>'ms')::integer, 0), 0), 120000);
  insert into public.lab_calc_progress(student_id) values (v) on conflict (student_id) do nothing;
  select * into v_state from public.lab_calc_progress where student_id = v for update;
  if exists (select 1 from public.lab_calc_rounds where student_id = v and round_id = p_round) then
    return jsonb_build_object('inserted', false, 'coins', 0, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  if p_activity = 'gs' then return public.lab__gs_round(v, p_round, p_level, p_correct, p_total, p_stats); end if;
  v_home := public.zoo__student_mode(v, now()) = 'home';
  select least(greatest(coalesce((public.zoo__calculation_settings(s.teacher_id,s.class_id)->>'pass')::integer, 80), 50), 100) into v_pass
    from public.students s where s.id = v;
  v_pass := coalesce(v_pass, 80);
  -- Activités ajoutées au parcours (Je résous, Je compare, Je place) : leur règle de réussite (nombre de questions, erreurs permises,
  -- minute de « Je compare ») est celle de l'exercice ; le Zoo l'applique et l'annonce dans p_stats.pass.
  v_x := p_activity in ('resous', 'compare', 'place');
  if p_activity = 'echecs' then v_ok := p_correct >= 4;
  elsif v_x then v_ok := coalesce(p_stats->>'pass', '') = 'true' and p_correct >= 1;
  else v_ok := p_correct * 100 >= v_pass * p_total; end if;
  select count(*) into v_today from public.lab_calc_rounds
    where student_id = v and coins > 0 and (created_at at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date;
  -- Mode Maison : aucune pièce
  if v_ok and (p_total >= 5 or v_x) and v_today < 10 and not v_home then v_coins := case when p_correct = p_total then 2 else 1 end; end if;
  insert into public.lab_calc_rounds(student_id, round_id, activity, level, correct, total, coins, practice) values (v, p_round, p_activity, p_level, p_correct, p_total, v_coins, v_home);
  if v_coins > 0 and public.lab__shared_wallet() then
    insert into public.student_progress(student_id, teacher_id, progress, sync_version, pending_coins)
      select v, s.teacher_id, '{}'::jsonb, 0, v_coins from public.students s where s.id = v
      on conflict (student_id) do update set pending_coins = least(public.student_progress.pending_coins + v_coins, 10000);
    v_shared := true;
  end if;
  v_key := p_activity || ':' || p_level;
  v_prog := coalesce(v_state.progress, '{}'::jsonb);
  if v_home then v_prog := public.lab__home_merge(v_prog, v_state.practice); end if;   -- Mode Maison : on continue l'entraînement
  v_cur := coalesce(v_prog->'levels'->v_key, '{}'::jsonb);
  v_new := jsonb_build_object(
    'r', coalesce((v_cur->>'r')::integer, 0) + 1, 'q', coalesce((v_cur->>'q')::integer, 0) + p_total,
    'c', coalesce((v_cur->>'c')::integer, 0) + p_correct, 'rp', coalesce((v_cur->>'rp')::integer, 0) + v_rp,
    'h', coalesce((v_cur->>'h')::integer, 0) + v_h, 'ms', v_ms,
    'ok', coalesce((v_cur->>'ok')::integer, 0) + case when v_ok then 1 else 0 end,
    'best', greatest(coalesce((v_cur->>'best')::integer, 0), p_correct * 100 / p_total), 'last', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'));
  select coalesce(jsonb_agg(e order by o), '[]'::jsonb) into v_hist from (
    select e, o from jsonb_array_elements(coalesce(v_prog->'hist', '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object('t', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'), 'k', v_key, 'c', p_correct, 'n', p_total, 'ok', v_ok))) with ordinality t(e, o)
    order by o desc limit 30) s;
  v_nums := case when jsonb_typeof(v_prog->'nums') = 'object' then v_prog->'nums' else '{}'::jsonb end;
  v_calcs := case when jsonb_typeof(v_prog->'calcs') = 'object' then v_prog->'calcs' else '{}'::jsonb end;
  if p_activity = 'nombres' and jsonb_typeof(p_stats->'nums') = 'array' and jsonb_array_length(p_stats->'nums') <= p_correct then
    for x in select jsonb_array_elements_text(p_stats->'nums') loop
      if x ~ '^[0-9]{1,3}$' and x::integer <= 100 then v_nums := v_nums || jsonb_build_object(x, least(coalesce((v_nums->>x)::integer, 0) + 1, 99)); end if;
    end loop;
  elsif p_activity <> 'nombres' and jsonb_typeof(p_stats->'calcs') = 'array' and jsonb_array_length(p_stats->'calcs') <= p_correct then
    for x in select jsonb_array_elements_text(p_stats->'calcs') loop
      if x ~ '^[0-9]{1,3}[+-][0-9]{1,3}$' and ((p_activity = 'addition' and x ~ '[+]') or (p_activity = 'soustraction' and x ~ '[-]'))
         and (v_calcs ? x or (select count(*) from jsonb_object_keys(v_calcs)) < 400) then
        v_calcs := v_calcs || jsonb_build_object(x, least(coalesce((v_calcs->>x)::integer, 0) + 1, 99));
      end if;
    end loop;
  end if;
  v_prog := jsonb_set(jsonb_set(jsonb_set(jsonb_set(v_prog, '{nums}', v_nums), '{calcs}', v_calcs), '{levels}', coalesce(v_prog->'levels', '{}'::jsonb) || jsonb_build_object(v_key, v_new)), '{hist}', v_hist);
  if v_home then
    -- Mode Maison : rien d'officiel ne change, la série est rangée dans l'entraînement
    update public.lab_calc_progress set practice = v_prog - 'gsw', practice_at = now() where student_id = v returning * into v_state;
    return jsonb_build_object('inserted', true, 'coins', 0, 'shared', false, 'success', v_ok, 'level', v_new, 'home', true,
      'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  update public.lab_calc_progress set progress = v_prog, test_coins = test_coins + case when v_shared then 0 else v_coins end, updated_at = now() where student_id = v
    returning * into v_state;
  return jsonb_build_object('inserted', true, 'coins', v_coins, 'shared', v_shared, 'success', v_ok, 'level', v_new, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
end $function$;
