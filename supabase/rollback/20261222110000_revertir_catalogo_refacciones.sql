-- Revierte 20261222110000_catalogo_refacciones: desactiva lo nuevo.
-- No borra: las copias que ya hicieron las empresas y sus presupuestos siguen igual.
BEGIN;
UPDATE public.master_tasks SET is_active = false, updated_at = now()
 WHERE organization_id IS NULL AND source_metadata->>'version' = '2026-12-refacciones';
UPDATE public.resources SET is_active = false
 WHERE organization_id IS NULL AND code LIKE 'OF-RT-%';
COMMIT;
