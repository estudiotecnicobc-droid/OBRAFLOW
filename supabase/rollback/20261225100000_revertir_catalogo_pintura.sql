-- Revierte 20261225100000_catalogo_pintura: desactiva lo nuevo.
-- No borra: las copias que ya hicieron las empresas y sus presupuestos siguen igual.
BEGIN;
UPDATE public.master_tasks SET is_active = false, updated_at = now()
 WHERE organization_id IS NULL AND source_metadata->>'version' = '2026-12-pintura';
UPDATE public.resources SET is_active = false
 WHERE organization_id IS NULL AND code IN ('OF-M-ACI', 'OF-M-FGA', 'OF-M-PHV', 'OF-M-TRP');
COMMIT;
