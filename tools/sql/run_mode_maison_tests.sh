#!/bin/sh
# Essaie la migration du Mode Maison sur un PostgreSQL LOCAL jetable (jamais sur Supabase). Usage : sh tools/sql/run_labo_tests.sh
# Demande les binaires PostgreSQL (/usr/lib/postgresql/*/bin) et l'utilisateur système « postgres ».
set -e
cd "$(dirname "$0")"
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=/var/tmp/pg_mode_test; P=5546
su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true
rm -rf $D; mkdir -p $D; chown postgres $D
su postgres -c "$BIN/initdb -D $D -A trust" >/dev/null
su postgres -c "$BIN/pg_ctl -D $D -o '-p $P -k /tmp' -l $D/log -w start" >/dev/null
trap 'su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true' EXIT
PSQL="su postgres -c \"cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q"
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -f stub_schema.sql"
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -f test_mode_maison.sql" 2>&1
# Zoo de Calcul : base à part (mêmes rôles), migration 20261218
su postgres -c "$BIN/createdb -h /tmp -p $P calcul"
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f stub_schema.sql"
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_mode_maison_calcul.sql" 2>&1
# Mode hors classe : migrations 20261225 et 20261226, même base, profils fictifs
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_mode_hors_classe.sql" 2>&1
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_hors_classe_exercices.sql" 2>&1
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_hors_classe_parties.sql" 2>&1
# Plafond hors classe par classe : migration 20261230, puis 8 attributions SIMULTANÉES (sessions distinctes) pour un élève à 9 sur 10
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_hors_classe_plafond.sql" 2>&1
Q="set role authenticated; select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);"
su postgres -c "$BIN/psql -h /tmp -p $P -d calcul -q -At -c \"$Q select count(*) from (select public.teacher_out_assign('84000000-0000-0000-0000-000000000004','lecture',jsonb_build_object('type','phono','sons',jsonb_build_array('c'||g))) from generate_series(1,9) g) t\"" >/dev/null
for i in 1 2 3 4 5 6 7 8; do
  su postgres -c "$BIN/psql -h /tmp -p $P -d calcul -q -At -c \"$Q select pg_sleep(0.2); select public.teacher_out_assign('84000000-0000-0000-0000-000000000004','lecture','{\\\"type\\\":\\\"listen\\\",\\\"sons\\\":[\\\"m$i\\\"]}')\"" >/dev/null 2>&1 &
done
wait
N=$(su postgres -c "$BIN/psql -h /tmp -p $P -d calcul -At -c \"select count(*) from public.zoo_out_assign where student_id='84000000-0000-0000-0000-000000000004' and removed_at is null\"")
if [ "$N" = "10" ]; then echo "OK         : 8 attributions simultanées à 9 sur 10 : une seule passe (10)"; else echo "ECHEC : attributions simultanées : $N exercices au lieu de 10"; exit 1; fi
# Activités ajoutées du Calcul (Je résous, Je compare, Je place) : migration 20261219, même base
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_calcul_activites.sql" 2>&1
# Temps actif du Calcul : migration 20261220, même base
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f test_calcul_temps.sql" 2>&1
# Échecs, traversée du pion, puis exercice donné du cahier de maths (migration 20261229) : une seule session (aides pg_temp communes), même base
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d calcul -v ON_ERROR_STOP=1 -q -f aides_essais.sql -f test_echecs.sql -f test_traversee_du_pion.sql -f test_exercice_donne_cahier.sql" 2>&1
echo "=== TOUS LES CONTROLES SQL PASSENT ==="
