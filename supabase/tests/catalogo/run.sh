#!/usr/bin/env bash
# APU de steel frame, obra gruesa, refacciones, instalaciones, locales y edificios y detalles constructivos del Catálogo ObraFlow: carga, repetición sin duplicados,
# costos coherentes y reversión.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres PGPASSWORD=... supabase/tests/catalogo/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB="${CATALOGO_TEST_DB:-obraflow_catalogo_test}"
MIG=../../migrations/20261221100000_apu_steel_frame.sql
OG=../../migrations/20261222100000_catalogo_obra_gruesa.sql
OG_REV=../../rollback/20261222100000_revertir_catalogo_obra_gruesa.sql
RT=../../migrations/20261222110000_catalogo_refacciones.sql
RT_REV=../../rollback/20261222110000_revertir_catalogo_refacciones.sql
IN=../../migrations/20261222120000_catalogo_instalaciones.sql
IN_REV=../../rollback/20261222120000_revertir_catalogo_instalaciones.sql
LE=../../migrations/20261222140000_catalogo_locales_edificios.sql
LE_REV=../../rollback/20261222140000_revertir_catalogo_locales_edificios.sql
DC=../../migrations/20261226120000_catalogo_detalles_constructivos.sql
DC_REV=../../rollback/20261226120000_revertir_catalogo_detalles_constructivos.sql
FD=../../migrations/20261226120100_fichas_detalles_constructivos.sql
FD_REV=../../rollback/20261226120100_revertir_fichas_detalles_constructivos.sql
WF=../../migrations/20261226140000_fichas_wood_frame.sql
WF_REV=../../rollback/20261226140000_revertir_fichas_wood_frame.sql
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in ../rls/00_stubs.sql ../rls/01_schema_snapshot.sql "$MIG" "$OG" "$RT" "$IN" "$LE" "$DC" "$FD" 00_catalogo_minimo.sql "$MIG" "$MIG" 10_steel_frame.sql \
  20_obra_gruesa_fixture.sql "$OG" "$OG" 30_obra_gruesa.sql "$OG_REV" 31_reversion_obra_gruesa.sql "$OG" 30_obra_gruesa.sql \
  40_refacciones_fixture.sql "$RT" "$RT" 50_refacciones.sql "$RT_REV" 51_reversion_refacciones.sql "$RT" 50_refacciones.sql \
  60_instalaciones_fixture.sql "$IN" "$IN" 70_instalaciones.sql "$IN_REV" 71_reversion_instalaciones.sql "$IN" 70_instalaciones.sql \
  80_locales_edificios_fixture.sql "$LE" "$LE" 90_locales_edificios.sql "$LE_REV" 91_reversion_locales_edificios.sql "$LE" 90_locales_edificios.sql \
  95_detalles_fixture.sql "$DC" "$FD" "$DC" "$FD" 96_detalles.sql "$FD_REV" "$DC_REV" 97_reversion_detalles.sql "$DC" "$FD" 96_detalles.sql \
  "$WF" "$WF" 98_fichas_wood_frame.sql "$WF_REV" 99_reversion_fichas_wood_frame.sql "$WF" 98_fichas_wood_frame.sql; do
  psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$f"
done
