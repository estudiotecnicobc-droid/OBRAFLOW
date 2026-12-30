#!/usr/bin/env bash
# audit_log cerrado al cliente y tope diario de IA, en una base descartable. Incluye la reversión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/auditoria_ia/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${AUDITORIA_IA_TEST_DB:-obraflow_auditoria_ia_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run ../rls/00_stubs.sql
run ../rls/01_schema_snapshot.sql
run ../admin/00_auth_users_stub.sql
run ../../migrations/20261230100000_audit_log_y_tope_ia.sql
run 10_audit_log_y_tope.sql
run ../../rollback/20261230100000_revertir_audit_log_y_tope_ia.sql
run ../../migrations/20261230100000_audit_log_y_tope_ia.sql
