#!/usr/bin/env bash
# Tres APU del Catálogo ObraFlow con el insumo equivocado, y las copias de empresas: corrección, repetición y reversión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/catalogo_insumos/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${INSUMOS_TEST_DB:-obraflow_insumos_test}"
MIG=../../migrations/20261222130000_corregir_insumos_apu.sql
REV=../../rollback/20261222130000_revertir_insumos_apu.sql
ORG=../../migrations/20261222130100_corregir_insumos_apu_empresas.sql
ORG_REV=../../rollback/20261222130100_revertir_insumos_apu_empresas.sql
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$MIG" 00_datos.sql "$MIG" "$MIG" 10_corregido.sql "$REV" 20_revertido.sql "$MIG" 10_corregido.sql \
  "$REV" 30_empresas.sql "$MIG" "$ORG" "$ORG" 40_empresas_corregidas.sql "$ORG_REV" 50_empresas_revertidas.sql "$ORG" 40_empresas_corregidas.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
