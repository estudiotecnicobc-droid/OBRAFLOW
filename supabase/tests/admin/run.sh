#!/usr/bin/env bash
# Tests del panel de administración y de la protección de system_role, en una base descartable.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/admin/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${ADMIN_TEST_DB:-obraflow_admin_test}"
MIG=../../migrations
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run ../rls/00_stubs.sql
run ../rls/01_schema_snapshot.sql
run 00_auth_users_stub.sql
for m in "$MIG"/20261205100000_profiles_system_role_guard.sql "$MIG"/2026120510*_admin_*.sql "$MIG"/2027*_admin_*.sql; do
  [ -f "$m" ] && run "$m"
done
for t in [1-3]*.sql; do
  run "$t"
done
run "$MIG"/20270102100000_aceptacion_privacidad.sql
run 40_aceptacion_privacidad.sql
run "$MIG"/20270103100000_admin_segundo_factor.sql
run 50_segundo_factor.sql
