-- Essai du temps actif du Zoo de Calcul (migration 20261220) sur la base FACTICE, à la suite de test_calcul_activites.sql.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\o /dev/null
\ir ../../supabase/migrations/20261220_calcul_temps_actif.sql
create function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
\set T4 'repeat(''4'',64)'
update public.lab_calc_progress set progress = '{}' where student_id = '54000000-0000-0000-0000-000000000004';
set role anon;
select public.lab_student_time(:T4, 60);
reset role;
select pg_temp.expect((select (progress->'days'->>to_char(now() at time zone 'Europe/Paris','YYYY-MM-DD'))::integer from public.lab_calc_progress where student_id = '54000000-0000-0000-0000-000000000004') = 60, 'premier envoi : 60 s rangées au jour de Paris');
set role anon;
select public.lab_student_time(:T4, 120);
reset role;
select pg_temp.expect((select (progress->'days'->>to_char(now() at time zone 'Europe/Paris','YYYY-MM-DD'))::integer from public.lab_calc_progress where student_id = '54000000-0000-0000-0000-000000000004') <= 70, 'envoi immédiat : plafonné au temps écoulé (+5 s)');
set role anon;
select public.lab_student_time(:T4, 0);
select public.lab_student_time(:T4, -5);
select public.lab_student_time(:T4, null);
reset role;
select pg_temp.expect((select progress->'days' ? to_char(now() at time zone 'Europe/Paris','YYYY-MM-DD') from public.lab_calc_progress where student_id = '54000000-0000-0000-0000-000000000004'), '0, négatif ou vide : ignorés');
-- vieux jours : 45 gardés
update public.lab_calc_progress set progress = jsonb_build_object('days', (select jsonb_object_agg(to_char(date '2026-01-01' + g, 'YYYY-MM-DD'), 10) from generate_series(0, 59) g)) where student_id = '54000000-0000-0000-0000-000000000004';
set role anon;
select public.lab_student_time(:T4, 30);
reset role;
select pg_temp.expect((select count(*) from public.lab_calc_progress, jsonb_object_keys(progress->'days') where student_id = '54000000-0000-0000-0000-000000000004') = 45, '45 jours gardés');
select pg_temp.expect((select progress->'days' ? to_char(now() at time zone 'Europe/Paris','YYYY-MM-DD') from public.lab_calc_progress where student_id = '54000000-0000-0000-0000-000000000004'), 'le jour du jour est gardé');
\o
select 'OK temps actif';
