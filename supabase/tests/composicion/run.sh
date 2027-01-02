#!/usr/bin/env bash
# Composición de tareas del Catálogo ObraFlow: aplicación, repetición y reversión exacta.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/composicion/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${COMPOSICION_TEST_DB:-obraflow_composicion_test}"
DATOS="${COMPOSICION_DATOS:-00_datos.sql}"
MIG=../../migrations/20270104100000_composicion_tareas.sql
REV=../../rollback/20270104100000_revertir_composicion_tareas.sql
sql() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" "$@"; }
huella() { sql -At -c "select md5(string_agg(x, '|' order by x)) from (
  select m.code||r.code||y.quantity x from public.catalog_task_yields y join public.master_tasks m on m.id = y.master_task_id join public.resources r on r.id = y.resource_id
  union all select code||name||coalesce(description,'')||coalesce(specifications,'')||daily_yield from public.master_tasks
  union all select code||name||base_cost from public.resources) z"; }
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$DATOS"; do sql -f "$f"; done
sql -c "create schema if not exists supabase_migrations" -c "create table if not exists supabase_migrations.schema_migrations (version text primary key)"
antes=$(huella)
sql -f "$MIG"; sql -f 10_aplicado.sql; una=$(huella)
sql -f "$MIG"; [ "$(huella)" = "$una" ] || { echo "Repetirla cambia datos"; exit 1; }
sql -f "$REV"; [ "$(huella)" = "$antes" ] || { echo "La reversión no deja todo como estaba"; exit 1; }
sql -f "$MIG"; sql -f 10_aplicado.sql
echo "Composición de tareas: OK"
