#!/usr/bin/env bash
# Tests de invitaciones (email obligatorio y aceptación solo por la cuenta invitada), en una base descartable.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/invitaciones/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${INVITACIONES_TEST_DB:-obraflow_invitaciones_test}"
MIG=../../migrations
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run ../rls/00_stubs.sql
run ../rls/01_schema_snapshot.sql
run ../admin/00_auth_users_stub.sql
run "$MIG"/20261218120000_invitaciones_email_obligatorio.sql
for t in [1-9]*.sql; do
  run "$t"
done
