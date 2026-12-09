-- Essai du Mode Maison du Zoo de Calcul (migration 20261218) sur la base FACTICE. Lancé par run_mode_maison_tests.sh.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
-- Tables et fonctions du Calcul telles qu'elles sont en ligne (réduites au nécessaire)
create table public.lab_calc_progress (student_id uuid primary key, progress jsonb not null default '{}', test_coins int not null default 0, test_credits int not null default 0, updated_at timestamptz not null default now(), wheels_used int not null default 0);
create table public.lab_calc_rounds (student_id uuid not null, round_id uuid not null, activity text not null, level text not null, correct int not null, total int not null, coins int not null default 0, created_at timestamptz not null default now(), primary key (student_id, round_id));
create table public.lab_calc_ops (student_id uuid not null, op_id uuid not null, kind text, delta_coins int, delta_credits int, primary key (student_id, op_id));
create table public.lab_calc_assignments (student_id uuid primary key, teacher_id uuid not null, activity text not null, level text not null, assigned_at timestamptz not null default clock_timestamp(), completed_at timestamptz);
create table public.zoo_class_pedagogy (class_id uuid, subject text, settings jsonb);
create function public.zoo__calculation_settings(t uuid, c uuid) returns jsonb language sql stable as $$ select '{"pass":80}'::jsonb $$;
create function public.zoo__reading_settings(t uuid) returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create function public.lab__shared_wallet() returns boolean language sql stable as $$ select true $$;
create function public.lab__require_student(p_token text) returns uuid language plpgsql stable security definer set search_path to '' as $$ declare v uuid; begin
  select student_id into v from public.student_sessions where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and expires_at > now();
  if v is null then raise exception 'Accès refusé' using errcode = '42501'; end if; return v; end $$;
create function public.lab__wheels_earned(p jsonb) returns integer language sql immutable set search_path to '' as $$
  select coalesce((select sum(case when (l.value->>'ok')::integer >= 2 then 2 else 1 end)::integer
        from jsonb_each(case when jsonb_typeof(p->'levels') = 'object' then p->'levels' else '{}'::jsonb end) l
        where jsonb_typeof(l.value) = 'object' and coalesce(l.value->>'ok', '') ~ '^[0-9]{1,6}$' and (l.value->>'ok')::integer >= 1), 0)
    + case when coalesce(p->>'gsw', '') ~ '^[0-9]{1,6}$' then (p->>'gsw')::integer else 0 end $$;
create function public.lab__complete_assignment() returns trigger language plpgsql as $$ begin return new; end $$;
create trigger lab_calc_complete_assignment after insert on public.lab_calc_rounds for each row execute function public.lab__complete_assignment();
create function public.lab_student_submit_round(p_token text, p_round uuid, p_activity text, p_level text, p_correct integer, p_total integer, p_stats jsonb default '{}'::jsonb) returns jsonb language sql as $$ select null::jsonb $$;
create function public.lab_student_spin_wheel(p_token text) returns jsonb language sql as $$ select null::jsonb $$;
create function public.lab_student_buy_play(p_token text, p_op uuid) returns jsonb language sql as $$ select null::jsonb $$;
create function public.lab_student_use_play(p_token text, p_op uuid) returns jsonb language sql as $$ select null::jsonb $$;
create function public.lab_student_state(p_token text) returns jsonb language sql as $$ select null::jsonb $$;
create function public.lab__gs_round(v uuid, p_round uuid, p_level text, p_correct integer, p_total integer, p_stats jsonb) returns jsonb language sql as $$ select null::jsonb $$;
grant execute on function public.lab_student_submit_round(text,uuid,text,text,integer,integer,jsonb), public.lab_student_spin_wheel(text), public.lab_student_buy_play(text,uuid), public.lab_student_use_play(text,uuid), public.lab_student_state(text) to anon;

-- B enseignant ; classe B réglée (élève S2), classe D jamais réglée (élève S4)
insert into public.teachers values ('bbbbbbbb-0000-0000-0000-000000000002','b@x.test','B','teacher');
insert into public.classes values ('11111111-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','Classe B'),('44444444-0000-0000-0000-000000000004','bbbbbbbb-0000-0000-0000-000000000002','Classe D');
insert into public.students(id,teacher_id,class_id,nickname) values
 ('52000000-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','S2'),
 ('54000000-0000-0000-0000-000000000004','bbbbbbbb-0000-0000-0000-000000000002','44444444-0000-0000-0000-000000000004','S4');
