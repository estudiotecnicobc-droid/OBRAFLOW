-- Vuelve a los valores anteriores a 20270103120300_precios_tanda_1_y_uocra_enero.sql.
BEGIN;

UPDATE public.resources r
   SET base_cost = f.viejo, pricing_notes = f.nota
  FROM (VALUES
    ('OF-M-LC', 235, 295, 'appmaestro.com.ar, mediana minorista con IVA, octubre 2026'),
    ('OF-M-YES', 880, 370, 'appmaestro.com.ar, mediana minorista con IVA, octubre 2026'),
    ('OF-M-COR', 650, 450, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-M-HID', 2200, 2900, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-M-SEL', 14000, 15100, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-M-C25', 900, 970, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-M-CHP', 22000, 23500, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-M-DIS', 65000, 67200, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-M-TER', 22000, 20700, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
    ('OF-E-MAR', 55000, 40000, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor')
  ) AS f(code, viejo, nuevo, nota)
 WHERE r.organization_id IS NULL AND r.code = f.code AND r.base_cost = f.nuevo;

UPDATE public.resources r
   SET base_cost = f.viejo, social_charges_pct = 95,
       pricing_notes = 'UOCRA CCT 76/75 Zona A, valor hora básico desde 01/10/2026; cargas sociales 95 %'
  FROM (VALUES ('OF-MO-AY', 5601, 5914), ('OF-MO-MO', 6085, 6426), ('OF-MO-OF', 6585, 6954), ('OF-MO-OE', 7697, 8128)) AS f(code, viejo, nuevo)
 WHERE r.organization_id IS NULL AND r.code = f.code AND r.base_cost = f.nuevo AND r.social_charges_pct = 116;

DELETE FROM supabase_migrations.schema_migrations WHERE version = '20270103120300';

COMMIT;
