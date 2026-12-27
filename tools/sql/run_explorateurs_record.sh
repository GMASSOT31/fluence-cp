#!/bin/sh
# Essaie la migration 20270101 (record de classe des Explorateurs) et son retour arrière sur un PostgreSQL LOCAL jetable
# (jamais sur Supabase), avec des données inventées. Usage : sh tools/sql/run_explorateurs_record.sh
set -e
cd "$(dirname "$0")"
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=/var/tmp/pg_explo_record; P=5551
su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true
rm -rf $D; mkdir -p $D; chown postgres $D
su postgres -c "$BIN/initdb -D $D -A trust" >/dev/null
su postgres -c "$BIN/pg_ctl -D $D -o '-p $P -k /tmp' -l $D/log -w start" >/dev/null
trap 'su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true' EXIT
sql() { su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -At $1"; }
M=../../supabase/migrations
sql "-f stub_schema.sql"
sql "-c 'alter table public.students add column avatar text; create table public.teacher_zoo_settings(teacher_id uuid primary key, settings jsonb)'"
sql "-f $M/20261215_mode_maison_socle.sql"
sql "-f $M/20270101_explorateurs_record_classe.sql"
if sql "-f test_explorateurs_record.sql" > $D/sortie 2>&1; then grep "^OK" $D/sortie; else cat $D/sortie; echo "ECHEC : record de classe"; exit 1; fi

# Courses : deux élèves finissent en même temps ; puis huit envois simultanés du même résultat et de la même récompense
sql "-c 'delete from public.zoo_explo_runs' -c 'delete from public.zoo_explo_records' -c 'update public.student_progress set sync_version=1'"
sql "-c \"insert into public.zoo_explo_runs(id,student_id,class_id,map,rules,started_at) select ('70000000-0000-0000-0000-00000000000'||n)::uuid, ('50000000-0000-0000-0000-00000000000'||n)::uuid, 'cccccccc-0000-0000-0000-000000000001','paris','e1', clock_timestamp()-interval '41 seconds' from unnest(array[1,2,7,8]) n\""
for q in "lea 1 41000" "max 2 40000" "ali 7 42000" "eva 8 39900"; do set -- $q
  sql "-c \"select public.student_explo_finish('jeton-$1','70000000-0000-0000-0000-00000000000$2',$3)\"" >> $D/courses & done; wait
R=$(sql "-c \"select (public.student_explo_records('jeton-lea')->'records'->'paris:e1'->>'nickname')||' '||(select count(*) from public.zoo_explo_records)||' '||(select sum(case when result->'prevAbs'='null' then 1 else 0 end) from public.zoo_explo_runs)\"")
[ "$R" = "eva 4 1" ] && echo "OK         : quatre fins simultanées : une seule première, le bon record (eva, 39,9 s)" || { echo "ECHEC : courses : $R"; cat $D/courses; exit 1; }
sql "-c \"update public.zoo_explo_runs set result=result||'{\\\"gain\\\":10}' where student_id='50000000-0000-0000-0000-000000000008'\" -c \"update public.student_progress set progress=progress||'{\\\"coins\\\":0}' where student_id='50000000-0000-0000-0000-000000000008'\""
for i in 1 2 3 4 5 6 7 8; do sql "-c \"select public.student_explo_reward('jeton-eva','70000000-0000-0000-0000-000000000008',1)\"" >/dev/null 2>&1 & done; wait
R=$(sql "-c \"select progress->>'coins' from public.student_progress where student_id='50000000-0000-0000-0000-000000000008'\"")
[ "$R" = "10" ] && echo "OK         : huit demandes simultanées de la même récompense : versée une seule fois" || { echo "ECHEC : récompense versée : $R"; exit 1; }

# Retour arrière, puis nouvelle application : tout s'efface proprement, rien d'autre ne bouge
A=$(sql "-c \"select md5(string_agg(student_id||progress::text||sync_version, ',' order by student_id)) from public.student_progress\"")
sql "-f ../../docs/explorateurs/record-classe-retour-arriere.sql"
N=$(sql "-c \"select (select count(*) from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and proname like '%explo%')+(select count(*) from pg_class where relname like 'zoo_explo%')\"")
B=$(sql "-c \"select md5(string_agg(student_id||progress::text||sync_version, ',' order by student_id)) from public.student_progress\"")
[ "$N" = "0" ] && [ "$A" = "$B" ] || { echo "ECHEC : retour arrière ($N objets restants)"; exit 1; }
sql "-f $M/20270101_explorateurs_record_classe.sql"
# Les deux scripts (record de classe, carte privée) peuvent vivre ensemble
sql "-f stub_storage.sql -f ../../docs/explorateurs/acces-prive-proposition.sql"
echo "OK         : retour arrière complet, sans toucher aux sauvegardes des élèves ; réapplicable ; compatible avec la proposition de carte privée"
echo "=== EXPLORATEURS, RECORD DE CLASSE : CONTROLES SQL PASSENT ==="
