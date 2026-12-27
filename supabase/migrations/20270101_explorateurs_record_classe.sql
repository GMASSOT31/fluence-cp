-- Les Explorateurs : record de la classe (temps le plus court pour ramener les trois animaux en moins de 2 minutes).
-- PAS APPLIQUÉE (27/12/2026) : attend l'accord de Gabriel. Tant qu'elle ne l'est pas, le jeu garde le record personnel seul.
-- Rien d'existant n'est modifié : deux tables et quatre fonctions nouvelles, à côté de student_submit_score / student_get_class_records
-- (ces deux-là lisent progress.hi, que la tablette écrit elle-même : trop peu sûr pour un record partagé qui demande une preuve).
-- Retour arrière : docs/explorateurs/record-classe-retour-arriere.sql. Essai local : sh tools/sql/run_explorateurs_record.sh

-- Une partie ouverte par le serveur : un seul résultat, une seule récompense.
create table public.zoo_explo_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null,
  map text not null,
  rules text not null,
  started_at timestamptz not null default clock_timestamp(),
  result jsonb,                      -- null = partie en cours ; sinon la réponse donnée, rendue telle quelle si l'appel est répété
  value_ms integer,
  credited_at timestamptz,           -- pièces versées
  forfeited text                     -- pièces refusées au moment du versement (motif) : définitif, même si la situation redevient normale
);
create index zoo_explo_runs_student on public.zoo_explo_runs(student_id, started_at);
-- Le meilleur temps vérifié d'un élève, par carte et par règle. Le record de la classe se lit ici (l'élève qui change de classe garde son temps).
create table public.zoo_explo_records (
  student_id uuid not null references public.students(id) on delete cascade,
  map text not null,
  rules text not null,
  best_ms integer not null check (best_ms > 0 and best_ms < 120000),
  best_at timestamptz not null default clock_timestamp(),
  n integer not null default 1,
  primary key (student_id, map, rules)
);
alter table public.zoo_explo_runs enable row level security;       -- aucune politique : tout passe par les fonctions
alter table public.zoo_explo_records enable row level security;
revoke all on public.zoo_explo_runs, public.zoo_explo_records from public, anon, authenticated;

-- Épreuves comptées. « rules » = EPREUVE.REGLE de explorateurs/moteur.js : nouvelle carte, nouvelle distance ou nouvelle durée = nouvelle règle.
-- mini = temps qu'aucun parcours permis ne peut battre, même en ligne droite (EPREUVE.MINI). classe = carte réservée aux classes cochées.
create function public.zoo__explo_epreuve(p_map text, p_rules text, out mini integer, out classe boolean)
language sql immutable set search_path = '' as $$
  select e.mini, e.classe from (values ('paris', 'e1', 25000, false), ('buffon', 'e1', 25000, true)) e(map, rules, mini, classe)
   where e.map = p_map and e.rules = p_rules
$$;

