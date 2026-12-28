#!/usr/bin/env bash
# APU de instalaciones corregidos (general y copias de empresas): corrección, repetición y reversión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/catalogo_apu_instalaciones/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${APU_INST_TEST_DB:-obraflow_apu_instalaciones_test}"
MIG=../../migrations/20261228100000_corregir_apu_instalaciones.sql
REV=../../rollback/20261228100000_revertir_apu_instalaciones.sql
ORG=../../migrations/20261228100100_corregir_apu_instalaciones_empresas.sql
ORG_REV=../../rollback/20261228100100_revertir_apu_instalaciones_empresas.sql
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$MIG" "$ORG" 00_datos.sql "$MIG" "$MIG" 10_general.sql 20_empresas_sin_tocar.sql \
  "$ORG" "$ORG" 10_general.sql 30_empresas.sql "$ORG_REV" "$REV" 40_revertido.sql "$MIG" "$ORG" 10_general.sql 30_empresas.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
