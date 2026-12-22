#!/usr/bin/env bash
# APU de steel frame y de obra gruesa del Catálogo ObraFlow: carga, repetición sin duplicados,
# costos coherentes y reversión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/catalogo/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${CATALOGO_TEST_DB:-obraflow_catalogo_test}"
MIG=../../migrations/20261221100000_apu_steel_frame.sql
OG=../../migrations/20261222100000_catalogo_obra_gruesa.sql
OG_REV=../../rollback/20261222100000_revertir_catalogo_obra_gruesa.sql
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$MIG" "$OG" 00_catalogo_minimo.sql "$MIG" "$MIG" 10_steel_frame.sql \
  20_obra_gruesa_fixture.sql "$OG" "$OG" 30_obra_gruesa.sql "$OG_REV" 31_reversion_obra_gruesa.sql "$OG" 30_obra_gruesa.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