-- Pourquoi cet élève ne peut pas jouer cette épreuve pour le record (null = il peut). Mêmes protections au départ, à la fin ET au versement.
-- 'eleve' = élève, classe ou enseignant suspendu (les trois refus de student_sign_in) ; 'maison' = gel, vacances, hors horaires, hors classe
-- (zoo__student_mode, comme student_submit_score) ; 'recompenses' = réglage lu par le Zoo de l'élève. L'heure est celle de l'instant
-- (clock_timestamp), pas celle du début de l'appel : un appel qui a attendu son tour est jugé quand il agit.
create function public.zoo__explo_refus(p_student uuid, p_map text, p_rules text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_class uuid; v_teacher uuid; v_set jsonb; v_ep record;
begin
  select s.class_id, s.teacher_id into v_class, v_teacher from public.students s
    join public.classes c on c.id = s.class_id join public.teachers t on t.id = s.teacher_id
   where s.id = p_student and s.ghosted_at is null and c.ghosted_at is null and t.ghosted_at is null;
  if v_class is null then return 'eleve'; end if;
  select * into v_ep from public.zoo__explo_epreuve(p_map, p_rules);
  if v_ep.mini is null then return 'epreuve'; end if;
  select t.settings into v_set from public.teacher_zoo_settings t where t.teacher_id = v_teacher;
  if v_ep.classe and not coalesce(jsonb_typeof(v_set->'explo'->'cartes'->p_map->'classes') = 'array'
       and v_set->'explo'->'cartes'->p_map->'classes' ? v_class::text, false) then return 'carte'; end if;
  if public.zoo__student_mode(p_student, clock_timestamp()) = 'home' then return 'maison'; end if;   -- jamais de record officiel
  if v_set->>'reward' = 'false' then return 'recompenses'; end if;                           -- récompenses coupées : la salle de jeux est fermée
  return null;
end $$;

create function public.zoo__explo_session(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  select ss.student_id into v from public.student_sessions ss
   where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now();
  if v is null then raise exception 'Session expirée'; end if;
  return v;
end $$;

-- « Jouer ! » : ouvre une partie. Une seule partie ouverte par élève : la précédente, si elle n'est pas finie, ne compte plus.
create function public.student_explo_start(p_token text, p_map text, p_rules text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_student uuid := public.zoo__explo_session(p_token); v_refus text; v_run uuid;
begin
  v_refus := public.zoo__explo_refus(v_student, p_map, p_rules);
  if v_refus is not null then return jsonb_build_object('ok', false, 'reason', v_refus); end if;
  perform pg_advisory_xact_lock(hashtextextended('explo-run:' || v_student, 0));
  update public.zoo_explo_runs set result = '{"ok": false, "reason": "remplacee"}'::jsonb where student_id = v_student and result is null;
  delete from public.zoo_explo_runs where student_id = v_student and started_at < now() - interval '1 day';
  insert into public.zoo_explo_runs(student_id, class_id, map, rules)
    select v_student, s.class_id, p_map, p_rules from public.students s where s.id = v_student returning id into v_run;
  return jsonb_build_object('ok', true, 'run', v_run);
end $$;

-- Le troisième animal est retrouvé : p_ms = temps mesuré par la tablette, au dixième (comme affiché).
-- Le serveur le compare à sa propre horloge (5 s d'écart au plus, pour le réseau). Appel répété = même réponse, rien de plus.
-- « gain » = TOUTES les pièces de la partie, celle de l'objectif comprise (la tablette n'en donne aucune d'elle-même) :
-- 10 = record de la classe pris à un camarade, 3 = record personnel battu, 1 = objectif réussi. Aucun « gain » = refusé, aucune pièce.
-- Temps impossible à vérifier (réponse arrivée trop tard, coupure de réseau) : pas de record, mais la pièce de l'objectif reste due.
create function public.student_explo_finish(p_token text, p_run uuid, p_ms integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_student uuid := public.zoo__explo_session(p_token); r public.zoo_explo_runs; v_refus text; v_class uuid; v_count int; v_ecart numeric;
  v_prev int; v_better boolean; v_abs record; v_absolute boolean := false; v_gain int; v_mini int; v_ecoule numeric; v_res jsonb;
begin
  select * into r from public.zoo_explo_runs where id = p_run and student_id = v_student for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'partie'); end if;
  if r.result is not null then
    if r.value_ms is not distinct from p_ms then return r.result; end if;
    return jsonb_build_object('ok', false, 'reason', 'partie');
  end if;
  v_ecoule := extract(epoch from clock_timestamp() - r.started_at) * 1000; v_ecart := p_ms - v_ecoule;
  -- D'abord les verrous, ensuite les vérifications : deux élèves de la classe passent l'un après l'autre, et la fiche de l'élève
  -- (classe, suspension) ne peut plus changer avant la fin de l'enregistrement.
  select s.class_id into v_class from public.students s where s.id = v_student for share;
  perform pg_advisory_xact_lock(hashtextextended(r.class_id || ':explo:' || r.map || ':' || r.rules, 0));
  v_refus := public.zoo__explo_refus(v_student, r.map, r.rules);
  if v_refus is null and v_class is distinct from r.class_id then v_refus := 'classe'; end if;
  if v_refus is null then
    v_mini := (public.zoo__explo_epreuve(r.map, r.rules)).mini;
    if p_ms is null or p_ms < v_mini or p_ms >= 120000 or p_ms % 100 <> 0 then v_refus := 'temps';            -- temps impossible : rien
    elsif abs(v_ecart) > 5000 then v_refus := 'temps'; if v_ecoule >= v_mini then v_gain := 1; end if; end if;   -- temps invérifiable : objectif seul
  end if;
  if v_refus is not null then
    v_res := jsonb_strip_nulls(jsonb_build_object('ok', false, 'reason', v_refus, 'gain', v_gain));
    update public.zoo_explo_runs set result = v_res, value_ms = p_ms where id = r.id;
    return v_res;
  end if;

  select count(*) into v_count from public.students where class_id = v_class and ghosted_at is null;
  select b.sid, b.val, b.nickname, b.avatar into v_abs from public.zoo__explo_best(v_class, r.map, r.rules) b;
  select e.best_ms into v_prev from public.zoo_explo_records e where e.student_id = v_student and e.map = r.map and e.rules = r.rules for update;
  v_better := v_prev is null or p_ms < v_prev;
  insert into public.zoo_explo_records as e (student_id, map, rules, best_ms) values (v_student, r.map, r.rules, p_ms)
    on conflict (student_id, map, rules) do update set n = e.n + 1,
      best_ms = least(e.best_ms, excluded.best_ms), best_at = case when excluded.best_ms < e.best_ms then clock_timestamp() else e.best_at end;
  -- mêmes pièces que les autres jeux, jamais additionnées : la plus haute seulement
  v_absolute := v_count >= 2 and v_better and v_abs.val is not null and p_ms < v_abs.val;
  v_gain := case when v_absolute and v_abs.sid <> v_student then 10 when v_better and v_prev is not null then 3 else 1 end;
  v_res := jsonb_build_object('ok', true, 'value', p_ms, 'record', v_better, 'first', v_prev is null, 'prev', v_prev,
    'absolute', v_absolute, 'gain', v_gain,
    'prevAbs', case when v_count >= 2 and v_abs.val is not null then jsonb_build_object('value', v_abs.val, 'nickname', v_abs.nickname, 'avatar', v_abs.avatar, 'mine', v_abs.sid = v_student) end);
  update public.zoo_explo_runs set result = v_res, value_ms = p_ms where id = r.id;
  return v_res;
end $$;

-- Le meilleur de la classe sur une épreuve ; à égalité, le premier arrivé. Un élève suspendu garde son temps mais n'est ni montré ni compté :
-- il retrouve sa place s'il est réactivé.
create function public.zoo__explo_best(p_class uuid, p_map text, p_rules text, out sid uuid, out val integer, out nickname text, out avatar text)
language sql stable security definer set search_path = '' as $$
  select e.student_id, e.best_ms, s.nickname, coalesce(nullif(p.progress->>'avatar', ''), s.avatar)
    from public.zoo_explo_records e join public.students s on s.id = e.student_id left join public.student_progress p on p.student_id = s.id
   where s.class_id = p_class and s.ghosted_at is null and e.map = p_map and e.rules = p_rules
   order by e.best_ms, e.best_at, e.student_id limit 1
$$;

-- Verse les pièces d'une partie réussie, une seule fois, avec le contrôle de version habituel de la sauvegarde.
-- Tout est revérifié à cet instant : élève, classe et enseignant non suspendus, même classe qu'au départ, carte toujours permise, ni gel ni
-- Mode Maison, récompenses actives. Un refus est définitif : comme pour student_submit_score, des pièces refusées ne sont pas gardées pour plus tard
-- (à la différence des cadeaux de l'enseignant). Le temps, vérifié à la fin de la partie, reste acquis.
-- Appel répété : gain 0 et « deja » = ce qui a déjà été versé (la tablette n'avait pas reçu la première réponse, ou la page a été quittée).
create function public.student_explo_reward(p_token text, p_run uuid, p_version bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_student uuid := public.zoo__explo_session(p_token); r public.zoo_explo_runs; v_class uuid; v_refus text; v_gain int := 0; v_deja int := 0; v_version bigint; v_progress jsonb; v_coins int;
begin
  select * into r from public.zoo_explo_runs where id = p_run and student_id = v_student for update;
  if found and r.forfeited is null then v_gain := coalesce((r.result->>'gain')::int, 0); end if;
  if r.credited_at is not null then v_deja := v_gain; v_gain := 0; end if;
  select s.class_id into v_class from public.students s where s.id = v_student for share;   -- même ordre de verrous que admin_move_student
  select progress, sync_version into v_progress, v_version from public.student_progress where student_id = v_student for update;
  if not found then return jsonb_build_object('gain', 0, 'coins', 0, 'version', 0); end if;
  v_coins := case when jsonb_typeof(v_progress->'coins') = 'number' then floor((v_progress->>'coins')::numeric)::int else 0 end;
  if v_gain > 0 then   -- une fois tous les verrous tenus
    v_refus := case when v_class is distinct from r.class_id then 'classe' else public.zoo__explo_refus(v_student, r.map, r.rules) end;
    if v_refus is not null then
      update public.zoo_explo_runs set forfeited = v_refus where id = r.id;
      return jsonb_build_object('gain', 0, 'coins', v_coins, 'version', v_version, 'reason', v_refus);
    end if;
    if v_version is distinct from p_version then raise exception 'SYNC_CONFLICT'; end if;
    v_coins := v_coins + v_gain;
    update public.student_progress set progress = progress || jsonb_build_object('coins', v_coins), sync_version = sync_version + 1
     where student_id = v_student returning sync_version into v_version;
    update public.zoo_explo_runs set credited_at = clock_timestamp() where id = r.id;
  end if;
  return jsonb_build_object('gain', v_gain, 'deja', v_deja, 'coins', v_coins, 'version', v_version);
end $$;

-- Records affichés à l'élève : ceux de sa classe (deux élèves au moins) et les siens, clé « carte:règle », seulement pour les cartes qu'il peut ouvrir.
create function public.student_explo_records(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_student uuid := public.zoo__explo_session(p_token); v_class uuid; v_count int; v_cl jsonb := '{}'; v_mes jsonb := '{}'; m text; b record; v_mine int;
begin
  select s.class_id into v_class from public.students s where s.id = v_student;
  select count(*) into v_count from public.students where class_id = v_class and ghosted_at is null;
  foreach m in array array['paris', 'buffon'] loop
    if coalesce(public.zoo__explo_refus(v_student, m, 'e1'), '') in ('carte', 'eleve') then continue; end if;
    select e.best_ms into v_mine from public.zoo_explo_records e where e.student_id = v_student and e.map = m and e.rules = 'e1';
    if v_mine is not null then v_mes := v_mes || jsonb_build_object(m || ':e1', v_mine); end if;
    if v_count >= 2 then
      select * into b from public.zoo__explo_best(v_class, m, 'e1');
      if b.val is not null then v_cl := v_cl || jsonb_build_object(m || ':e1', jsonb_build_object('value', b.val, 'nickname', b.nickname, 'avatar', b.avatar, 'mine', b.sid = v_student)); end if;
    end if;
  end loop;
  return jsonb_build_object('classSize', v_count, 'records', v_cl, 'mine', v_mes);
end $$;

revoke all on function public.zoo__explo_epreuve(text, text), public.zoo__explo_refus(uuid, text, text), public.zoo__explo_session(text),
  public.zoo__explo_best(uuid, text, text), public.student_explo_start(text, text, text), public.student_explo_finish(text, uuid, integer),
  public.student_explo_reward(text, uuid, bigint), public.student_explo_records(text) from public, anon, authenticated;
grant execute on function public.student_explo_start(text, text, text), public.student_explo_finish(text, uuid, integer),
  public.student_explo_reward(text, uuid, bigint), public.student_explo_records(text) to anon, authenticated;
