-- Mode Maison / Mode Classe, étape 1 : réglages par classe et fonction centrale du mode.
-- Sans effet tant qu'aucune classe n'a de ligne dans zoo_class_mode (pas de ligne = fonctionnement historique)
-- et tant que les fonctions d'écriture ne consultent pas zoo__student_mode (étapes suivantes).
-- Voir docs/mode-maison/. Essai : sh tools/sql/run_mode_maison_tests.sh

create table public.zoo_class_mode (
  class_id uuid primary key references public.classes(id) on delete cascade,
  protection text not null default 'auto' check (protection in ('off','auto','strict')),
  tz text not null default 'Europe/Paris',
  -- jours ISO (1 = lundi … 7 = dimanche) → créneaux [début, fin[ à l'heure de la classe
  schedule jsonb not null default '{"1":[["08:30","16:30"]],"2":[["08:30","16:30"]],"4":[["08:30","16:30"]],"5":[["08:30","16:30"]]}'::jsonb,
  zone text check (zone is null or zone in ('A','B','C','Corse')),   -- null = pas de vacances automatiques
  frozen boolean not null default false,                               -- gel manuel ou Mode Vacances manuel
  frozen_until timestamptz,                                            -- null = jusqu'à désactivation
  session_until timestamptz,                                           -- séance Zoo ouverte par l'enseignant
  session_excluded uuid[] not null default '{}',                       -- élèves absents de la séance
  updated_at timestamptz not null default now()
);
alter table public.zoo_class_mode enable row level security;          -- aucun droit direct : tout passe par les fonctions

create table public.zoo_holidays (
  id bigint generated always as identity primary key,
  zone text not null check (zone in ('*','A','B','C','Corse')),        -- '*' = toutes les zones (jours fériés, vacances communes)
  starts date not null,
  ends date not null,                                                  -- dernier jour compris
  label text not null default '',
  check (ends >= starts)
);
create index zoo_holidays_zone on public.zoo_holidays(zone, starts);
alter table public.zoo_holidays enable row level security;
create policy admin_manage_zoo_holidays on public.zoo_holidays for all to authenticated
  using (public.is_zoo_admin()) with check (public.is_zoo_admin());

-- Les créneaux sont-ils bien formés ? {"1":[["08:30","16:30"],…],…}
create function public.zoo__schedule_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; s jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  for k, v in select * from jsonb_each(p) loop
    if k !~ '^[1-7]$' or jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 4 then return false; end if;
    for s in select * from jsonb_array_elements(v) loop
      if jsonb_typeof(s) <> 'array' or jsonb_array_length(s) <> 2
        or (s->>0) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or (s->>1) !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
        or (s->>0) >= (s->>1) then return false; end if;
    end loop;
  end loop;
  return true;
end $$;

-- Mode d'une classe (et d'un élève) à un instant donné. Heure du serveur, fuseau de la classe.
-- mode : 'legacy' (fonctionnement historique), 'class', 'home'.
-- why  : none, off, frozen, holiday, hours, session (pas de séance ouverte), excluded, ok.
create function public.zoo__mode_info(p_class uuid, p_student uuid, p_now timestamptz default now()) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.zoo_class_mode; v_local timestamp; v_day text; v_time text; v_in boolean; v_session boolean;
begin
  select * into m from public.zoo_class_mode where class_id = p_class;
  if not found then return jsonb_build_object('mode','legacy','why','none'); end if;
  -- 1. gel manuel / Mode Vacances manuel
  if m.frozen and (m.frozen_until is null or p_now < m.frozen_until) then
    return jsonb_build_object('mode','home','why','frozen','until',m.frozen_until);
  end if;
  -- 2. protection désactivée
  if m.protection = 'off' then return jsonb_build_object('mode','legacy','why','off'); end if;
  -- 3. vacances automatiques, puis horaires
  v_local := p_now at time zone m.tz;
  if m.zone is not null and exists (select 1 from public.zoo_holidays h
      where h.zone in ('*', m.zone) and v_local::date between h.starts and h.ends) then
    return jsonb_build_object('mode','home','why','holiday');
  end if;
  v_day := extract(isodow from v_local)::int::text;
  v_time := to_char(v_local, 'HH24:MI');
  select exists (select 1 from jsonb_array_elements(coalesce(m.schedule->v_day, '[]'::jsonb)) s
    where v_time >= (s->>0) and v_time < (s->>1)) into v_in;
  if not v_in then return jsonb_build_object('mode','home','why','hours'); end if;
  -- 4 et 5. protection renforcée : séance ouverte, élève présent
  v_session := m.session_until is not null and p_now < m.session_until;
  if m.protection = 'strict' then
    if not v_session then return jsonb_build_object('mode','home','why','session'); end if;
    if p_student is not null and p_student = any(m.session_excluded) then
      return jsonb_build_object('mode','home','why','excluded');
    end if;
  end if;
  -- 6. Mode Classe
  return jsonb_build_object('mode','class','why','ok') ||
    case when v_session then jsonb_build_object('session_until', m.session_until) else '{}'::jsonb end;
end $$;

-- Raccourci pour les fonctions d'écriture : 'legacy', 'class' ou 'home'. Élève inconnu = 'home' (rien d'officiel).
create function public.zoo__student_mode(p_student uuid, p_now timestamptz default now()) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select public.zoo__mode_info(s.class_id, s.id, p_now)->>'mode' from public.students s where s.id = p_student), 'home')
$$;

