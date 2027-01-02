#!/usr/bin/env bash
# C-002: funciones SECURITY DEFINER con parámetro de organización probadas contra otra empresa,
# con las definiciones de producción, en una base descartable.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/funciones/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${FUNCIONES_TEST_DB:-obraflow_funciones_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql 00_definiciones_produccion.sql ../../migrations/20270103110000_copia_apu_simultanea.sql 10_cruce_empresas.sql 20_oficios_por_defecto.sql 30_copia_simultanea_datos.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done

# 12 sesiones copian a la vez, como dueño de la empresa B. Ninguna puede fallar.
pids=()
for i in $(seq -w 1 12); do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -o /dev/null \
    -c "set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1'" -c "set role authenticated" \
    -c "select public.clone_master_task_to_org(id, '00000000-0000-0000-0000-00000000000b') from public.master_tasks where code = 'SIM-T$i' and organization_id is null" &
  pids+=($!)
done
fallas=0
for pid in "${pids[@]}"; do wait "$pid" || fallas=$((fallas + 1)); done
echo "Copias simultáneas con error: $fallas de 12"
[[ "$fallas" == 0 ]]
psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f 31_copia_simultanea_control.sql
