-- =============================================================================
-- Catálogo ObraFlow: cuatro precios generales corregidos (organization_id IS NULL)
--
-- Estaban entre 39 % y 66 % por encima de los precios publicados por tiendas: imprimación y látex
-- parecen cargados con el precio del envase chico. Referencia web de enero de 2027, IVA incluido,
-- sin flete, hasta tener listas de corralones. Aprobado por Gonzalo el 1-ene-2027.
--
-- Solo cambia la fila general. No toca copias de empresas, materiales de obras ni presupuestos.
-- Si alguien ya cambió uno de los valores, no lo pisa.
-- Reversión: supabase/rollback/20270103120000_revertir_precios_referencia_enero.sql
-- =============================================================================

BEGIN;

UPDATE public.resources r
   SET base_cost = f.nuevo, pricing_notes = f.nota
  FROM (VALUES
    ('OF-M-PY',  12844, 7800, 'Referencia web, enero 2027: mediana de 5 precios de la placa de 1,20 x 2,40 m (Red Materiales, Sanitarios José C. Paz, Imcofue). IVA incluido, sin flete'),
    ('OF-M-LXE', 18893, 9800, 'Referencia web, enero 2027: mediana de 5 precios en balde de 20 l, línea media (Rex, Prestigio), con descuento. IVA incluido, sin flete'),
    ('OF-M-IMP', 16047, 6100, 'Referencia web, enero 2027: mediana de 5 tiendas, base solvente en lata de 18 l (Rex, Imagen, Techotech, Aislacenter, Grupo Alar). IVA a confirmar, sin flete'),
    ('OF-M-PAS', 12800, 4300, 'Referencia web, enero 2027: mediana de 3 precios, pastina común en envase de 5 kg (Easy, Corralón Fernandes, Ferretería Lavalle). IVA a confirmar, sin flete')
  ) AS f(code, viejo, nuevo, nota)
 WHERE r.organization_id IS NULL AND r.code = f.code AND r.base_cost = f.viejo;

COMMIT;
