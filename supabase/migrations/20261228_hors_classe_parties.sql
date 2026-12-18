-- Mode hors classe : « Parties gagnées par exercice réussi » (1, 2 ou 3) réglé élève par élève, sous la case « Récompenses hors classe ».
-- À appliquer APRÈS 20261227, avec l'accord de Gabriel, avant de publier la page qui l'utilise.
-- Règles :
--  * 1 par défaut (pas de ligne, ou ligne existante) : rien ne change pour les profils déjà réglés ;
--  * le nombre est figé au moment du gain (premier achèvement, case cochée) : changer le réglage ne touche jamais les gains passés ;
--  * toujours un seul gain par exercice (clé primaire de zoo_out_gains) : ni second gain en refaisant, rechargeant ou envoyant deux fois ;
--  * décocher la case garde le nombre choisi ; le recocher le retrouve ;
--  * aucune autre table touchée (pièces, parties de classe, roue, progression, missions, droits, attributions).

alter table public.zoo_out_students add column games smallint not null default 1 check (games between 1 and 3);
alter table public.zoo_out_gains add column games smallint not null default 1 check (games between 1 and 3);   -- parties accordées par ce gain
alter table public.zoo_out_gains add column played smallint not null default 0;                                 -- parties déjà jouées
update public.zoo_out_gains set played = 1 where played_at is not null;                                          -- anciennes parties jouées
alter table public.zoo_out_gains add constraint zoo_out_gains_played check (played between 0 and games);
-- played_at = date où la dernière partie de ce gain a été jouée (inchangé pour un gain d'une partie)

create or replace function public.zoo__out_view(p_student uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'rewards', coalesce((select o.rewards from public.zoo_out_students o where o.student_id = p_student), true),
    'games', coalesce((select o.games from public.zoo_out_students o where o.student_id = p_student), 1),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'subject', a.subject, 'spec', a.spec, 'created_at', a.created_at,
        'done_at', a.done_at, 'last_done_at', a.last_done_at, 'done_count', a.done_count) order by a.created_at, a.id)
      from public.zoo_out_assign a where a.student_id = p_student and a.removed_at is null), '[]'::jsonb),
    'stickers', coalesce((select jsonb_agg(g.sticker order by g.gained_at, g.assign_id) from public.zoo_out_gains g where g.student_id = p_student), '[]'::jsonb),
    'credits', (select coalesce(sum(g.games - g.played), 0)::int from public.zoo_out_gains g where g.student_id = p_student and g.played_at is null))
$$;

-- Nombre de parties par exercice réussi (enseignant de la classe ou admin : même contrôle que la case)
create function public.teacher_out_games(p_student uuid, p_games integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__out_guard(p_student);
  if p_games is null or p_games not between 1 and 3 then raise exception 'Réglage inconnu'; end if;
  insert into public.zoo_out_students(student_id, rewards, games) values (p_student, true, p_games)
    on conflict (student_id) do update set games = excluded.games, updated_at = now();   -- la case reste comme elle était
  return public.zoo__out_view(p_student);
end $$;

-- Identique à 20261227, sauf : le gain porte le nombre de parties réglé à ce moment ; la réponse le donne (« parties »)
create or replace function public.student_out_done(p_token text, p_id uuid, p_stats jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.students; a public.zoo_out_assign; v_first boolean; v_gain boolean := false; v_sticker integer; v_n integer; v_games smallint;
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
    v_games := coalesce((select o.games from public.zoo_out_students o where o.student_id = s.id), 1);
    select count(*) into v_sticker from public.zoo_out_gains g where g.student_id = s.id;
    insert into public.zoo_out_gains(assign_id, student_id, sticker, games) values (a.id, s.id, v_sticker, v_games) on conflict (assign_id) do nothing;
    get diagnostics v_n = row_count; v_gain := v_n > 0;
  end if;
  return jsonb_build_object('done', true, 'first', v_first, 'gain', v_gain, 'sticker', case when v_gain then v_sticker end,
    'parties', case when v_gain then v_games end,
    'credits', (select coalesce(sum(g.games - g.played), 0)::int from public.zoo_out_gains g where g.student_id = s.id and g.played_at is null));
end $$;

-- Identique à 20261227, sauf : une partie consommée à la fois dans le plus ancien gain qui en a encore
create or replace function public.student_out_play(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.students; v_id uuid;
begin
  s := public.zoo__out_student(p_token);
  if s.id is null then raise exception 'Session expirée' using errcode = '42501'; end if;
  if not coalesce((public.zoo__mode_info(s.class_id, s.id, now())->>'out')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'class'); end if;
  if not coalesce((select o.rewards from public.zoo_out_students o where o.student_id = s.id), true) then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  update public.zoo_out_gains set played = played + 1, played_at = case when played + 1 >= games then now() end
    where assign_id = (select g.assign_id from public.zoo_out_gains g where g.student_id = s.id and g.played_at is null
      order by g.gained_at, g.assign_id limit 1 for update skip locked)
    returning assign_id into v_id;
  if v_id is null then return jsonb_build_object('ok', false, 'reason', 'none'); end if;
  return jsonb_build_object('ok', true, 'credits', (select coalesce(sum(g.games - g.played), 0)::int from public.zoo_out_gains g where g.student_id = s.id and g.played_at is null));
end $$;

revoke all on function public.teacher_out_games(uuid, integer) from public, anon;
grant execute on function public.teacher_out_games(uuid, integer) to authenticated;
