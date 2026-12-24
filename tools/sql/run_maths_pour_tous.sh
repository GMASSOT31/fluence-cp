#!/bin/sh
# Essaie la migration 20261231 (maths d'office) sur un PostgreSQL LOCAL jetable (jamais sur Supabase). Usage : sh tools/sql/run_maths_pour_tous.sh
set -e
cd "$(dirname "$0")"
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=/var/tmp/pg_maths_test; P=5547
su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true
rm -rf $D; mkdir -p $D; chown postgres $D
su postgres -c "$BIN/initdb -D $D -A trust" >/dev/null
su postgres -c "$BIN/pg_ctl -D $D -o '-p $P -k /tmp' -l $D/log -w start" >/dev/null
trap 'su postgres -c "$BIN/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1 || true' EXIT
su postgres -c "cd $(pwd) && $BIN/psql -h /tmp -p $P -d postgres -v ON_ERROR_STOP=1 -q -f test_maths_pour_tous.sql" 2>&1
echo "=== MATHS POUR TOUS : CONTROLES SQL PASSENT ==="
