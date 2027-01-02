-- =============================================================================
-- Catálogo ObraFlow (organization_id IS NULL): tanda 1 de precios con fuente y mano de obra de enero.
-- Diez insumos con referencia web y las cuatro categorías UOCRA con la escala de enero de 2027
-- (CCT 76/75 Zona A, acta del 15/12/2026) y cargas de 116 %. Aprobado por Gonzalo el 2-ene-2027.
-- No pisa valores ya cambiados. No toca copias de empresas ni presupuestos.
-- Reversión: supabase/rollback/20270103120300_revertir_precios_tanda_1_y_uocra_enero.sql
-- =============================================================================

BEGIN;

UPDATE public.resources r
   SET base_cost = f.nuevo, pricing_notes = f.nota
  FROM (VALUES
    ('OF-M-LC', 235, 295, 'Referencia web, enero 2027: mediana de corralones, Red Materiales (redmateriales.com.ar/blog/precio-ladrillo-comun). Sin flete'),
    ('OF-M-YES', 880, 370, 'Referencia web, enero 2027: mediana de 3 tiendas, bolsa de 30 y 40 kg (Carlos Isla, Mukdise, Corralón del Sur). Sin flete'),
    ('OF-M-COR', 650, 450, 'Referencia web, enero 2027: mediana de 5 tiendas, rollo de 25 m (El Amigo, Paternal, La Casa de las Lámparas, Electro Morón, Electrivif). Sin flete'),
    ('OF-M-HID', 2200, 2900, 'Referencia web, enero 2027: mediana de 3 precios, balde de 10 y 20 kg (Menara Corralón, Grupo Alanis). Sin flete'),
    ('OF-M-SEL', 14000, 15100, 'Referencia web, enero 2027: mediana de 5 tiendas, cartucho de 280 a 300 ml, varias marcas (Ferretería Salguero, Pinturería Norte, Nimat, Rex, Doctor Glitter). Sin flete'),
    ('OF-M-C25', 900, 970, 'Referencia web, diciembre 2026: mediana de tiendas de electricidad. Sin flete'),
    ('OF-M-CHP', 22000, 23500, 'Referencia web, enero 2027: mediana de 3 tiendas, T101 calibre 25 (Curia, Serrano Aceros, Ferromundo). Sin flete'),
    ('OF-M-DIS', 65000, 67200, 'Referencia web, enero 2027: mediana de 5 precios, Schneider y Sica (Easy, Pelba, Casa Blanco). Sin flete'),
    ('OF-M-TER', 22000, 20700, 'Referencia web, enero 2027: mediana de 5 precios, 2x20 A, Schneider y Sica (Easy, Casa Blanco, Complementos Eléctricos). Sin flete'),
    ('OF-E-MAR', 55000, 40000, 'Referencia web, enero 2027: mediana de 3 comercios (Presto Tools, Arco Maquinarias, Ferretería Gay). IVA a confirmar, sin flete')
  ) AS f(code, viejo, nuevo, nota)
 WHERE r.organization_id IS NULL AND r.code = f.code AND r.base_cost = f.viejo;

UPDATE public.resources r
   SET base_cost = f.nuevo, social_charges_pct = 116,
       pricing_notes = 'UOCRA CCT 76/75 Zona A, valor hora básico de enero de 2027 (acta del 15/12/2026); cargas sociales 116 %'
  FROM (VALUES ('OF-MO-AY', 5601, 5914), ('OF-MO-MO', 6085, 6426), ('OF-MO-OF', 6585, 6954), ('OF-MO-OE', 7697, 8128)) AS f(code, viejo, nuevo)
 WHERE r.organization_id IS NULL AND r.code = f.code AND r.base_cost = f.viejo AND r.social_charges_pct = 95;

COMMIT;