insert into public.student_sessions select encode(extensions.digest(repeat('2',64),'sha256'),'hex'), '52000000-0000-0000-0000-000000000002', now()+interval '1 day';
insert into public.student_sessions select encode(extensions.digest(repeat('4',64),'sha256'),'hex'), '54000000-0000-0000-0000-000000000004', now()+interval '1 day';
alter table public.student_progress add column if not exists updated_at timestamptz not null default now(), add column if not exists pending_credits int not null default 0, add column if not exists given_vouchers jsonb not null default '[]', add column if not exists pending_level jsonb not null default '[]';
alter table public.students add column if not exists avatar text;
\ir ../../supabase/migrations/20261215_mode_maison_socle.sql
\ir ../../supabase/migrations/20261216_mode_maison_lecture.sql
\ir ../../supabase/migrations/20261217_mode_maison_scores_cadeaux.sql
\ir ../../supabase/migrations/20261218_mode_maison_calcul.sql

create function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
create function pg_temp.p2() returns public.lab_calc_progress language sql security definer as $$ select * from public.lab_calc_progress where student_id = '52000000-0000-0000-0000-000000000002' $$;
grant execute on function pg_temp.p2() to anon;
\set A '''bbbbbbbb-0000-0000-0000-000000000002'''
\set CB '''11111111-0000-0000-0000-000000000001'''
\set T2 'repeat(''2'',64)'
\set T4 'repeat(''4'',64)'

-- 1. Classe jamais réglée : tout comme avant (pièces, roue, exercice donné terminé)
insert into public.lab_calc_assignments(student_id, teacher_id, activity, level) values ('54000000-0000-0000-0000-000000000004', :A, 'addition', 'a5');
set role anon;
select pg_temp.expect(public.lab_student_state(:T4) @> '{"mode":"legacy","wheels":0,"progress":{}}'::jsonb, 'historique : état vide, mode legacy');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'addition', 'a5', 5, 5, '{"calcs":["2+3"]}') @> '{"inserted":true,"coins":2,"shared":true,"success":true,"level":{"ok":1,"r":1}}'::jsonb, 'historique : série réussie, 2 pièces');
select pg_temp.expect(public.lab_student_state(:T4) @> '{"wheels":1,"progress":{"levels":{"addition:a5":{"ok":1}},"calcs":{"2+3":1}}}'::jsonb, 'historique : étape officielle, une roue');
select pg_temp.expect((public.lab_student_spin_wheel(:T4)->>'wheels')::int = 0, 'historique : roue tournée');
select pg_temp.expect(public.lab_student_submit_round(:T4, gen_random_uuid(), 'gs', 'chiffres-1', 5, 5, '{}') @> '{"success":true,"wheels":1}'::jsonb, 'historique : série GS réussie, une roue');
reset role;
select pg_temp.expect((select completed_at is not null from public.lab_calc_assignments where student_id = '54000000-0000-0000-0000-000000000004'), 'historique : exercice donné terminé');
select pg_temp.expect((select practice is null and progress->>'gsw' = '1' from public.lab_calc_progress where student_id = '54000000-0000-0000-0000-000000000004'), 'historique : aucun entraînement rangé');
select pg_temp.expect((select pending_coins + pending_credits > 2 from public.student_progress where student_id = '54000000-0000-0000-0000-000000000004'), 'historique : pièces et gain de la roue en attente dans le portefeuille');
select pg_temp.expect(not exists(select 1 from public.lab_calc_rounds where practice), 'historique : aucune série marquée maison');

-- 2. Classe B : une série officielle en classe, puis gel (Mode Maison)
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"protection":"auto","frozen":false}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.lab_student_state(:T2)->>'mode' in ('class','home'), 'classe réglée : mode classe ou maison selon l''heure');
reset role;
insert into public.lab_calc_progress(student_id, progress, test_coins, test_credits) values ('52000000-0000-0000-0000-000000000002',
  '{"levels":{"nombres:n10":{"r":1,"q":5,"c":5,"ok":1,"best":100},"addition:a5":{"r":2,"q":10,"c":3,"ok":0,"best":40}},"nums":{"3":2,"4":1},"calcs":{},"hist":[{"k":"nombres:n10"}],"gs":{"chiffres-1":{"r":1,"ok":1,"n":1}},"gsw":1,"gsr":"2026-12-01T10:00:00+00"}', 5, 2);
