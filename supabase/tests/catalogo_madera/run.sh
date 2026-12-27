#!/usr/bin/env bash
# Muro de wood frame y entrepiso de madera del Catálogo ObraFlow: corrección, repetición y reversión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/catalogo_madera/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${MADERA_TEST_DB:-obraflow_madera_test}"
MIG=../../migrations/20261226130000_corregir_apu_madera.sql
REV=../../rollback/20261226130000_revertir_apu_madera.sql
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$MIG" ../catalogo/00_catalogo_minimo.sql ../../migrations/20261221100000_apu_steel_frame.sql \
  ../catalogo/20_obra_gruesa_fixture.sql ../../migrations/20261222100000_catalogo_obra_gruesa.sql 00_antes.sql \
  "$MIG" "$MIG" 10_corregido.sql "$REV" 20_revertido.sql "$MIG" 10_corregido.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
