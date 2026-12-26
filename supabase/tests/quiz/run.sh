#!/usr/bin/env bash
# Tests del test para redes: escritura anónima solo por función y lectura solo de master_admin.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/quiz/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${QUIZ_TEST_DB:-obraflow_quiz_test}"
MIG=../../migrations
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run ../rls/00_stubs.sql
run ../rls/01_schema_snapshot.sql
run ../admin/00_auth_users_stub.sql
run "$MIG"/20261226100000_test_redes.sql
for t in [1-9]*.sql; do
  run "$t"
done