insert into public.lab_calc_assignments(student_id, teacher_id, activity, level) values ('52000000-0000-0000-0000-000000000002', :A, 'addition', 'a5');
insert into public.student_progress(student_id, teacher_id, progress, sync_version) values ('52000000-0000-0000-0000-000000000002', :A, '{"coins":9}', 5) on conflict (student_id) do update set progress = excluded.progress, sync_version = 5, pending_coins = 0, pending_credits = 0;
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":true}');
reset role; select set_config('request.jwt.claim.sub','',false) \gset
create temp table off as select progress, test_coins, test_credits, wheels_used, updated_at from pg_temp.p2();
grant select on off to anon;
set role anon;
select pg_temp.expect(public.lab_student_state(:T2) @> '{"mode":"home","why":"frozen","wheels":0,"test_coins":5,"progress":{"gsw":1,"levels":{"nombres:n10":{"ok":1}}}}'::jsonb, 'maison : état = officiel, aucune roue proposée (2 en attente)');
select pg_temp.expect(public.lab_student_submit_round(:T2, '00000000-0000-0000-0000-0000000000a1', 'addition', 'a5', 5, 5, '{"calcs":["2+3","1+1"]}') @> '{"inserted":true,"coins":0,"shared":false,"success":true,"home":true,"level":{"ok":1,"r":3,"q":15}}'::jsonb, 'maison : série réussie, 0 pièce, continue la fiche officielle');
select pg_temp.expect(public.lab_student_submit_round(:T2, '00000000-0000-0000-0000-0000000000a1', 'addition', 'a5', 5, 5, '{}') @> '{"inserted":false}'::jsonb, 'maison : même série envoyée deux fois = une fois');
select pg_temp.expect(public.lab_student_submit_round(:T2, gen_random_uuid(), 'addition', 'a5', 5, 5, '{}') @> '{"coins":0,"level":{"ok":2,"r":4}}'::jsonb, 'maison : deuxième réussite sur l''entraînement');
select pg_temp.expect(public.lab_student_submit_round(:T2, gen_random_uuid(), 'nombres', 'n10', 2, 5, '{"nums":["3","7"]}') @> '{"success":false,"home":true,"level":{"ok":1,"r":2}}'::jsonb, 'maison : série ratée rangée dans l''entraînement');
select pg_temp.expect(public.lab_student_submit_round(:T2, gen_random_uuid(), 'gs', 'chiffres-1', 5, 5, '{}') @> '{"success":true,"validated":true,"wheels":0,"home":true}'::jsonb, 'maison : série GS réussie (étape validée à l''entraînement), aucune roue');
select pg_temp.expect(public.lab_student_submit_round(:T2, gen_random_uuid(), 'gs', 'rituel', 0, 1, '{}') @> '{"home":true}'::jsonb, 'maison : rituel GS rangé dans l''entraînement');
select pg_temp.expect(public.lab_student_state(:T2) @> '{"mode":"home","wheels":0,"progress":{"gsw":1,"levels":{"addition:a5":{"ok":2,"r":4},"nombres:n10":{"ok":1,"r":2}},"nums":{"3":3,"4":1,"7":1},"calcs":{"2+3":1,"1+1":1}}}'::jsonb, 'maison : l''élève voit officiel + entraînement');
select pg_temp.expect(public.lab_student_state(:T2)->'progress'->'gs'->'chiffres-1'->>'val' is not null and public.lab_student_state(:T2)->'progress'->>'gsr' > '2026-12-01T10:00:00+00', 'maison : GS validé et rituel visibles pour l''élève');
select pg_temp.expect_fail($$select public.lab_student_spin_wheel(repeat('2',64))$$, 'maison : roue refusée');
select pg_temp.expect(public.lab_student_buy_play(:T2, gen_random_uuid()) @> '{"done":false,"reason":"home","test_coins":5}'::jsonb, 'maison : achat de partie refusé');
select pg_temp.expect(public.lab_student_use_play(:T2, gen_random_uuid()) @> '{"done":false,"reason":"home","test_credits":2}'::jsonb, 'maison : partie non dépensée');
select pg_temp.expect_fail($$select public.lab_student_submit_round(repeat('2',64), gen_random_uuid(), 'addition', 'a5', 9, 5, '{}')$$, 'maison : données invalides toujours refusées');
select pg_temp.expect((select (t.progress, t.test_coins, t.test_credits, t.wheels_used, t.updated_at) = (o.progress, o.test_coins, o.test_credits, o.wheels_used, o.updated_at) from pg_temp.p2() t, off o), 'maison : rien d''officiel n''a bougé (étapes, pièces, roues, date)');
select pg_temp.expect((select practice ? 'levels' and not practice ? 'gsw' and practice_at is not null from pg_temp.p2()), 'maison : entraînement rangé à part, sans compteur de roues');
reset role;
select pg_temp.expect((select count(*) = 5 and bool_and(practice) and sum(coins) = 0 from public.lab_calc_rounds where student_id = '52000000-0000-0000-0000-000000000002'), 'maison : 5 séries marquées maison, 0 pièce');
select pg_temp.expect((select completed_at is null from public.lab_calc_assignments where student_id = '52000000-0000-0000-0000-000000000002'), 'maison : l''exercice donné reste à faire');
select pg_temp.expect((select pending_coins = 0 and pending_credits = 0 and progress = '{"coins":9}' from public.student_progress where student_id = '52000000-0000-0000-0000-000000000002'), 'maison : portefeuille intact');

