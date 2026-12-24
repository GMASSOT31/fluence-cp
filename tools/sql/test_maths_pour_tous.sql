-- Essai LOCAL de la migration 20261231 (jamais sur Supabase). Lancé par run_maths_pour_tous.sh sur une base vide.
create schema if not exists auth;
create role anon; create role authenticated;
create table public.teachers (id uuid primary key, email text, role text not null default 'teacher', created_at timestamptz not null default now());
create table public.lab_access (id uuid primary key default gen_random_uuid(), subject_kind text not null check (subject_kind in ('teacher','student')),
  subject_id uuid not null, scope text not null default 'self' check (scope in ('self','self_and_students')),
  note text check (note is null or char_length(note) <= 200), created_at timestamptz not null default now(), revoked_at timestamptz, unique (subject_kind, subject_id));
create function pg_temp.expect(ok boolean, label text) returns void language plpgsql as $$ begin
  if ok then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
-- Avant : un compte avec accès, un compte dont l'accès a été retiré, un compte en « moi seul », un compte sans rien
insert into public.teachers(id) values ('aaaaaaaa-0000-0000-0000-000000000001'),('aaaaaaaa-0000-0000-0000-000000000002'),('aaaaaaaa-0000-0000-0000-000000000003'),('aaaaaaaa-0000-0000-0000-000000000004');
insert into public.lab_access(subject_kind, subject_id, scope, note, revoked_at) values
  ('teacher','aaaaaaaa-0000-0000-0000-000000000001','self_and_students','accordé',null),
  ('teacher','aaaaaaaa-0000-0000-0000-000000000002','self_and_students','retiré',now()),
  ('teacher','aaaaaaaa-0000-0000-0000-000000000003','self','moi seul',null);
\i ../../supabase/migrations/20261231_maths_pour_tous.sql
select pg_temp.expect((select count(*) from public.lab_access) = 4, 'une seule ligne ajoutée pour les comptes existants');
select pg_temp.expect((select scope = 'self_and_students' and revoked_at is null from public.lab_access where subject_id = 'aaaaaaaa-0000-0000-0000-000000000004'), 'le compte sans accès le reçoit pour lui et ses élèves');
select pg_temp.expect((select revoked_at is null and scope = 'self_and_students' and note = 'retiré' from public.lab_access where subject_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'un accès retiré avant ce jour est rétabli');
select pg_temp.expect((select scope = 'self' and note = 'moi seul' from public.lab_access where subject_id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'un accès « moi seul » n''est pas modifié');
select pg_temp.expect((select note = 'accordé' from public.lab_access where subject_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'un accès déjà accordé n''est pas modifié');
-- Nouveau compte
insert into public.teachers(id) values ('aaaaaaaa-0000-0000-0000-000000000005');
select pg_temp.expect((select count(*) = 1 from public.lab_access where subject_kind = 'teacher' and subject_id = 'aaaaaaaa-0000-0000-0000-000000000005' and scope = 'self_and_students' and revoked_at is null), 'un nouveau compte reçoit les maths à l''inscription');
-- Un retrait fait après la migration est respecté par le déclencheur
update public.lab_access set revoked_at = now() where subject_id = 'aaaaaaaa-0000-0000-0000-000000000005';
insert into public.teachers(id) values ('aaaaaaaa-0000-0000-0000-000000000006');
select pg_temp.expect((select revoked_at is not null from public.lab_access where subject_id = 'aaaaaaaa-0000-0000-0000-000000000005'), 'un retrait fait plus tard n''est pas défait par une nouvelle inscription');
update public.lab_access set revoked_at = null where subject_id = 'aaaaaaaa-0000-0000-0000-000000000005';
-- Rejouer la migration ne crée pas de doublon
\i ../../supabase/migrations/20261231_maths_pour_tous.sql
select pg_temp.expect((select count(*) from public.lab_access) = 6, 'migration rejouable sans doublon');
select pg_temp.expect((select count(*) from pg_trigger where tgname = 'zoo_maths_d_office') = 1, 'un seul déclencheur');
select pg_temp.expect(not has_function_privilege('authenticated', 'public.zoo__maths_d_office()', 'execute'), 'la fonction n''est pas appelable par un compte');
