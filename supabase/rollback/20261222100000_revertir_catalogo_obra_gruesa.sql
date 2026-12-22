-- Revierte 20261222100000_catalogo_obra_gruesa: reactiva las tareas viejas y desactiva lo nuevo.
-- No borra: las copias que ya hicieron las empresas y sus presupuestos siguen igual.
BEGIN;
UPDATE public.master_tasks SET is_active = true, source_metadata = source_metadata - 'retirada', updated_at = now()
 WHERE organization_id IS NULL AND source_metadata->>'retirada' = '20261222100000';
UPDATE public.master_tasks SET is_active = false, updated_at = now()
 WHERE organization_id IS NULL AND source_metadata->>'version' = '2026-12-obra-gruesa';
UPDATE public.resources SET is_active = false
 WHERE organization_id IS NULL AND code LIKE 'OF-OG-%';
COMMIT;
