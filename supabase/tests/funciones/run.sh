#!/usr/bin/env bash
# C-002: funciones SECURITY DEFINER con parámetro de organización probadas contra otra empresa,
# con las definiciones de producción, en una base descartable.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/funciones/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${FUNCIONES_TEST_DB:-obraflow_funciones_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql 00_definiciones_produccion.sql 10_cruce_empresas.sql 20_oficios_por_defecto.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