-- Pour l'affichage côté élève (petite maison, messages). Ne décide de rien : le serveur revérifie à chaque écriture.
create function public.student_mode(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.zoo__mode_info(s.class_id, s.id, now())
  from public.student_sessions ss join public.students s on s.id = ss.student_id
  where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now()
  limit 1
$$;

create function public.zoo__class_mode_guard(p_class uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.classes c where c.id = p_class
      and (c.teacher_id = auth.uid() or coalesce(public.is_zoo_admin(), false))) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
end $$;

-- Réglages de la classe + mode en ce moment. Sans ligne : {"set": false, "now": {"mode":"legacy",…}}.
create function public.teacher_class_mode_get(p_class uuid) returns jsonb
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
    'now', public.zoo__mode_info(p_class, null, now()), 'server_now', now());
end $$;

-- Modifie les réglages (seules les clés présentes changent) : protection, tz, schedule, zone, frozen, frozen_until.
create function public.teacher_class_mode_set(p_class uuid, p_patch jsonb) returns jsonb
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
  update public.zoo_class_mode set protection = m.protection, tz = m.tz, schedule = m.schedule, zone = m.zone,
    frozen = m.frozen, frozen_until = m.frozen_until, updated_at = now() where class_id = p_class;
  return public.teacher_class_mode_get(p_class);
end $$;

-- Séance Zoo : p_minutes = 0 termine la séance ; sinon 5 à 240 minutes à partir de maintenant.
create function public.teacher_class_session(p_class uuid, p_minutes integer, p_excluded uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__class_mode_guard(p_class);
  if p_minutes is null or p_minutes < 0 or p_minutes > 240 or (p_minutes > 0 and p_minutes < 5) then raise exception 'Durée incorrecte'; end if;
  if coalesce(array_length(p_excluded, 1), 0) > 60 then raise exception 'Trop d''élèves'; end if;
  insert into public.zoo_class_mode(class_id) values (p_class) on conflict (class_id) do nothing;
  update public.zoo_class_mode set
    session_until = case when p_minutes = 0 then null else now() + make_interval(mins => p_minutes) end,
    session_excluded = case when p_minutes = 0 then '{}'::uuid[] else coalesce(p_excluded, '{}'::uuid[]) end,
    updated_at = now()
  where class_id = p_class;
  return public.teacher_class_mode_get(p_class);
end $$;

revoke all on function public.zoo__schedule_ok(jsonb), public.zoo__mode_info(uuid,uuid,timestamptz),
  public.zoo__student_mode(uuid,timestamptz), public.zoo__class_mode_guard(uuid) from public, anon, authenticated;
revoke all on function public.teacher_class_mode_get(uuid), public.teacher_class_mode_set(uuid,jsonb),
  public.teacher_class_session(uuid,integer,uuid[]) from public, anon;
grant execute on function public.teacher_class_mode_get(uuid), public.teacher_class_mode_set(uuid,jsonb),
  public.teacher_class_session(uuid,integer,uuid[]) to authenticated;
revoke all on function public.student_mode(text) from public;
grant execute on function public.student_mode(text) to anon, authenticated;
