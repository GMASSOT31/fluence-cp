-- Mode hors classe : plafond d'exercices hors classe par élève, réglé PAR CLASSE (10, 15 ou 20 ; 10 par défaut).
-- À appliquer APRÈS 20261228, avec l'accord de Gabriel, AVANT de publier la page qui l'utilise.
-- Règles :
--  * pas de ligne dans zoo_out_classes = 10, comme aujourd'hui (aucune classe existante ne change) ;
--  * le plafond est lu par le serveur au moment de chaque attribution (teacher_out_assign) : c'est la seule source de vérité,
--    pour la fiche élève comme pour « Donner hors classe » (toute la classe ou élèves choisis), qui appellent la même fonction ;
--  * abaisser le plafond n'efface rien : un élève déjà au-dessus garde tous ses exercices, il ne peut plus en recevoir
--    tant qu'il n'est pas repassé sous la limite (un exercice retiré libère une place, comme avant) ;
--  * réglage par le propriétaire de la classe ou l'admin (zoo__class_mode_guard, mêmes droits que le mode hors classe) ;
--  * aucune autre table touchée : doublons, progression, récompenses, autocollants, parties, missions inchangés.
-- Retour arrière : voir docs/mode-hors-classe/avancement.md (« Plafond par classe »).

create table public.zoo_out_classes (
  class_id uuid primary key references public.classes(id) on delete cascade,
  max_out smallint not null default 10 check (max_out in (10, 15, 20)),
  updated_at timestamptz not null default now()
);
alter table public.zoo_out_classes enable row level security;
revoke all on public.zoo_out_classes from public, anon, authenticated;

-- Plafond de la classe actuelle de l'élève (10 si rien n'est réglé)
create function public.zoo__out_max(p_student uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select o.max_out from public.zoo_out_classes o join public.students s on s.class_id = o.class_id where s.id = p_student), 10)::int
$$;

-- Identique à 20261228, plus la clé « max » (plafond de la classe de l'élève)
create or replace function public.zoo__out_view(p_student uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'rewards', coalesce((select o.rewards from public.zoo_out_students o where o.student_id = p_student), true),
    'games', coalesce((select o.games from public.zoo_out_students o where o.student_id = p_student), 1),
    'max', public.zoo__out_max(p_student),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'subject', a.subject, 'spec', a.spec, 'created_at', a.created_at,
        'done_at', a.done_at, 'last_done_at', a.last_done_at, 'done_count', a.done_count) order by a.created_at, a.id)
      from public.zoo_out_assign a where a.student_id = p_student and a.removed_at is null), '[]'::jsonb),
    'stickers', coalesce((select jsonb_agg(g.sticker order by g.gained_at, g.assign_id) from public.zoo_out_gains g where g.student_id = p_student), '[]'::jsonb),
    'credits', (select coalesce(sum(g.games - g.played), 0)::int from public.zoo_out_gains g where g.student_id = p_student and g.played_at is null))
$$;

-- Identique à la version en ligne (20261227), sauf : la limite est celle de la classe au lieu de 10.
-- Message : « Dix exercices hors classe au plus » quand le plafond vaut 10 (texte inchangé, reconnu par les pages déjà ouvertes),
-- « Quinze … » ou « Vingt … » sinon.
create or replace function public.teacher_out_assign(p_student uuid, p_subject text, p_spec jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_max integer;
begin
  perform public.zoo__out_guard(p_student);
  if p_subject is null or p_subject not in ('lecture','calcul') then raise exception 'Matière inconnue'; end if;
  if p_spec is null or jsonb_typeof(p_spec) <> 'object' or length(p_spec::text) > 1500 then raise exception 'Exercice incorrect'; end if;
  if p_subject = 'calcul' and (coalesce(p_spec->>'activity','') !~ '^[a-z_]{1,24}$' or coalesce(p_spec->>'level','') !~ '^[A-Za-z0-9_-]{1,32}$') then raise exception 'Exercice incorrect'; end if;
  if p_subject = 'lecture' and coalesce(p_spec->>'type','') !~ '^[a-z]{1,16}$' then raise exception 'Exercice incorrect'; end if;
  perform 1 from public.students s where s.id = p_student for update;   -- un ajout à la fois par élève : deux clics ou deux onglets ne dépassent jamais le plafond
  v_max := public.zoo__out_max(p_student);
  -- exercices hors classe en cours, lecture et calcul réunis ; un dépassement déjà présent n'est jamais effacé, il bloque seulement l'ajout
  if (select count(*) from public.zoo_out_assign a where a.student_id = p_student and a.removed_at is null) >= v_max then
    raise exception '% exercices hors classe au plus', case v_max when 10 then 'Dix' when 15 then 'Quinze' when 20 then 'Vingt' else v_max::text end;
  end if;
  insert into public.zoo_out_assign(student_id, teacher_id, subject, spec) values (p_student, auth.uid(), p_subject, p_spec);
  return public.zoo__out_view(p_student);
end $$;

-- Lecture du plafond de la classe : {max, set, over} (over = élèves de la classe déjà au-dessus du plafond, rien d'effacé)
create function public.teacher_out_max_get(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_max integer; v_set boolean;
begin
  perform public.zoo__class_mode_guard(p_class);
  select o.max_out into v_max from public.zoo_out_classes o where o.class_id = p_class;
  v_set := v_max is not null; v_max := coalesce(v_max, 10);
  return jsonb_build_object('max', v_max, 'set', v_set,
    'over', (select count(*) from (select a.student_id from public.zoo_out_assign a join public.students s on s.id = a.student_id
      where s.class_id = p_class and a.removed_at is null group by a.student_id having count(*) > v_max) t));
end $$;

-- Réglage du plafond (10, 15 ou 20) : propriétaire de la classe ou admin
create function public.teacher_out_max_set(p_class uuid, p_max integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.zoo__class_mode_guard(p_class);
  if p_max is null or p_max not in (10, 15, 20) then raise exception 'Réglage inconnu'; end if;
  insert into public.zoo_out_classes(class_id, max_out) values (p_class, p_max)
    on conflict (class_id) do update set max_out = excluded.max_out, updated_at = now();
  return public.teacher_out_max_get(p_class);
end $$;

revoke all on function public.zoo__out_max(uuid) from public, anon, authenticated;
revoke all on function public.teacher_out_max_get(uuid), public.teacher_out_max_set(uuid, integer) from public, anon;
grant execute on function public.teacher_out_max_get(uuid), public.teacher_out_max_set(uuid, integer) to authenticated;
