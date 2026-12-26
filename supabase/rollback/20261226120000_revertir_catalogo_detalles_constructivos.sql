-- Revierte 20261226120000_catalogo_detalles_constructivos: desactiva las tres tareas.
-- No borra: las copias que ya hicieron las empresas y sus presupuestos siguen igual.
BEGIN;
UPDATE public.master_tasks SET is_active = false, updated_at = now()
 WHERE organization_id IS NULL AND source_metadata->>'version' = '2026-12-detalles';
COMMIT;
