#!/usr/bin/env bash
# APU de steel frame del Catálogo ObraFlow: carga, repetición sin duplicados y costos coherentes.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/catalogo/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${CATALOGO_TEST_DB:-obraflow_catalogo_test}"
MIG=../../migrations/20261221100000_apu_steel_frame.sql
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$MIG" 00_catalogo_minimo.sql "$MIG" "$MIG" 10_steel_frame.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
