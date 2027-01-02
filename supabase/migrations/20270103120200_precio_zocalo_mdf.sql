-- Catálogo ObraFlow: precio general del zócalo, definido por Gonzalo como MDF (1-ene-2027).
-- Solo la fila general. Reversión: supabase/rollback/20270103120200_revertir_precio_zocalo_mdf.sql
BEGIN;

UPDATE public.resources
   SET base_cost = 3650,
       pricing_notes = 'Referencia web, enero 2027: zócalo de MDF blanco de 79 mm, tira de 2,44 m a $ 8.890 (Easy). Una sola fuente; IVA a confirmar, sin flete'
 WHERE organization_id IS NULL AND code = 'OF-M-ZOC' AND base_cost = 9939;

COMMIT;
