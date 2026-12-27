#!/bin/sh
# Essaie la PROPOSITION de contrôle d'accès des cartes privées des Explorateurs sur un PostgreSQL LOCAL jetable
# (jamais sur Supabase), avec des données inventées. Usage : sh tools/sql/run_explorateurs_acces.sh
set -e
cd "$(dirname "$0")"
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=/var/tmp/pg_explo_test; P=5549
su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true
rm -rf $D; mkdir -p $D; chown postgres $D
su postgres -c "$BIN/initdb -D $D -A trust" >/dev/null
su postgres -c "$BIN/pg_ctl -D $D -o '-p $P -k /tmp' -l $D/log -w start" >/dev/null
trap 'su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true' EXIT
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -f stub_schema.sql -f stub_storage.sql -f ../../docs/explorateurs/acces-prive-proposition.sql"
if su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -At -f test_explorateurs_acces.sql" > $D/sortie 2>&1; then grep "^OK" $D/sortie; else cat $D/sortie; echo "ECHEC : contrôle d'accès des cartes privées"; exit 1; fi
# Bout en bout : la vraie fonction serveur, avec cette base et un faux service de stockage qui signe et expire
(cd ../.. && PSQL_EXPLO="$BIN/psql -h /tmp -p $P -U postgres -d postgres" node tools/test_explorateurs_prive_fonction.js)
if su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -At -f test_explorateurs_acces_retour.sql" > $D/retour 2>&1; then grep "^OK" $D/retour; else cat $D/retour; echo "ECHEC : retour arrière"; exit 1; fi
echo "=== EXPLORATEURS, ACCES PRIVE : CONTROLES SQL PASSENT ==="
