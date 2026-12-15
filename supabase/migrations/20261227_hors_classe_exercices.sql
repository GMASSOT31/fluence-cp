-- Mode hors classe, étape 3 : exercices attribués « hors classe », « Fait hors classe » et récompenses hors classe.
-- NON APPLIQUÉE : accord de Gabriel avant toute application, après 20261225 et 20261226.
-- Les exercices donnés en classe (settings.assign en Lecture, lab_calc_assignments en Calcul) restent « En classe » :
-- ils ne sont plus proposés hors classe. Hors classe, seuls les exercices de zoo_out_assign sont jouables.
-- Rien ici ne touche à la progression, aux pièces, à la roue, aux parties ni aux records de la classe.

create table public.zoo_out_students (
  student_id uuid primary key references public.students(id) on delete cascade,
  rewards boolean not null,                        -- case « Récompenses hors classe » : pas de ligne = cochée (défaut) ; false = décochée par l'enseignant
  updated_at timestamptz not null default now()
);
create table public.zoo_out_assign (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null,                        -- qui a attribué
  subject text not null check (subject in ('lecture','calcul')),
  spec jsonb not null,                             -- Lecture : {type, sons, kind, pair} ; Calcul : {activity, level}
  created_at timestamptz not null default now(),
  removed_at timestamptz,                          -- retiré par l'enseignant (l'historique reste)
  done_at timestamptz,                             -- premier « Fait hors classe »
  last_done_at timestamptz,
  done_count integer not null default 0,
  last_stats jsonb
);
create index zoo_out_assign_student on public.zoo_out_assign(student_id) where removed_at is null;
-- Un gain au plus par exercice (clé primaire) : un autocollant et une partie ; la partie est consommée une seule fois (played_at).
create table public.zoo_out_gains (
  assign_id uuid primary key references public.zoo_out_assign(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  sticker integer not null,
  gained_at timestamptz not null default now(),
  played_at timestamptz
);
create index zoo_out_gains_student on public.zoo_out_gains(student_id);
alter table public.zoo_out_students enable row level security;
alter table public.zoo_out_assign enable row level security;
alter table public.zoo_out_gains enable row level security;
revoke all on public.zoo_out_students, public.zoo_out_assign, public.zoo_out_gains from public, anon, authenticated;

-- L'enseignant de la classe de l'élève (ou l'admin)
create function public.zoo__out_guard(p_student uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_class uuid;
begin
  select s.class_id into v_class from public.students s where s.id = p_student;
  if v_class is null then raise exception 'Accès refusé' using errcode = '42501'; end if;
  perform public.zoo__class_mode_guard(v_class);
end $$;

create function public.zoo__out_view(p_student uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'rewards', coalesce((select o.rewards from public.zoo_out_students o where o.student_id = p_student), true),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'subject', a.subject, 'spec', a.spec, 'created_at', a.created_at,
        'done_at', a.done_at, 'last_done_at', a.last_done_at, 'done_count', a.done_count) order by a.created_at, a.id)
      from public.zoo_out_assign a where a.student_id = p_student and a.removed_at is null), '[]'::jsonb),
    'stickers', coalesce((select jsonb_agg(g.sticker order by g.gained_at, g.assign_id) from public.zoo_out_gains g where g.student_id = p_student), '[]'::jsonb),
    'credits', (select count(*) from public.zoo_out_gains g where g.student_id = p_student and g.played_at is null))
$$;

