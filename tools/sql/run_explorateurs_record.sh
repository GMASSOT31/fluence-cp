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
sql "-c 'alter table public.students add column avatar text; alter table public.classes add column ghosted_at timestamptz; create table public.teacher_zoo_settings(teacher_id uuid primary key, settings jsonb)'"
sql "-f $M/20261215_mode_maison_socle.sql"
sql "-c 'alter table public.student_progress add column updated_at timestamptz not null default now(), add column pending_credits int not null default 0'"
for m in 20261216_mode_maison_lecture 20261217_mode_maison_scores_cadeaux 20261225_mode_hors_classe; do sql "-f $M/$m.sql"; done   # règles en vigueur : gel, vacances, hors classe, sauvegarde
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

# Changements validés pendant que l'appel attend son tour : le versement (ou la fin) doit juger la situation une fois son tour venu.
# Une première connexion change la situation et garde le verrou 1,5 s ; l'appel part 0,5 s après son début, donc avant qu'elle soit validée.
flux() { su postgres -c "$BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -At -f -"; }
LEA=50000000-0000-0000-0000-000000000001; CLASSE=cccccccc-0000-0000-0000-000000000001; PARTIE=70000000-0000-0000-0000-000000000001
course() { # nom, changement, retour à la normale, appel, réponse attendue, résultat déjà rangé de la partie
  echo "delete from public.zoo_explo_runs; delete from public.zoo_explo_records;
    update public.student_progress set sync_version=1, progress=progress||'{\"coins\":5}';
    insert into public.zoo_explo_runs(id,student_id,class_id,map,rules,started_at,result,value_ms) values ('$PARTIE','$LEA','$CLASSE','paris','e1',clock_timestamp()-interval '41 seconds',$6);" | flux
  echo "begin; $2; select 1 from public.student_progress where student_id='$LEA' for update; select pg_sleep(1.5); commit;" | flux >/dev/null & W=$!
  sleep 0.5; R=$(echo "$4;" | flux); wait $W
  X=$(echo "select (progress->>'coins')||' '||sync_version||' '||(select count(*) from public.zoo_explo_records) from public.student_progress where student_id='$LEA';" | flux); echo "$3;" | flux
  [ "$R" = "$5" ] && [ "$X" = "5 1 0" ] || { echo "ECHEC : course « $1 » : $R / $X"; exit 1; }; }
PAIE="select public.student_explo_reward('jeton-lea','$PARTIE',1)->>'reason'"; DUE="'{\"ok\":true,\"gain\":10}',41000"
FINI="select public.student_explo_finish('jeton-lea','$PARTIE',41000)->>'reason'"
PART="update public.students set class_id='cccccccc-0000-0000-0000-000000000002', teacher_id='bbbbbbbb-0000-0000-0000-000000000003' where id='$LEA'"
REVIENT="update public.students set class_id='$CLASSE', teacher_id='bbbbbbbb-0000-0000-0000-000000000002' where id='$LEA'"
course gel "insert into public.zoo_class_mode(class_id,frozen) values ('$CLASSE',true)" "delete from public.zoo_class_mode where class_id='$CLASSE'" "$PAIE" maison "$DUE"
course "récompenses" "update public.teacher_zoo_settings set settings=settings||'{\"reward\":false}'" "update public.teacher_zoo_settings set settings='{}'" "$PAIE" recompenses "$DUE"
course suspension "update public.students set ghosted_at=now() where id='$LEA'" "update public.students set ghosted_at=null where id='$LEA'" "$PAIE" eleve "$DUE"
course "classe au versement" "$PART" "$REVIENT" "$PAIE" classe "$DUE"
course "classe à la fin" "$PART" "$REVIENT" "$FINI" classe "null,null"
echo "OK         : gel, récompenses coupées, suspension ou changement de classe validés pendant l'attente : ni prime ni temps enregistré"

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
