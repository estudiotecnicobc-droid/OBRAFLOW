#!/usr/bin/env bash
# Tests de línea base, registro de avance, certificados y capa de tareas, en una base descartable.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/planificacion/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${PLAN_TEST_DB:-obraflow_planificacion_test}"
MIG=../../migrations
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run ../rls/00_stubs.sql
run ../rls/01_schema_snapshot.sql
run "$MIG"/20261214100000_planificacion_datos_historicos.sql
run "$MIG"/20261215100000_planificacion_capa_de_tareas.sql
run "$MIG"/20261217100000_plan_base_renombrar.sql
run "$MIG"/20261218100100_certificados_precio_de_venta.sql
run "$MIG"/20261229120000_personal_por_obra_y_tarea.sql
for t in [1-9]*.sql; do
  run "$t"
done