create function public.teacher_out_get(p_student uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.zoo__out_guard(p_student);
  return public.zoo__out_view(p_student);
end $$;

-- Attribue un exercice hors classe (3 au plus par matière et par élève)
create function public.teacher_out_assign(p_student uuid, p_subject text, p_spec jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__out_guard(p_student);
  if p_subject is null or p_subject not in ('lecture','calcul') then raise exception 'Matière inconnue'; end if;
  if p_spec is null or jsonb_typeof(p_spec) <> 'object' or length(p_spec::text) > 1500 then raise exception 'Exercice incorrect'; end if;
  if p_subject = 'calcul' and (coalesce(p_spec->>'activity','') !~ '^[a-z_]{1,24}$' or coalesce(p_spec->>'level','') !~ '^[A-Za-z0-9_-]{1,32}$') then raise exception 'Exercice incorrect'; end if;
  if p_subject = 'lecture' and coalesce(p_spec->>'type','') !~ '^[a-z]{1,16}$' then raise exception 'Exercice incorrect'; end if;
  perform 1 from public.students s where s.id = p_student for update;
  -- dix exercices hors classe en cours au plus par élève, lecture et calcul réunis ; un dépassement déjà présent n'est jamais effacé, il bloque seulement l'ajout
  if (select count(*) from public.zoo_out_assign a where a.student_id = p_student and a.removed_at is null) >= 10 then
    raise exception 'Dix exercices hors classe au plus';
  end if;
  insert into public.zoo_out_assign(student_id, teacher_id, subject, spec) values (p_student, auth.uid(), p_subject, p_spec);
  return public.zoo__out_view(p_student);
end $$;

create function public.teacher_out_remove(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_student uuid;
begin
  select a.student_id into v_student from public.zoo_out_assign a where a.id = p_id;
  perform public.zoo__out_guard(v_student);
  update public.zoo_out_assign set removed_at = coalesce(removed_at, now()) where id = p_id;
  return public.zoo__out_view(v_student);
end $$;

-- Case « Récompenses hors classe » (cochée tant qu'aucun choix n'est enregistré) : couper n'efface rien, cocher ne donne rien pour le passé
create function public.teacher_out_rewards(p_student uuid, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__out_guard(p_student);
  if p_on is null then raise exception 'Réglage inconnu'; end if;
  insert into public.zoo_out_students(student_id, rewards) values (p_student, p_on)
    on conflict (student_id) do update set rewards = excluded.rewards, updated_at = now();
  return public.zoo__out_view(p_student);
end $$;

create function public.zoo__out_student(p_token text) returns public.students
language sql stable security definer set search_path = '' as $$
  select s.* from public.student_sessions ss join public.students s on s.id = ss.student_id
  where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now() limit 1
$$;

-- Ce que voit l'élève : ses exercices hors classe, ses autocollants, ses parties gardées
create function public.student_out_state(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.students; v jsonb;
begin
  s := public.zoo__out_student(p_token);
  if s.id is null then raise exception 'Session expirée' using errcode = '42501'; end if;
  v := public.zoo__out_view(s.id);
  return jsonb_build_object('out', coalesce((public.zoo__mode_info(s.class_id, s.id, now())->>'out')::boolean, false),
    'rewards', v->'rewards', 'stickers', v->'stickers', 'credits', v->'credits',
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', x->'id', 'subject', x->'subject', 'spec', x->'spec',
      'done', (x->>'done_at') is not null) order by ord) from jsonb_array_elements(v->'list') with ordinality t(x, ord)), '[]'::jsonb));
end $$;

-- Exercice terminé hors classe : « Fait hors classe » quel que soit le score. Jamais une validation.
-- Récompenses cochées et premier achèvement : exactement un autocollant et une partie (clé primaire de zoo_out_gains).
create function public.student_out_done(p_token text, p_id uuid, p_stats jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.students; a public.zoo_out_assign; v_first boolean; v_gain boolean := false; v_sticker integer; v_n integer;
begin
  s := public.zoo__out_student(p_token);
  if s.id is null then raise exception 'Session expirée' using errcode = '42501'; end if;
  if not coalesce((public.zoo__mode_info(s.class_id, s.id, now())->>'out')::boolean, false) then raise exception 'EN_CLASSE' using errcode = 'P0001'; end if;
  perform 1 from public.students x where x.id = s.id for update;   -- un seul achèvement à la fois par élève
  select * into a from public.zoo_out_assign where id = p_id and student_id = s.id and removed_at is null for update;
  if not found then raise exception 'Exercice inconnu' using errcode = 'P0001'; end if;
  v_first := a.done_at is null;
  if v_first or a.last_done_at is null or a.last_done_at < now() - interval '10 seconds' then   -- un double envoi ne compte qu'une fois
    update public.zoo_out_assign set done_at = coalesce(done_at, now()), last_done_at = now(), done_count = done_count + 1,
      last_stats = case when p_stats is not null and jsonb_typeof(p_stats) = 'object' and length(p_stats::text) <= 300 then p_stats end
      where id = a.id;
  end if;
  if v_first and coalesce((select o.rewards from public.zoo_out_students o where o.student_id = s.id), true) then
    select count(*) into v_sticker from public.zoo_out_gains g where g.student_id = s.id;
    insert into public.zoo_out_gains(assign_id, student_id, sticker) values (a.id, s.id, v_sticker) on conflict (assign_id) do nothing;
    get diagnostics v_n = row_count; v_gain := v_n > 0;
  end if;
  return jsonb_build_object('done', true, 'first', v_first, 'gain', v_gain, 'sticker', case when v_gain then v_sticker end,
    'credits', (select count(*) from public.zoo_out_gains g where g.student_id = s.id and g.played_at is null));
end $$;

-- Jouer une partie gardée : hors classe seulement, case cochée, une partie consommée une seule fois
create function public.student_out_play(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.students; v_id uuid;
begin
  s := public.zoo__out_student(p_token);
  if s.id is null then raise exception 'Session expirée' using errcode = '42501'; end if;
  if not coalesce((public.zoo__mode_info(s.class_id, s.id, now())->>'out')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'class'); end if;
  if not coalesce((select o.rewards from public.zoo_out_students o where o.student_id = s.id), true) then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  update public.zoo_out_gains set played_at = now()
    where assign_id = (select g.assign_id from public.zoo_out_gains g where g.student_id = s.id and g.played_at is null
      order by g.gained_at, g.assign_id limit 1 for update skip locked)
    returning assign_id into v_id;
  if v_id is null then return jsonb_build_object('ok', false, 'reason', 'none'); end if;
  return jsonb_build_object('ok', true, 'credits', (select count(*) from public.zoo_out_gains g where g.student_id = s.id and g.played_at is null));
end $$;

-- Calcul hors classe : seule une série d'un exercice attribué HORS CLASSE est acceptée (remplace la règle de 20261226,
-- qui acceptait l'exercice donné en classe : celui-ci attend maintenant le retour en classe).
create or replace function public.lab__outside_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_class uuid;
begin
  select s.class_id into v_class from public.students s where s.id = new.student_id;
  if coalesce((public.zoo__mode_info(v_class, new.student_id, now())->>'out')::boolean, false)
    and not exists (select 1 from public.zoo_out_assign a where a.student_id = new.student_id and a.subject = 'calcul' and a.removed_at is null
      and a.spec->>'activity' = new.activity and a.spec->>'level' = new.level) then
    raise exception 'HORS_CLASSE' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function public.zoo__out_guard(uuid), public.zoo__out_view(uuid), public.zoo__out_student(text), public.lab__outside_guard() from public, anon, authenticated;
revoke all on function public.teacher_out_get(uuid), public.teacher_out_assign(uuid,text,jsonb), public.teacher_out_remove(uuid), public.teacher_out_rewards(uuid,boolean) from public, anon;
grant execute on function public.teacher_out_get(uuid), public.teacher_out_assign(uuid,text,jsonb), public.teacher_out_remove(uuid), public.teacher_out_rewards(uuid,boolean) to authenticated;
revoke all on function public.student_out_state(text), public.student_out_done(text,uuid,jsonb), public.student_out_play(text) from public;
grant execute on function public.student_out_state(text), public.student_out_done(text,uuid,jsonb), public.student_out_play(text) to anon, authenticated;
