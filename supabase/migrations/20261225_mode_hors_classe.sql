-- Mode hors classe (demande Studioy #547), étape 1 : réglages par classe et mode effectif.
-- S'appuie sur le socle du Mode Maison (20261215 à 20261218). NON APPLIQUÉE : accord de Gabriel avant toute application.
-- Sans effet pour les classes existantes : aucune ligne dans zoo_class_mode = fonctionnement historique.
--   outside        : en mode « home », l'élève ne voit que ses exercices attribués hors parcours (mode hors classe)
--   holidays       : vacances datées de la classe [{"from":"2026-12-19","to":"2027-01-03","label":"Noël"}] (dernier jour compris)
--   override       : exception manuelle 'class' ou 'home', valable jusqu'à override_until (fin de la journée de la classe)
-- Priorité : exception active > vacances (gel manuel, dates de la classe, zone) > horaires.
-- Essai : sh tools/sql/run_mode_maison_tests.sh   ·   Retour arrière : voir docs/mode-hors-classe/avancement.md

alter table public.zoo_class_mode
  add column outside boolean not null default false,
  add column holidays jsonb not null default '[]'::jsonb,
  add column override text check (override is null or override in ('class','home')),
  add column override_until timestamptz;

-- Les vacances sont-elles bien formées ? 12 périodes au plus, dates AAAA-MM-JJ, début <= fin.
create function public.zoo__holidays_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare h jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 12 then return false; end if;
  for h in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(h) <> 'object'
      or coalesce(h->>'from','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
      or coalesce(h->>'to','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
      or (h->>'from') > (h->>'to')
      or length(coalesce(h->>'label','')) > 40 then return false; end if;
    begin perform (h->>'from')::date, (h->>'to')::date; exception when others then return false; end;
  end loop;
  return true;
end $$;

-- Mode d'une classe (et d'un élève) à un instant donné. Heure du serveur, fuseau de la classe.
-- mode : 'legacy' (fonctionnement historique), 'class', 'home'.
-- why  : none, off, override, frozen, holiday, hours, session, excluded, ok.
-- out  : vrai si, dans ce mode « home », seuls les exercices attribués sont permis (mode hors classe).
create or replace function public.zoo__mode_info(p_class uuid, p_student uuid, p_now timestamptz default now()) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.zoo_class_mode; v_local timestamp; v_day text; v_time text; v_in boolean; v_session boolean; r jsonb; v_h jsonb;
begin
  select * into m from public.zoo_class_mode where class_id = p_class;
  if not found then return jsonb_build_object('mode','legacy','why','none'); end if;
  v_local := p_now at time zone m.tz;
  v_session := m.session_until is not null and p_now < m.session_until;
  if m.protection <> 'off' and m.override is not null and m.override_until is not null and p_now < m.override_until then
    -- 0. exception manuelle du jour : elle gagne sur tout le reste
    r := jsonb_build_object('mode', m.override, 'why', 'override', 'until', m.override_until);
  elsif m.frozen and (m.frozen_until is null or p_now < m.frozen_until) then
    -- 1. gel manuel / Mode Vacances manuel
    r := jsonb_build_object('mode','home','why','frozen','until',m.frozen_until);
  elsif m.protection = 'off' then
    -- 2. protection désactivée
    return jsonb_build_object('mode','legacy','why','off');
  else
    -- 3. vacances datées de la classe, puis vacances de la zone
    select h into v_h from jsonb_array_elements(m.holidays) h
      where v_local::date between (h->>'from')::date and (h->>'to')::date order by (h->>'to')::date desc limit 1;
    if v_h is not null then
      r := jsonb_build_object('mode','home','why','holiday','label',coalesce(v_h->>'label',''),
        'until', (((v_h->>'to')::date + 1)::timestamp at time zone m.tz));
    elsif m.zone is not null and exists (select 1 from public.zoo_holidays h
        where h.zone in ('*', m.zone) and v_local::date between h.starts and h.ends) then
      r := jsonb_build_object('mode','home','why','holiday');
    else
      -- 4. horaires
      v_day := extract(isodow from v_local)::int::text;
      v_time := to_char(v_local, 'HH24:MI');
      select exists (select 1 from jsonb_array_elements(coalesce(m.schedule->v_day, '[]'::jsonb)) s
        where v_time >= (s->>0) and v_time < (s->>1)) into v_in;
      if not v_in then r := jsonb_build_object('mode','home','why','hours');
      -- 5. protection renforcée : séance ouverte, élève présent
      elsif m.protection = 'strict' and not v_session then r := jsonb_build_object('mode','home','why','session');
      elsif m.protection = 'strict' and p_student is not null and p_student = any(m.session_excluded) then
        r := jsonb_build_object('mode','home','why','excluded');
      else
        r := jsonb_build_object('mode','class','why','ok') ||
          case when v_session then jsonb_build_object('session_until', m.session_until) else '{}'::jsonb end;
      end if;
    end if;
  end if;
  if r->>'mode' = 'home' then r := r || jsonb_build_object('out', m.outside); end if;
  return r;
end $$;

-- Prochain changement de mode de la classe (null si rien ne change dans les semaines qui viennent).
-- On essaie chaque instant où quelque chose peut changer et on garde le premier où le mode est différent.
create function public.zoo__mode_next(p_class uuid, p_now timestamptz default now()) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare m public.zoo_class_mode; v_cur text; v_today date; t timestamptz;
begin
  select * into m from public.zoo_class_mode where class_id = p_class;
  if not found then return null; end if;
  v_cur := public.zoo__mode_info(p_class, null, p_now)->>'mode';
  v_today := (p_now at time zone m.tz)::date;
  for t in
    with bases as (
      select v_today as d
      union select (h->>'to')::date + 1 from jsonb_array_elements(m.holidays) h where (h->>'to')::date >= v_today
      union select (h->>'from')::date from jsonb_array_elements(m.holidays) h where (h->>'from')::date > v_today
      union select z.ends + 1 from public.zoo_holidays z where m.zone is not null and z.zone in ('*', m.zone) and z.ends >= v_today
      union select z.starts from public.zoo_holidays z where m.zone is not null and z.zone in ('*', m.zone) and z.starts > v_today
      union select (m.frozen_until at time zone m.tz)::date where m.frozen_until > p_now
    ), days as (
      select distinct b.d + g as d from bases b, generate_series(0, 7) g
    ), cand as (
      select m.override_until as t union all select m.frozen_until union all select m.session_until
      union all select d.d::timestamp at time zone m.tz from days d
      union all select (d.d + case when x.v = '24:00' then interval '1 day' else x.v::time::interval end) at time zone m.tz
        from days d, jsonb_array_elements(coalesce(m.schedule->(extract(isodow from d.d)::int::text), '[]'::jsonb)) s,
          lateral (values (s->>0), (s->>1)) x(v)
    )
    select distinct c.t from cand c where c.t is not null and c.t > p_now order by 1
  loop
    if public.zoo__mode_info(p_class, null, t)->>'mode' is distinct from v_cur then return t; end if;
  end loop;
  return null;
end $$;

-- Réglages de la classe + mode en ce moment + prochain changement. Sans ligne : {"set": false, "now": {"mode":"legacy",…}}.
create or replace function public.teacher_class_mode_get(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.zoo_class_mode;
begin
  perform public.zoo__class_mode_guard(p_class);
  select * into m from public.zoo_class_mode where class_id = p_class;
  if not found then
    return jsonb_build_object('set', false, 'now', public.zoo__mode_info(p_class, null, now()), 'server_now', now());
  end if;
  return jsonb_build_object('set', true, 'protection', m.protection, 'tz', m.tz, 'schedule', m.schedule, 'zone', m.zone,
    'frozen', m.frozen and (m.frozen_until is null or now() < m.frozen_until), 'frozen_until', m.frozen_until,
    'session_until', case when m.session_until > now() then m.session_until end,
    'session_excluded', to_jsonb(m.session_excluded),
    'outside', m.outside, 'holidays', m.holidays,
    'override', case when m.override_until > now() then m.override end,
    'override_until', case when m.override_until > now() then m.override_until end,
    'now', public.zoo__mode_info(p_class, null, now()), 'next', public.zoo__mode_next(p_class, now()), 'server_now', now());
end $$;

-- Modifie les réglages (seules les clés présentes changent) :
-- protection, tz, schedule, zone, frozen, frozen_until, outside, holidays, override ('class', 'home' ou null).
create or replace function public.teacher_class_mode_set(p_class uuid, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.zoo_class_mode; v_until timestamptz;
begin
  perform public.zoo__class_mode_guard(p_class);
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'Réglage inconnu'; end if;
  insert into public.zoo_class_mode(class_id) values (p_class) on conflict (class_id) do nothing;
  select * into m from public.zoo_class_mode where class_id = p_class for update;
  if p_patch ? 'protection' then
    if coalesce(p_patch->>'protection','') not in ('off','auto','strict') then raise exception 'Protection inconnue'; end if;
    m.protection := p_patch->>'protection';
  end if;
  if p_patch ? 'tz' then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_patch->>'tz') then raise exception 'Fuseau horaire inconnu'; end if;
    m.tz := p_patch->>'tz';
  end if;
  if p_patch ? 'schedule' then
    if not public.zoo__schedule_ok(p_patch->'schedule') then raise exception 'Horaires incorrects'; end if;
    m.schedule := p_patch->'schedule';
  end if;
  if p_patch ? 'zone' then
    if jsonb_typeof(p_patch->'zone') = 'null' then m.zone := null;
    elsif (p_patch->>'zone') in ('A','B','C','Corse') then m.zone := p_patch->>'zone';
    else raise exception 'Zone inconnue'; end if;
  end if;
  if p_patch ? 'frozen' then
    if jsonb_typeof(p_patch->'frozen') <> 'boolean' then raise exception 'Réglage inconnu'; end if;
    m.frozen := (p_patch->>'frozen')::boolean;
    if not m.frozen then m.frozen_until := null; end if;
  end if;
  if p_patch ? 'frozen_until' and m.frozen then
    if jsonb_typeof(p_patch->'frozen_until') = 'null' then m.frozen_until := null;
    else
      v_until := (p_patch->>'frozen_until')::timestamptz;
      if v_until <= now() then raise exception 'La date de fin est passée'; end if;
      m.frozen_until := v_until;
    end if;
  end if;
  if p_patch ? 'outside' then
    if jsonb_typeof(p_patch->'outside') <> 'boolean' then raise exception 'Réglage inconnu'; end if;
    m.outside := (p_patch->>'outside')::boolean;
  end if;
  if p_patch ? 'holidays' then
    if not public.zoo__holidays_ok(p_patch->'holidays') then raise exception 'Dates de vacances incorrectes'; end if;
    m.holidays := p_patch->'holidays';
  end if;
  if p_patch ? 'override' then
    if jsonb_typeof(p_patch->'override') = 'null' then m.override := null; m.override_until := null;
    elsif (p_patch->>'override') in ('class','home') then
      -- jusqu'à la fin de la journée, à l'heure de la classe
      m.override := p_patch->>'override';
      m.override_until := (((now() at time zone m.tz)::date + 1)::timestamp at time zone m.tz);
    else raise exception 'Exception inconnue'; end if;
  end if;
  update public.zoo_class_mode set protection = m.protection, tz = m.tz, schedule = m.schedule, zone = m.zone,
    frozen = m.frozen, frozen_until = m.frozen_until, outside = m.outside, holidays = m.holidays,
    override = m.override, override_until = m.override_until, updated_at = now() where class_id = p_class;
  return public.teacher_class_mode_get(p_class);
end $$;

-- Lecture : en mode hors classe, la sauvegarde de la tablette ne change rien du tout, même pas l'entraînement
-- (student_save_progress_v2 range déjà le travail de la maison dans « practice » ; ici « practice » garde sa valeur).
create function public.zoo__outside_keep_practice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_class uuid;
begin
  select s.class_id into v_class from public.students s where s.id = new.student_id;
  if coalesce((public.zoo__mode_info(v_class, new.student_id, now())->>'out')::boolean, false) then
    if tg_op = 'UPDATE' then new.practice := old.practice; new.practice_at := old.practice_at;
    else new.practice := null; new.practice_at := null; end if;
  end if;
  return new;
end $$;
create trigger zoo_outside_keep_practice_upd before update on public.student_progress
  for each row when (new.practice is distinct from old.practice or new.practice_at is distinct from old.practice_at) execute function public.zoo__outside_keep_practice();
create trigger zoo_outside_keep_practice_ins before insert on public.student_progress
  for each row when (new.practice is not null or new.practice_at is not null) execute function public.zoo__outside_keep_practice();

revoke all on function public.zoo__holidays_ok(jsonb), public.zoo__mode_next(uuid,timestamptz),
  public.zoo__outside_keep_practice() from public, anon, authenticated;