-- 3. Retour en classe : l'officiel reprend là où il en était, les séries comptent de nouveau
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":false,"protection":"off"}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.lab_student_state(:T2) @> '{"mode":"legacy","wheels":2,"progress":{"levels":{"addition:a5":{"ok":0,"r":2}},"nums":{"3":2}}}'::jsonb and not public.lab_student_state(:T2)->'progress'->'nums' ? '7', 'retour : l''élève revoit l''officiel, ses 2 roues l''attendent');
select pg_temp.expect(public.lab_student_submit_round(:T2, gen_random_uuid(), 'addition', 'a5', 4, 5, '{}') @> '{"coins":1,"shared":true,"success":true,"level":{"ok":1,"r":3}}'::jsonb and not public.lab_student_submit_round(:T2, gen_random_uuid(), 'nombres', 'n10', 1, 5, '{}') ? 'home', 'retour : série officielle, 1 pièce');
select pg_temp.expect((public.lab_student_spin_wheel(:T2)->>'wheels')::int = 2, 'retour : roue tournée (3 gagnées, 1 utilisée)');
reset role;
select pg_temp.expect((select completed_at is not null from public.lab_calc_assignments where student_id = '52000000-0000-0000-0000-000000000002'), 'retour : exercice donné terminé par la série en classe');
select pg_temp.expect((select practice->'levels'->'addition:a5'->>'ok' = '2' from pg_temp.p2()), 'retour : l''entraînement de la maison est gardé');
-- de nouveau à la maison : l'officiel a avancé sur n10 (3 séries), l'entraînement reste devant sur a5
set role authenticated; select set_config('request.jwt.claim.sub', :A, false) \gset
select public.teacher_class_mode_set(:CB,'{"frozen":true,"protection":"auto"}');
set role anon; select set_config('request.jwt.claim.sub','',false) \gset
select pg_temp.expect(public.lab_student_state(:T2) @> '{"mode":"home","progress":{"levels":{"addition:a5":{"ok":2,"r":4},"nombres:n10":{"ok":1,"r":2}}}}'::jsonb, 'maison de nouveau : jamais en dessous de l''officiel ni de l''entraînement');
reset role;
-- 4. Fusion : cas limites
select pg_temp.expect(public.lab__home_merge('{"a":1}', null) = '{"a":1}'::jsonb and public.lab__home_merge(null, null) = '{}'::jsonb, 'fusion : sans entraînement = officiel');
select pg_temp.expect(public.lab__home_merge('{"gsw":3,"gs":{"x-1":{"r":5,"val":"d"}}}', '{"gsw":9,"gs":{"x-1":{"r":9}}}') @> '{"gsw":3,"gs":{"x-1":{"r":5,"val":"d"}}}'::jsonb, 'fusion : étape GS validée en classe gardée, roues officielles seulement');
select pg_temp.expect(not has_function_privilege('anon', 'public.lab__home_merge(jsonb,jsonb)', 'execute'), 'fusion : fonction interne non appelable');
