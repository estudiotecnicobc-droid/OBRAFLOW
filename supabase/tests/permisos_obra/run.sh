#!/usr/bin/env bash
# Permisos por obra (project_members, obras_con_permiso y control por obra en planificación), en una base descartable.
# Corre también las pruebas de planificación después de la migración, como control de regresión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/permisos_obra/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${PERMISOS_TEST_DB:-obraflow_permisos_obra_test}"
MIG=../../migrations
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
run ../rls/00_stubs.sql
run ../rls/01_schema_snapshot.sql
run ../admin/00_auth_users_stub.sql
run "$MIG"/20261214100000_planificacion_datos_historicos.sql
run "$MIG"/20261215100000_planificacion_capa_de_tareas.sql
run "$MIG"/20261217100000_plan_base_renombrar.sql
run "$MIG"/20261218100100_certificados_precio_de_venta.sql
run "$MIG"/20261218130000_permisos_por_obra.sql
# Regresión: owner, editor y viewer siguen igual en planificación.
for t in ../planificacion/[1-9]*.sql; do
  (cd ../planificacion && psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$(basename "$t")")
done
for t in [1-9]*.sql; do
  run "$t"
done
