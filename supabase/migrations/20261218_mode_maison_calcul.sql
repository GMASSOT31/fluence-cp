-- Mode Maison, étape 5 : Zoo de Calcul.
-- En Mode Maison, une série de calcul ne touche à rien d'officiel : elle est rangée dans lab_calc_progress.practice
-- (entraînement), ne rapporte ni pièce ni roue, ne termine pas l'exercice donné par l'enseignant.
-- L'élève voit « officiel + entraînement » (jamais en dessous de l'officiel) ; l'enseignant ne voit que l'officiel.
-- Sans effet pour les classes non réglées (mode « legacy »). Voir docs/mode-maison/.
-- Fonctions reprises de leur définition en ligne (pg_get_functiondef) du 09/12/2026.
alter table public.lab_calc_progress add column practice jsonb, add column practice_at timestamptz;
alter table public.lab_calc_rounds add column practice boolean not null default false;

create function public.lab__n(j jsonb, k text) returns integer language sql immutable set search_path = '' as $$
  select case when coalesce(j->>k, '') ~ '^[0-9]{1,9}$' then (j->>k)::integer else 0 end
$$;

-- Officiel + entraînement de la maison : pour chaque étape, la fiche la plus avancée ; jamais en dessous de l'officiel.
create function public.lab__home_merge(p jsonb, h jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare o jsonb := case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end; r jsonb; x jsonb; k text; a jsonb; b jsonb; s text;
begin
  if h is null or jsonb_typeof(h) <> 'object' then return o; end if;
  r := o || (h - 'gsw');
  -- étapes du CP / CE1 : le plus de réussites, puis le plus de séries
  x := case when jsonb_typeof(o->'levels') = 'object' then o->'levels' else '{}'::jsonb end;
  for k, b in select key, value from jsonb_each(case when jsonb_typeof(h->'levels') = 'object' then h->'levels' else '{}'::jsonb end) loop
    a := x->k;
    if a is null or public.lab__n(b, 'ok') > public.lab__n(a, 'ok')
       or (public.lab__n(b, 'ok') = public.lab__n(a, 'ok') and public.lab__n(b, 'r') > public.lab__n(a, 'r')) then
      x := x || jsonb_build_object(k, b);
    end if;
  end loop;
  r := r || jsonb_build_object('levels', x);
  -- nombres reconnus et calculs gagnés : le plus grand compteur
  foreach s in array array['nums', 'calcs'] loop
    x := case when jsonb_typeof(o->s) = 'object' then o->s else '{}'::jsonb end;
    for k, b in select key, value from jsonb_each(case when jsonb_typeof(h->s) = 'object' then h->s else '{}'::jsonb end) loop
      if public.lab__n(h->s, k) > public.lab__n(x, k) then x := x || jsonb_build_object(k, b); end if;
    end loop;
    r := r || jsonb_build_object(s, x);
  end loop;
  -- parcours GS : une étape validée l'emporte, sinon le plus de séries
  x := case when jsonb_typeof(o->'gs') = 'object' then o->'gs' else '{}'::jsonb end;
  for k, b in select key, value from jsonb_each(case when jsonb_typeof(h->'gs') = 'object' then h->'gs' else '{}'::jsonb end) loop
    a := x->k;
    if a is null or (nullif(b->>'val', '') is not null and nullif(a->>'val', '') is null)
       or ((nullif(b->>'val', '') is null) = (nullif(a->>'val', '') is null) and public.lab__n(b, 'r') > public.lab__n(a, 'r')) then
      x := x || jsonb_build_object(k, b);
    end if;
  end loop;
  if x <> '{}'::jsonb then r := r || jsonb_build_object('gs', x); end if;
  if coalesce(o->>'gsr', '') > coalesce(h->>'gsr', '') then r := r || jsonb_build_object('gsr', o->'gsr'); end if;
  return r;
end $$;
revoke all on function public.lab__n(jsonb, text), public.lab__home_merge(jsonb, jsonb) from public, anon, authenticated;

-- Une série faite à la maison ne termine pas l'exercice donné par l'enseignant.
create or replace function public.lab__complete_assignment()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if new.total > 0 and not new.practice then
    update public.lab_calc_assignments a
    set completed_at = new.created_at
    from public.students s
    where a.student_id = new.student_id and s.id = new.student_id and s.teacher_id = a.teacher_id
      and a.activity = new.activity and a.level = new.level
      and a.completed_at is null and new.created_at >= a.assigned_at
      and new.correct * 100 >= new.total * least(greatest(coalesce((public.zoo__calculation_settings(s.teacher_id,s.class_id)->>'pass')::integer, 80), 50), 100);
  end if;
  return new;
end $function$;

create or replace function public.lab__gs_round(v uuid, p_round uuid, p_level text, p_correct integer, p_total integer, p_stats jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_comp text := split_part(p_level, '-', 1); v_cfg jsonb; v_pass integer := 80; v_need integer := 2; v_ok boolean; v_aid boolean; v_was boolean;
  v_prog jsonb; v_gs jsonb; v_cur jsonb; v_new jsonb; v_gsh jsonb; v_hist jsonb; v_okn integer; v_ko integer; v_val text; v_validated boolean := false;
  v_h integer; v_now text := to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'); v_state public.lab_calc_progress;
  v_home boolean := public.zoo__student_mode(v, now()) = 'home';
begin
  select * into v_state from public.lab_calc_progress where student_id = v;
  v_prog := coalesce(v_state.progress, '{}'::jsonb);
  if v_home then v_prog := public.lab__home_merge(v_prog, v_state.practice); end if;   -- Mode Maison : on continue l'entraînement
  if p_level = 'rituel' then
    insert into public.lab_calc_rounds(student_id, round_id, activity, level, correct, total, coins, practice) values (v, p_round, 'gs', p_level, 0, p_total, 0, v_home);
    if v_home then
      update public.lab_calc_progress set practice = jsonb_set(v_prog, '{gsr}', to_jsonb(v_now)) - 'gsw', practice_at = now() where student_id = v;
    else
      update public.lab_calc_progress set progress = jsonb_set(v_prog, '{gsr}', to_jsonb(v_now)), updated_at = now() where student_id = v;
    end if;
    return jsonb_build_object('inserted', true, 'coins', 0, 'success', false, 'rituel', v_now, 'home', v_home);
  end if;
  if v_comp not in ('chiffres', 'ordre', 'denombre', 'compare', 'collec') or p_level !~ '^[a-z]+-[a-z0-9-]{1,14}$' then
    raise exception 'Données invalides';
  end if;
  v_gs := case when jsonb_typeof(v_prog->'gs') = 'object' then v_prog->'gs' else '{}'::jsonb end;
  if not (v_gs ? p_level) and (select count(*) from jsonb_object_keys(v_gs)) >= 80 then raise exception 'Données invalides'; end if;
  select coalesce(public.zoo__reading_settings(s.teacher_id), '{}'::jsonb) || coalesce(cp.settings, '{}'::jsonb) into v_cfg
    from public.students s left join public.zoo_class_pedagogy cp on cp.class_id = s.class_id and cp.subject = 'lecture' where s.id = v;
  v_cfg := case when jsonb_typeof(v_cfg->'gs'->'calcul'->v_comp) = 'object' then v_cfg->'gs'->'calcul'->v_comp else '{}'::jsonb end;
  if coalesce(v_cfg->>'seuil', '') ~ '^[0-9]{1,3}$' and (v_cfg->>'seuil')::integer between 50 and 100 then v_pass := (v_cfg->>'seuil')::integer; end if;
  if coalesce(v_cfg->>'series', '') ~ '^[0-9]$' and (v_cfg->>'series')::integer between 1 and 4 then v_need := (v_cfg->>'series')::integer; end if;
  v_ok := p_correct * 100 >= v_pass * p_total;
  v_h := least(greatest(coalesce((p_stats->>'helps')::integer, 0), 0), 500);
  v_cur := case when jsonb_typeof(v_gs->p_level) = 'object' then v_gs->p_level else '{}'::jsonb end;
  v_okn := case when coalesce(v_cur->>'ok', '') ~ '^[0-9]{1,2}$' then (v_cur->>'ok')::integer else 0 end;
  v_ko := case when coalesce(v_cur->>'ko', '') ~ '^[0-9]{1,3}$' then (v_cur->>'ko')::integer else 0 end;
  v_val := nullif(v_cur->>'val', '');
  v_was := coalesce(v_cur->>'aid', '') = 'true' or coalesce(p_stats->>'aid', '') = 'true';
  v_aid := v_was;
  if v_val is null then
    if v_was then
      if v_ok then v_aid := false; v_ko := 0; end if;
    elsif v_ok then
      v_ko := 0; v_okn := v_okn + 1;
      if v_okn >= v_need then v_val := v_now; v_okn := 0; v_validated := true; end if;
    else
      v_okn := 0; v_ko := least(v_ko + 1, 99);
      if v_ko >= 2 then v_aid := true; end if;
    end if;
  end if;
  v_new := jsonb_build_object('r', coalesce((v_cur->>'r')::integer, 0) + 1, 'q', coalesce((v_cur->>'q')::integer, 0) + p_total,
    'c', coalesce((v_cur->>'c')::integer, 0) + p_correct, 'h', coalesce((v_cur->>'h')::integer, 0) + v_h,
    'n', coalesce((v_cur->>'n')::integer, 0) + case when v_ok then 1 else 0 end, 'ok', v_okn, 'ko', v_ko, 'aid', v_aid, 'last', v_now)
    || case when v_val is null then '{}'::jsonb else jsonb_build_object('val', v_val) end;
  select coalesce(jsonb_agg(e order by o), '[]'::jsonb) into v_gsh from (
    select e, o from jsonb_array_elements(case when jsonb_typeof(v_prog->'gsh') = 'array' then v_prog->'gsh' else '[]'::jsonb end || jsonb_build_array(
      jsonb_build_object('t', v_now, 'k', p_level, 'c', p_correct, 'n', p_total, 'ok', v_ok, 'aid', v_was, 'th', v_pass))) with ordinality t(e, o)
    order by o desc limit 60) s;
  select coalesce(jsonb_agg(e order by o), '[]'::jsonb) into v_hist from (
    select e, o from jsonb_array_elements(coalesce(v_prog->'hist', '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object('t', v_now, 'k', 'gs:' || p_level, 'c', p_correct, 'n', p_total, 'ok', v_ok))) with ordinality t(e, o)
    order by o desc limit 30) s;
  insert into public.lab_calc_rounds(student_id, round_id, activity, level, correct, total, coins, practice) values (v, p_round, 'gs', p_level, p_correct, p_total, 0, v_home);
  if v_home then
    -- Mode Maison : entraînement seulement, aucune roue gagnée
    v_prog := (v_prog || jsonb_build_object('gs', v_gs || jsonb_build_object(p_level, v_new), 'gsh', v_gsh, 'hist', v_hist)) - 'gsw';
    update public.lab_calc_progress set practice = v_prog, practice_at = now() where student_id = v returning * into v_state;
    return jsonb_build_object('inserted', true, 'coins', 0, 'success', v_ok, 'validated', v_validated, 'gs', v_new,
      'wheels', 0, 'home', true, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  v_prog := v_prog || jsonb_build_object('gs', v_gs || jsonb_build_object(p_level, v_new), 'gsh', v_gsh, 'hist', v_hist,
    'gsw', case when coalesce(v_prog->>'gsw', '') ~ '^[0-9]{1,6}$' then (v_prog->>'gsw')::integer else 0 end + case when v_ok then 1 else 0 end);
  update public.lab_calc_progress set progress = v_prog, updated_at = now() where student_id = v returning * into v_state;
  return jsonb_build_object('inserted', true, 'coins', 0, 'success', v_ok, 'validated', v_validated, 'gs', v_new,
    'wheels', greatest(0, public.lab__wheels_earned(v_state.progress) - coalesce(v_state.wheels_used, 0)),
    'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
end $function$;

create or replace function public.lab_student_submit_round(p_token text, p_round uuid, p_activity text, p_level text, p_correct integer, p_total integer, p_stats jsonb default '{}'::jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v uuid; v_prog jsonb; v_cur jsonb; v_key text; v_pass integer; v_ok boolean; v_coins integer := 0; v_today integer; v_new jsonb; v_ins integer;
  v_rp integer; v_h integer; v_ms integer; v_state public.lab_calc_progress; v_hist jsonb; v_nums jsonb; v_calcs jsonb; x text; v_shared boolean := false;
  v_home boolean;
begin
  v := public.lab__require_student(p_token);
  if p_round is null or p_activity not in ('nombres', 'addition', 'soustraction', 'gs') or p_level !~ '^[a-z0-9_-]{1,20}$'
     or p_total is null or p_total < 1 or p_total > 20 or p_correct is null or p_correct < 0 or p_correct > p_total
     or p_stats is null or jsonb_typeof(p_stats) <> 'object' or pg_catalog.octet_length(p_stats::text) > 500 then
    raise exception 'Données invalides';
  end if;
  v_rp := least(greatest(coalesce((p_stats->>'replays')::integer, 0), 0), 500);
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
  v_ok := p_correct * 100 >= v_pass * p_total;
  select count(*) into v_today from public.lab_calc_rounds
    where student_id = v and coins > 0 and (created_at at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date;
  -- Mode Maison : aucune pièce
  if v_ok and p_total >= 5 and v_today < 10 and not v_home then v_coins := case when p_correct = p_total then 2 else 1 end; end if;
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

create or replace function public.lab_student_spin_wheel(p_token text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$ declare v uuid; v_state public.lab_calc_progress; v_slice integer; v_n integer; v_plays boolean; v_shared boolean := false; v_left integer;
  v_kinds boolean[] := array[true, false, true, true, false, true, true, true];   -- true = parties de jeu, false = pièces d'or
  v_amounts integer[] := array[1, 5, 2, 1, 10, 3, 1, 2];                            -- mêmes 8 cases que SLICES dans zoo-connecte.html
begin
  v := public.lab__require_student(p_token);
  if public.zoo__student_mode(v, now()) = 'home' then raise exception 'Aucune roue à tourner'; end if;   -- Mode Maison : les roues attendent le retour en classe
  insert into public.lab_calc_progress(student_id) values (v) on conflict (student_id) do nothing;
  select * into v_state from public.lab_calc_progress where student_id = v for update;   -- une roue à la fois, jamais deux fois la même
  if public.lab__wheels_earned(v_state.progress) - v_state.wheels_used <= 0 then raise exception 'Aucune roue à tourner'; end if;
  v_slice := floor(random() * 8)::integer; v_plays := v_kinds[v_slice + 1]; v_n := v_amounts[v_slice + 1];
  if public.lab__shared_wallet() then
    if v_plays then
      insert into public.student_progress(student_id, teacher_id, progress, sync_version, pending_credits)
        select v, s.teacher_id, '{}'::jsonb, 0, v_n from public.students s where s.id = v
        on conflict (student_id) do update set pending_credits = least(public.student_progress.pending_credits + v_n, 1000);
    else
      insert into public.student_progress(student_id, teacher_id, progress, sync_version, pending_coins)
        select v, s.teacher_id, '{}'::jsonb, 0, v_n from public.students s where s.id = v
        on conflict (student_id) do update set pending_coins = least(public.student_progress.pending_coins + v_n, 10000);
    end if;
    v_shared := true;
  end if;
  update public.lab_calc_progress set wheels_used = wheels_used + 1,
      test_coins = least(test_coins + case when v_shared or v_plays then 0 else v_n end, 100000),
      test_credits = least(test_credits + case when v_shared or not v_plays then 0 else v_n end, 1000), updated_at = now()
    where student_id = v returning * into v_state;
  v_left := greatest(0, public.lab__wheels_earned(v_state.progress) - v_state.wheels_used);
  return jsonb_build_object('slice', v_slice, 'kind', case when v_plays then 'plays' else 'coins' end, 'coins', case when v_plays then 0 else v_n end,
    'plays', case when v_plays then v_n else 0 end, 'shared', v_shared, 'wheels', v_left, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
end $function$;

create or replace function public.lab_student_buy_play(p_token text, p_op uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$ declare v uuid; v_state public.lab_calc_progress; begin
  v := public.lab__require_student(p_token);
  if p_op is null then raise exception 'Données invalides'; end if;
  insert into public.lab_calc_progress(student_id) values (v) on conflict (student_id) do nothing;
  select * into v_state from public.lab_calc_progress where student_id = v for update;
  if public.zoo__student_mode(v, now()) = 'home' then   -- Mode Maison : aucune dépense
    return jsonb_build_object('done', false, 'reason', 'home', 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  if exists (select 1 from public.lab_calc_ops where student_id = v and op_id = p_op) then
    return jsonb_build_object('done', false, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  if v_state.test_coins < 3 then return jsonb_build_object('done', false, 'reason', 'not_enough', 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits); end if;
  insert into public.lab_calc_ops(student_id, op_id, kind, delta_coins, delta_credits) values (v, p_op, 'buy_play', -3, 1);
  update public.lab_calc_progress set test_coins = test_coins - 3, test_credits = test_credits + 1, updated_at = now() where student_id = v returning * into v_state;
  return jsonb_build_object('done', true, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
end $function$;

create or replace function public.lab_student_use_play(p_token text, p_op uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$ declare v uuid; v_state public.lab_calc_progress; begin
  v := public.lab__require_student(p_token);
  if p_op is null then raise exception 'Données invalides'; end if;
  insert into public.lab_calc_progress(student_id) values (v) on conflict (student_id) do nothing;
  select * into v_state from public.lab_calc_progress where student_id = v for update;
  if public.zoo__student_mode(v, now()) = 'home' then   -- Mode Maison : aucune dépense
    return jsonb_build_object('done', false, 'reason', 'home', 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  if exists (select 1 from public.lab_calc_ops where student_id = v and op_id = p_op) then
    return jsonb_build_object('done', false, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
  end if;
  if v_state.test_credits < 1 then return jsonb_build_object('done', false, 'reason', 'no_play', 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits); end if;
  insert into public.lab_calc_ops(student_id, op_id, kind, delta_coins, delta_credits) values (v, p_op, 'use_play', 0, -1);
  update public.lab_calc_progress set test_credits = test_credits - 1, updated_at = now() where student_id = v returning * into v_state;
  return jsonb_build_object('done', true, 'test_coins', v_state.test_coins, 'test_credits', v_state.test_credits);
end $function$;

-- État pour l'élève : en Mode Maison, « progress » = officiel + entraînement, aucune roue ; « mode » et « why » pour l'affichage.
create or replace function public.lab_student_state(p_token text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$ declare v uuid; v_row public.lab_calc_progress; v_set jsonb; v_info jsonb; v_home boolean; begin
  v := public.lab__require_student(p_token);
  select * into v_row from public.lab_calc_progress where student_id = v;
  select public.zoo__calculation_settings(s.teacher_id,s.class_id), public.zoo__mode_info(s.class_id, s.id, now()) into v_set, v_info from public.students s where s.id = v;
  v_home := coalesce(v_info->>'mode', 'home') = 'home';
  return jsonb_build_object('progress', case when v_home then public.lab__home_merge(v_row.progress, v_row.practice) else coalesce(v_row.progress, '{}'::jsonb) end,
    'test_coins', coalesce(v_row.test_coins, 0),
    'test_credits', coalesce(v_row.test_credits, 0), 'settings', coalesce(v_set, '{}'::jsonb),
    'wheels', case when v_home then 0 else greatest(0, public.lab__wheels_earned(coalesce(v_row.progress, '{}'::jsonb)) - coalesce(v_row.wheels_used, 0)) end,
    'mode', coalesce(v_info->>'mode', 'home'), 'why', v_info->>'why');
end $function$;
