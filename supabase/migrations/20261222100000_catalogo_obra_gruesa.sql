-- =============================================================================
-- Catálogo ObraFlow, tanda 1: obra gruesa (organization_id IS NULL)
--
--   · 23 insumos OF-OG-... La fuente de cada precio queda en resources.pricing_notes; los que
--     dicen «Estimado» no tienen fuente comercial y hay que verificarlos.
--   · 70 APU: movimiento de suelos (8), fundaciones (12), estructura (28), mampostería (15) y
--     aislaciones en muros (7).
--   · Retira del catálogo general las 9 tareas viejas con costos incorrectos (acero en $ 0, sin
--     encofrado, sin mano de obra). Solo is_active = false: no se borran.
--
-- Hormigón armado: mismo criterio que los APU OF-EST-001/101 y OF-CUB-019, despejado de sus
-- rendimientos. Horas de oficial = a × m² de encofrado + 0,04 × kg de acero + 2,5 por m³; el
-- ayudante, 2 h más por m³. Encofrado: fenólico en 3 usos (2 en hormigón visto, 4 en tabiques).
-- source_metadata.rendimiento: «derivado» = sale de APU que ya estaban en el catálogo;
-- «estimado» = criterio de ObraFlow, a validar en obra.
--
-- Requiere 20261221100000_apu_steel_frame. Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261222100000_revertir_catalogo_obra_gruesa.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_res (code text, name text, unit text, type text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_res VALUES
  ('OF-OG-M01', 'Ladrillo cerámico portante 12x19x33', 'u', 'MATERIAL', 1291, 'Diciembre 2026: mediana de Red Materiales (Easy $ 1.149, CAS $ 1.278, Casa Ercole $ 1.461)'),
  ('OF-OG-M02', 'Bloque de hormigón liso 9x19x39', 'u', 'MATERIAL', 1210, 'Diciembre 2026: Corralón El Porvenir, precio web sin fecha (Mercado Libre $ 1.039 a $ 1.327)'),
  ('OF-OG-M03', 'Bloque de hormigón liso 14x19x39', 'u', 'MATERIAL', 1510, 'Diciembre 2026: promedio de publicaciones de Mercado Libre de 13 y 14 cm ($ 1.328 y $ 1.690), sin fecha; verificar'),
  ('OF-OG-M04', 'Ladrillo de HCCA 15x25x50', 'u', 'MATERIAL', 6438, 'Diciembre 2026: mediana de publicaciones de Mercado Libre ($ 5.250 a $ 7.345), sin fecha'),
  ('OF-OG-M05', 'Ladrillo de HCCA 20x25x50', 'u', 'MATERIAL', 9025, 'Diciembre 2026: mediana de publicaciones de Mercado Libre ($ 6.844 a $ 10.498), sin fecha'),
  ('OF-OG-M06', 'Mortero adhesivo para HCCA', 'kg', 'MATERIAL', 902, 'Diciembre 2026: Mercado Libre, $ 27.061 la bolsa de 30 kg (Hiza $ 23.547, Pinturería España $ 31.438)'),
  ('OF-OG-M07', 'Ladrillo de vidrio 19x19x8', 'u', 'MATERIAL', 6944, 'Diciembre 2026: Nimat (La Clarita $ 6.849, Ropelato $ 7.010, Sodimac $ 7.699)'),
  ('OF-OG-M08', 'Bloque de EPS para losa de viguetas 12x42x100', 'u', 'MATERIAL', 5423, 'Diciembre 2026: La Económica (Mercado Libre $ 5.137 a $ 5.531)'),
  ('OF-OG-M09', 'Chapa colaborante galvanizada para steel deck', 'm²', 'MATERIAL', 30000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-M10', 'Losa alveolar pretensada de 12 a 16 cm con flete', 'm²', 'MATERIAL', 75000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-M11', 'Esferas o discos aligerantes con separadores para losa sin vigas', 'm²', 'MATERIAL', 22000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-M12', 'Tirante de pino cepillado 2x4 para estructura', 'ml', 'MATERIAL', 3413, 'Diciembre 2026: Easy, $ 12.490 el tirante de 3,66 m'),
  ('OF-OG-M13', 'Puente de adherencia epoxi', 'kg', 'MATERIAL', 66800, 'Diciembre 2026: Mercado Libre, Sikadur 32 Gel de 1 kg ($ 62.940 a $ 79.820)'),
  ('OF-OG-M14', 'Cinta waterstop de PVC de 20 cm', 'ml', 'MATERIAL', 46587, 'Diciembre 2026: Construobra, $ 698.798 el rollo de 15 m'),
  ('OF-OG-M15', 'Tejido de fibra de carbono con resina de impregnación', 'm²', 'MATERIAL', 150000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-M16', 'Mortero cementicio impermeable monocomponente', 'kg', 'MATERIAL', 2196, 'Diciembre 2026: Easy, $ 54.900 la bolsa de 25 kg'),
  ('OF-OG-M17', 'Membrana drenante nodular de polietileno', 'm²', 'MATERIAL', 8764, 'Generador de precios CYPE Argentina, sin fecha; verificar con tu proveedor'),
  ('OF-OG-M18', 'Caño de drenaje ranurado Ø 110', 'ml', 'MATERIAL', 6148, 'Diciembre 2026: Sanitarios Belgrano, $ 122.964 el rollo de 20 m'),
  ('OF-OG-S01', 'Perforación de pilote Ø 40 cm (equipo con operador)', 'ml', 'SUBCONTRACT', 15000, 'Referencia CAEDE 2026: $ 8.000 a $ 15.000 por metro perforado; depende del suelo, pedí cotización'),
  ('OF-OG-S02', 'Micropilote inyectado con armadura (empresa especializada)', 'ml', 'SUBCONTRACT', 130000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-S03', 'Camión con hidrogrúa y operador (por hora)', 'h', 'SUBCONTRACT', 120000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-S04', 'Alquiler de casetón recuperable (por uso)', 'm²', 'SUBCONTRACT', 9000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-OG-S05', 'Poliuretano proyectado de 25 mm (aplicado)', 'm²', 'SUBCONTRACT', 27000, 'Diciembre 2026: impermeabilizacionesdetechos.com, desde $ 27.000/m² en 25 mm');

CREATE TEMP TABLE _of_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric, basis text) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-EXC-201', 'Excavación manual por tramos para submuración', 'm³', '03 MOVIMIENTO DE SUELOS', 'Pozos a mano por tramos alternados junto a la medianera, con la tierra acopiada al pie. No incluye apuntalamiento, retiro de tierra ni hormigón.',
   'Se mide el volumen en el terreno, sin esponjar. El orden y el ancho de los tramos los fija el calculista.', 1.5, 'estimado'),
  ('OF-EXC-202', 'Excavación manual de pozos profundos (más de 1,50 m)', 'm³', '03 MOVIMIENTO DE SUELOS', 'Pozos para bases a más de 1,50 m, con extracción de la tierra por balde o plataforma. No incluye entibado ni retiro.',
   'Se mide el volumen en el terreno, sin esponjar. A esa profundidad hay que entibar o dar talud.', 2, 'estimado'),
  ('OF-EXC-203', 'Excavación mecánica de subsuelo con retiro en camión', 'm³', '03 MOVIMIENTO DE SUELOS', 'Excavación con retroexcavadora y carga directa a camión, con disposición final. No incluye submuración, perfilado ni bombeo de napa.',
   'Se mide el volumen en el terreno; el camión ya considera 30 % de esponjamiento.', 150, 'estimado'),
  ('OF-EXC-204', 'Entibado y apuntalamiento de excavación', 'm²', '03 MOVIMIENTO DE SUELOS', 'Tablero de fenólico con tirantes y puntales contra las paredes de la excavación, con su retiro.',
   'Se mide la superficie de pared entibada. Considera cinco usos del tablero.', 12, 'estimado'),
  ('OF-EXC-205', 'Perfilado manual de taludes y fondo', 'm²', '03 MOVIMIENTO DE SUELOS', 'Emparejar a pala las paredes y el fondo después de la excavación con máquina.',
   'Se mide la superficie perfilada.', 25, 'estimado'),
  ('OF-EXC-206', 'Retiro de tierra en camión con disposición', 'm³', '03 MOVIMIENTO DE SUELOS', 'Carga con minicargadora y viaje en camión volcador hasta el lugar de disposición.',
   'Se mide el volumen en el terreno; ya considera 30 % de esponjamiento. Para poco volumen conviene «Retiro de tierra sobrante», en volquete.', 120, 'estimado'),
  ('OF-EXC-207', 'Relleno con suelo cemento compactado', 'm³', '03 MOVIMIENTO DE SUELOS', 'Tosca mezclada con cemento, extendida en capas de 20 cm y compactada con placa vibrante.',
   'Dosificación considerada: 100 kg de cemento por m³ compactado. Se mide el volumen ya compactado.', 6, 'estimado'),
  ('OF-EXC-208', 'Zanjeo para instalaciones con tapado', 'ml', '03 MOVIMIENTO DE SUELOS', 'Zanja a mano de 40 cm de ancho y 60 cm de profundidad, cama de arena y tapado apisonado. La cañería va aparte.',
   'Se mide el largo de la zanja.', 7, 'estimado'),
  ('OF-FUN-201', 'Submuración de muro medianero en hormigón armado', 'm³', '04 FUNDACIONES', 'Tabique de hormigón armado bajo el cimiento vecino, hecho por tramos, con retacado de mortero sin contracción. No incluye excavación ni apuntalamiento.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 60 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Encofrado a una cara.', 0.5128, 'estimado'),
  ('OF-FUN-202', 'Submuración de mampostería por tramos', 'm³', '04 FUNDACIONES', 'Recalce del cimiento vecino con ladrillo común y mortero de cemento 1:3, por tramos alternados y con retacado contra el cimiento. No incluye excavación ni apuntalamiento.',
   'Procedimiento y ancho de tramos según el calculista.', 0.8654, 'estimado'),
  ('OF-FUN-203', 'Pozo romano excavado a mano y relleno de hormigón', 'm³', '04 FUNDACIONES', 'Pozo circular excavado a mano hasta suelo firme y relleno de hormigón H-21, con armadura mínima en la cabeza. No incluye retiro de tierra.',
   'Se mide el volumen teórico del pozo. El hormigón considera 10 % de sobreconsumo. Dimensiones y armadura según cálculo estructural.', 0.8182, 'estimado'),
  ('OF-FUN-204', 'Pilotes perforados de H°A° de 40 cm', 'ml', '04 FUNDACIONES', 'Perforación con equipo, armadura y hormigón H-21 en pilote de 40 cm de diámetro. No incluye traslado del equipo, descabezado ni ensayos.',
   'Armadura considerada: 7,5 kg/ml. Hormigón con 15 % de sobreconsumo. Pedí cotización de la perforación según el estudio de suelos.', 25, 'estimado'),
  ('OF-FUN-205', 'Micropilotes inyectados', 'ml', '04 FUNDACIONES', 'Micropilote de 15 a 20 cm perforado, armado e inyectado por empresa especializada, con ayuda de gremio.',
   'Precio muy dependiente del suelo y del acceso: usalo solo como previsión hasta tener cotización.', 30, 'estimado'),
  ('OF-FUN-206', 'Descabezado de pilotes', 'u', '04 FUNDACIONES', 'Demoler la cabeza contaminada del pilote y dejar los hierros a la vista para el cabezal. No incluye retiro de escombros.',
   'Pilotes de hasta 40 cm de diámetro.', 4, 'estimado'),
  ('OF-FUN-207', 'Viga cantilever de fundación', 'm³', '04 FUNDACIONES', 'Viga de hormigón armado que equilibra la base excéntrica de medianera con la columna interior. No incluye excavación.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 130 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.5722, 'estimado'),
  ('OF-FUN-208', 'Tensores de H°A°', 'm³', '04 FUNDACIONES', 'Tensores de hormigón armado que vinculan bases entre sí. No incluye excavación.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 115 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.559, 'estimado'),
  ('OF-FUN-209', 'Tabique de contención contra el terreno', 'm³', '04 FUNDACIONES', 'Tabique de hormigón armado de subsuelo, encofrado a una cara y colado contra el terreno. No incluye excavación ni impermeabilización.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 90 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Espesor de referencia: 20 cm.', 0.6618, 'estimado'),
  ('OF-FUN-210', 'Cimiento de hormigón ciclópeo con encadenado', 'ml', '04 FUNDACIONES', 'Cimiento corrido de 50 x 70 cm de hormigón ciclópeo con encadenado de 20 x 20 encima. No incluye excavación.',
   'Por metro de cimiento: 0,35 m³ de ciclópeo y 1 ml de encadenado.', 2.4658, 'derivado'),
  ('OF-FUN-211', 'Losa de subpresión', 'm³', '04 FUNDACIONES', 'Platea de hormigón armado preparada para resistir el empuje de la napa. No incluye depresión de napa, impermeabilización ni bombeo del hormigón.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 110 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.9434, 'estimado'),
  ('OF-FUN-212', 'Fosa de ascensor', 'u', '04 FUNDACIONES', 'Fosa de 2,00 x 2,00 m interiores y 1,40 m de profundidad, en hormigón armado, con impermeabilización cementicia interior. No incluye excavación.',
   'Dimensiones y armadura según cálculo estructural. Considera 3,9 m³ de hormigón y 100 kg de acero por m³. Verificá medidas con la empresa del ascensor.', 0.1665, 'estimado'),
  ('OF-EST-201', 'Tabique de H°A° de 15 cm', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Tabique de hormigón armado encofrado a dos caras, con hormigón elaborado H-21.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 80 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Encofrado: 13,3 m² por m³.', 0.5085, 'derivado'),
  ('OF-EST-202', 'Tabique de H°A° de 20 cm', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Tabique de hormigón armado encofrado a dos caras, con hormigón elaborado H-21.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 80 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Encofrado: 10 m² por m³.', 0.5921, 'derivado'),
  ('OF-EST-203', 'Tabiques de caja de ascensor', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Tabiques de hormigón armado del hueco del ascensor, a plomo y con encofrado interior.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 90 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Espesor de referencia: 15 cm.', 0.4335, 'estimado'),
  ('OF-EST-204', 'Tabique de hormigón visto', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Tabique con terminación vista: fenólico nuevo o de dos usos, juntas selladas y separadores a la vista. No incluye protección hidrorrepelente.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 80 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Espesor de referencia: 20 cm.', 0.4348, 'estimado'),
  ('OF-EST-205', 'Muro de contención de H°A°', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Muro en voladizo con su zapata, en hormigón armado. No incluye excavación, drenes ni relleno.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 85 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.6767, 'estimado'),
  ('OF-EST-206', 'Losa nervurada o casetonada', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Losa con nervios y casetón recuperable alquilado, en hormigón H-21. No incluye bombeo.',
   'Referencia: altura 30 cm, 0,16 m³ de hormigón y 14 kg de acero por m². Dimensiones y armadura según cálculo estructural.', 3.7815, 'estimado'),
  ('OF-EST-207', 'Losa sin vigas con aligerantes', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Losa sin vigas con esferas o discos plásticos aligerantes, en hormigón H-21. No incluye bombeo.',
   'Referencia: altura 20 cm, 0,15 m³ de hormigón y 14 kg de acero por m². Dimensiones y armadura según cálculo estructural.', 4.2056, 'estimado'),
  ('OF-EST-208', 'Losa de viguetas y bloques de poliestireno', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Viguetas pretensadas con bloques de EPS y apuntalamiento. La capa de compresión y la malla van aparte.',
   'Largo y serie de vigueta según tabla del fabricante.', 13, 'derivado'),
  ('OF-EST-209', 'Losa alveolar pretensada', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Placas alveolares montadas con hidrogrúa y relleno de juntas. La capa de compresión va aparte.',
   'Altura y armadura según tabla del fabricante. Pedí cotización con flete y montaje.', 80, 'estimado'),
  ('OF-EST-210', 'Entrepiso de steel deck con hormigón', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Chapa colaborante, malla y hormigón H-21 de 10 cm de altura total sobre vigas metálicas. No incluye vigas ni conectores de corte.',
   'Calibre y altura según tabla del fabricante. Dimensiones y armadura según cálculo estructural.', 15, 'estimado'),
  ('OF-EST-211', 'Entrepiso de madera', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Tirantes de pino de 2x6 cada 40 cm con placa OSB o fenólica clavada. No incluye piso ni cielorraso.',
   'Para luces de hasta unos 3 m, según cálculo estructural. Para tránsito la placa suele ser de 18 mm: revisá su precio.', 10, 'estimado'),
  ('OF-EST-212', 'Vigas invertidas de H°A°', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Vigas de hormigón armado por encima de la losa, encofradas en los costados.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 120 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.4918, 'derivado'),
  ('OF-EST-213', 'Encadenado inferior de H°A°', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Encadenado de hormigón armado sobre el cimiento, en la base de los muros.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 90 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.6164, 'derivado'),
  ('OF-EST-214', 'Ménsulas y voladizos de H°A°', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Balcones, aleros y ménsulas de hormigón armado, con apuntalamiento hasta el fraguado completo.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 130 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado».', 0.4147, 'estimado'),
  ('OF-EST-215', 'Acero ADN 420 cortado, doblado y colocado', 'kg', '05 ESTRUCTURAS RESISTENTES', 'Armadura de barras cortada, doblada y atada en su lugar. Sirve para ajustar la cuantía de los demás APU o para presupuestar la armadura aparte.',
   'Considera 5 % de desperdicio. No lo sumes a un APU de hormigón armado que ya trae su cuantía, salvo por la diferencia.', 225, 'derivado'),
  ('OF-EST-216', 'Malla electrosoldada colocada', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Malla de 15 x 15 con hierro de 4,2 mm, con solapes, separadores y ataduras.',
   'Considera 15 % entre solapes y recortes.', 100, 'estimado'),
  ('OF-EST-217', 'Encofrado de madera por superficie de contacto', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Encofrado de fenólico y tirantes, armado y desarmado, medido por la cara en contacto con el hormigón.',
   'Considera tres usos del fenólico. Los puntales de losa van aparte.', 11.25, 'derivado'),
  ('OF-EST-218', 'Encofrado para hormigón visto', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Encofrado cuidado de fenólico, con juntas selladas y modulación a la vista, medido por la cara en contacto.',
   'Considera dos usos del fenólico.', 6.9, 'estimado'),
  ('OF-EST-219', 'Colado y vibrado de hormigón elaborado', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Hormigón elaborado H-21 volcado, vibrado y nivelado. No incluye encofrado, armadura ni bombeo.',
   'Considera 5 % de desperdicio.', 8, 'derivado'),
  ('OF-EST-220', 'Curado de hormigón', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Riego y cobertura con film de polietileno durante los primeros siete días.',
   'Se mide la superficie expuesta.', 75, 'estimado'),
  ('OF-EST-221', 'Juntas de trabajo con puente de adherencia', 'ml', '05 ESTRUCTURAS RESISTENTES', 'Picado y limpieza del hormigón viejo y aplicación de puente epoxi antes de colar el nuevo.',
   'Junta de hasta 20 cm de ancho, 0,12 kg de epoxi por metro.', 35, 'estimado'),
  ('OF-EST-222', 'Banda de estanqueidad waterstop', 'ml', '05 ESTRUCTURAS RESISTENTES', 'Cinta de PVC de 20 cm embutida en la junta de hormigonado de subsuelos, tanques o piletas.',
   'Considera 5 % entre uniones y recortes.', 40, 'estimado'),
  ('OF-EST-223', 'Refuerzo estructural con perfiles metálicos', 'kg', '05 ESTRUCTURAS RESISTENTES', 'Perfiles laminados cortados, soldados y anclados a la estructura existente, con antióxido. No incluye apuntalamiento.',
   'Se mide el peso de los perfiles. Secciones y uniones según cálculo estructural.', 90, 'estimado'),
  ('OF-EST-224', 'Refuerzo con fibra de carbono', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Preparación de la superficie y pegado de una capa de tejido de fibra de carbono con resina.',
   'Cantidad de capas según cálculo estructural. Lo aplica personal capacitado: pedí cotización.', 8, 'estimado'),
  ('OF-EST-225', 'Encamisado de columnas', 'm³', '05 ESTRUCTURAS RESISTENTES', 'Hormigón armado de 10 cm alrededor de la columna existente, con picado previo y puente de adherencia. No incluye apuntalamiento ni conectores anclados a la columna.',
   'Dimensiones y armadura según cálculo estructural. Cuantía considerada: 150 kg de acero por m³. Si el cálculo pide más, sumá la diferencia con «Acero ADN 420 cortado, doblado y colocado». Pedí hormigón con piedra 6/12: el espesor es chico.', 0.2981, 'estimado'),
  ('OF-EST-226', 'Apertura de vano en muro portante con dintel metálico', 'u', '05 ESTRUCTURAS RESISTENTES', 'Apuntalar, colocar dos perfiles, demoler el vano de hasta 1,50 m y terminar las mochetas. No incluye retiro de escombros.',
   'Considera 54 kg de perfiles. El dintel lo dimensiona el calculista.', 0.5, 'estimado'),
  ('OF-EST-227', 'Cabriadas de acero galvanizado', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Cabriadas de perfiles PGC y PGU cada 60 cm para techo a dos aguas, con arriostramiento y anclajes. No incluye cubierta.',
   'Se mide la proyección horizontal del techo. Perfiles y arriostres según cálculo estructural.', 10, 'estimado'),
  ('OF-EST-228', 'Estructura de wood frame para muros', 'm²', '05 ESTRUCTURAS RESISTENTES', 'Bastidores de pino de 2x4 con montantes cada 40 cm, soleras y anclajes. La placa OSB, la aislación y el emplacado van aparte.',
   'Superficie de muro descontando aberturas. Madera y anclajes según cálculo estructural.', 14, 'estimado'),
  ('OF-MAM-201', 'Muro doble con cámara de aire', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Ladrillo de vista de 15 cm al exterior y ladrillo hueco de 8 al interior, trabados con hierros. La aislación de la cámara y los revoques van aparte.',
   'Cámara de 5 cm.', 3.75, 'derivado'),
  ('OF-MAM-202', 'Muro de ladrillo cerámico portante 12', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pared portante de ladrillo cerámico de 12 cm. No incluye encadenados ni revoques.',
   'Hasta la altura y las cargas que admita el cálculo.', 9.6, 'derivado'),
  ('OF-MAM-203', 'Muro de bloque de hormigón de 10', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Tabique de bloque de hormigón liso de 10 cm. No incluye revoques.',
   'Considera 5 % de roturas.', 11, 'derivado'),
  ('OF-MAM-204', 'Muro de bloque de hormigón de 15', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pared de bloque de hormigón liso de 15 cm. No incluye encadenados ni revoques.',
   'Considera 5 % de roturas.', 10, 'derivado'),
  ('OF-MAM-205', 'Muro de bloque de hormigón de 20 armado', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Bloque de 20 cm con hierros verticales cada 80 cm y huecos rellenos de hormigón. No incluye revoques.',
   'Considera 3,5 kg de acero y 0,03 m³ de hormigón por m². Dimensiones y armadura según cálculo estructural.', 6.5, 'estimado'),
  ('OF-MAM-206', 'Muro de ladrillo HCCA de 15', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pared de hormigón celular de 15 cm con adhesivo cementicio en junta delgada y hierros en las hiladas de refuerzo. No incluye encadenados ni terminación.',
   'Consumo de adhesivo según el fabricante: 4,7 kg/m².', 16, 'estimado'),
  ('OF-MAM-207', 'Muro de ladrillo HCCA de 20', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pared de hormigón celular de 20 cm con adhesivo cementicio en junta delgada y hierros en las hiladas de refuerzo. No incluye encadenados ni terminación.',
   'Consumo de adhesivo según el fabricante: 6,25 kg/m².', 14, 'estimado'),
  ('OF-MAM-208', 'Muro de ladrillo de vidrio', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Paño de ladrillos de vidrio con mortero de cemento y hierros en las juntas.',
   'Paños de hasta unos 6 m²; más grandes, con junta de dilatación. Las crucetas separadoras van aparte.', 3.6, 'estimado'),
  ('OF-MAM-209', 'Tabique de ladrillo común de canto (panderete)', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Tabique de ladrillo común de unos 6 cm, para cerrar bañeras, plenos o pases. No incluye revoques.',
   'No portante.', 11.25, 'estimado'),
  ('OF-MAM-210', 'Parapeto de azotea de 1,00 m', 'ml', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Carga perimetral de ladrillo hueco de 18 y 1,00 m de altura, con encadenado superior. No incluye pilares, anclaje a la losa, revoques ni babeta.',
   'Por metro lineal de parapeto.', 7.2, 'derivado'),
  ('OF-MAM-211', 'Pilar de mampostería armada de 38 x 38', 'ml', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pilar de ladrillo común trabado en molinete, con núcleo de 15 x 15 relleno de hormigón y cuatro hierros. No incluye revoque.',
   'Se mide la altura del pilar. Dimensiones y armadura según cálculo estructural.', 3.5, 'estimado'),
  ('OF-MAM-212', 'Cierre de vano con mampostería', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Tapiar puertas o ventanas con ladrillo hueco de 12, trabado al muro existente. No incluye revoques.',
   'Superficies chicas: el rendimiento es menor que en un muro nuevo.', 6.5, 'estimado'),
  ('OF-MAM-213', 'Mocheta y ajuste de vano', 'ml', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Rehacer el canto del muro para ajustar el ancho del vano a la abertura nueva.',
   'Se mide el largo del canto. El revoque va aparte.', 12, 'estimado'),
  ('OF-MAM-214', 'Conducto o pleno de mampostería', 'ml', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pleno de tres caras de ladrillo hueco de 8 para esconder cañerías. No incluye revoques.',
   'Por metro de altura, con 1,40 m de desarrollo.', 6.4286, 'derivado'),
  ('OF-MAM-215', 'Cerramiento exterior completo en steel frame', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Estructura galvanizada, OSB, barrera de agua y viento, EIFS, lana de vidrio y placa interior en una sola tarea. No incluye masillado, textura exterior ni pintura.',
   'Reúne las tareas de steel frame por separado: no las sumes además de esta. Espesor de perfiles según cálculo estructural.', 5.9155, 'derivado'),
  ('OF-AIS-201', 'Cajón hidrófugo completo', 'ml', '07 AISLACIONES EN MUROS', 'Dos capas horizontales unidas por las dos caras del muro, con mortero hidrófugo e imprimación asfáltica.',
   'Para muros de hasta 20 cm de espesor.', 18, 'derivado'),
  ('OF-AIS-202', 'Impermeabilización cementicia de subsuelo', 'm²', '07 AISLACIONES EN MUROS', 'Dos manos de mortero cementicio impermeable en muros o piso enterrados, con sellado previo de fisuras y pases.',
   'Consumo de referencia: 3,1 kg/m². Con filtraciones activas hay que cortarlas antes.', 35, 'estimado'),
  ('OF-AIS-203', 'Membrana drenante con geotextil', 'm²', '07 AISLACIONES EN MUROS', 'Lámina nodular y geotextil sobre el muro enterrado ya impermeabilizado, antes del relleno.',
   'Considera 10 % de solapes.', 45, 'estimado'),
  ('OF-AIS-204', 'Dren perimetral con caño ranurado', 'ml', '07 AISLACIONES EN MUROS', 'Caño ranurado envuelto en piedra y geotextil al pie del muro, con pendiente a cámara o bombeo. No incluye excavación.',
   'Considera 0,12 m³ de piedra por metro.', 18, 'estimado'),
  ('OF-AIS-205', 'Aislación de lana de vidrio en cámara de aire', 'm²', '07 AISLACIONES EN MUROS', 'Lana de vidrio de 50 mm entre las dos hojas de un muro doble.',
   'La barrera de vapor va del lado interior.', 60, 'estimado'),
  ('OF-AIS-206', 'Poliuretano proyectado de 25 mm', 'm²', '07 AISLACIONES EN MUROS', 'Espuma de poliuretano aplicada por empresa sobre muro o losa, con ayuda de gremio.',
   'Al exterior necesita protección contra el sol, que va aparte.', 100, 'estimado'),
  ('OF-AIS-207', 'Barrera de vapor en muros', 'm²', '07 AISLACIONES EN MUROS', 'Film de polietileno de 200 micrones con juntas encintadas, del lado interior de la aislación.',
   'Considera 10 % de solapes.', 90, 'derivado');

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-EXC-201', 'OF-MO-AY', 1), ('OF-EXC-201', 'OF-MO-OF', 0.25),
  ('OF-EXC-202', 'OF-MO-AY', 2),
  ('OF-EXC-203', 'OF-MO-AY', 1), ('OF-EXC-203', 'OF-E-RET', 0.06), ('OF-EXC-203', 'OF-S-CAM', 0.1083),
  ('OF-EXC-204', 'OF-MO-OF', 1), ('OF-EXC-204', 'OF-MO-AY', 1), ('OF-EXC-204', 'OF-M-FEN', 0.22), ('OF-EXC-204', 'OF-M-TIR', 1), ('OF-EXC-204', 'OF-M-T26', 0.5), ('OF-EXC-204', 'OF-M-CLA', 0.1), ('OF-EXC-204', 'OF-M-PUN', 0.4),
  ('OF-EXC-205', 'OF-MO-AY', 1),
  ('OF-EXC-206', 'OF-MO-AY', 1), ('OF-EXC-206', 'OF-E-MIN', 0.075), ('OF-EXC-206', 'OF-S-CAM', 0.1083),
  ('OF-EXC-207', 'OF-MO-OF', 0.5), ('OF-EXC-207', 'OF-MO-AY', 2), ('OF-EXC-207', 'OF-M-TOS', 1.3), ('OF-EXC-207', 'OF-M-CEM', 100), ('OF-EXC-207', 'OF-S-PLV', 0.167),
  ('OF-EXC-208', 'OF-MO-AY', 1), ('OF-EXC-208', 'OF-M-ARG', 0.04),
  ('OF-FUN-201', 'OF-MO-OF', 0.5803), ('OF-FUN-201', 'OF-MO-OE', 0.2487), ('OF-FUN-201', 'OF-MO-AY', 1), ('OF-FUN-201', 'OF-M-H21', 1.1), ('OF-FUN-201', 'OF-E-VIB', 0.15), ('OF-FUN-201', 'OF-M-ACE', 63), ('OF-FUN-201', 'OF-M-ALA', 0.9), ('OF-FUN-201', 'OF-M-SEP', 16), ('OF-FUN-201', 'OF-M-FEN', 1.3333), ('OF-FUN-201', 'OF-M-TIR', 1.0667), ('OF-FUN-201', 'OF-M-CLA', 0.24), ('OF-FUN-201', 'OF-M-DES', 0.4), ('OF-FUN-201', 'OF-M-PUN', 2), ('OF-FUN-201', 'OF-M-MRE', 40),
  ('OF-FUN-202', 'OF-MO-OF', 0.9231), ('OF-FUN-202', 'OF-MO-AY', 1), ('OF-FUN-202', 'OF-M-LC', 420), ('OF-FUN-202', 'OF-M-CEM', 145), ('OF-FUN-202', 'OF-M-ARG', 0.34),
  ('OF-FUN-203', 'OF-MO-AY', 1), ('OF-FUN-203', 'OF-MO-OF', 0.2727), ('OF-FUN-203', 'OF-M-H21', 1.1), ('OF-FUN-203', 'OF-M-ACE', 21), ('OF-FUN-203', 'OF-M-ALA', 0.3),
  ('OF-FUN-204', 'OF-MO-OE', 1), ('OF-FUN-204', 'OF-MO-OF', 1), ('OF-FUN-204', 'OF-MO-AY', 2), ('OF-FUN-204', 'OF-OG-S01', 1), ('OF-FUN-204', 'OF-M-H21', 0.145), ('OF-FUN-204', 'OF-M-ACE', 7.9), ('OF-FUN-204', 'OF-M-ALA', 0.11), ('OF-FUN-204', 'OF-M-SEP', 2),
  ('OF-FUN-205', 'OF-MO-AY', 1), ('OF-FUN-205', 'OF-OG-S02', 1),
  ('OF-FUN-206', 'OF-MO-OF', 0.5), ('OF-FUN-206', 'OF-MO-AY', 1), ('OF-FUN-206', 'OF-E-MAR', 0.25),
  ('OF-FUN-207', 'OF-MO-OF', 0.611), ('OF-FUN-207', 'OF-MO-OE', 0.2619), ('OF-FUN-207', 'OF-MO-AY', 1), ('OF-FUN-207', 'OF-M-H21', 1.05), ('OF-FUN-207', 'OF-E-VIB', 0.15), ('OF-FUN-207', 'OF-M-ACE', 136.5), ('OF-FUN-207', 'OF-M-ALA', 1.95), ('OF-FUN-207', 'OF-M-SEP', 26.8), ('OF-FUN-207', 'OF-M-FEN', 2.2333), ('OF-FUN-207', 'OF-M-TIR', 1.7867), ('OF-FUN-207', 'OF-M-CLA', 0.402), ('OF-FUN-207', 'OF-M-DES', 0.67),
  ('OF-FUN-208', 'OF-MO-OF', 0.613), ('OF-FUN-208', 'OF-MO-OE', 0.2627), ('OF-FUN-208', 'OF-MO-AY', 1), ('OF-FUN-208', 'OF-M-H21', 1.05), ('OF-FUN-208', 'OF-E-VIB', 0.15), ('OF-FUN-208', 'OF-M-ACE', 120.75), ('OF-FUN-208', 'OF-M-ALA', 1.725), ('OF-FUN-208', 'OF-M-SEP', 40), ('OF-FUN-208', 'OF-M-FEN', 3.3333), ('OF-FUN-208', 'OF-M-TIR', 2.6667), ('OF-FUN-208', 'OF-M-CLA', 0.6), ('OF-FUN-208', 'OF-M-DES', 1),
  ('OF-FUN-209', 'OF-MO-OF', 0.5971), ('OF-FUN-209', 'OF-MO-OE', 0.2559), ('OF-FUN-209', 'OF-MO-AY', 1), ('OF-FUN-209', 'OF-M-H21', 1.1), ('OF-FUN-209', 'OF-E-VIB', 0.15), ('OF-FUN-209', 'OF-M-ACE', 94.5), ('OF-FUN-209', 'OF-M-ALA', 1.35), ('OF-FUN-209', 'OF-M-SEP', 20), ('OF-FUN-209', 'OF-M-FEN', 1.6667), ('OF-FUN-209', 'OF-M-TIR', 1.3333), ('OF-FUN-209', 'OF-M-CLA', 0.3), ('OF-FUN-209', 'OF-M-DES', 0.5), ('OF-FUN-209', 'OF-M-PUN', 2),
  ('OF-FUN-210', 'OF-MO-OF', 0.5548), ('OF-FUN-210', 'OF-MO-AY', 1), ('OF-FUN-210', 'OF-M-PIE', 0.168), ('OF-FUN-210', 'OF-M-ARG', 0.126), ('OF-FUN-210', 'OF-M-PBO', 0.1575), ('OF-FUN-210', 'OF-M-CEM', 42), ('OF-FUN-210', 'OF-M-ALA', 0.04), ('OF-FUN-210', 'OF-M-FEN', 0.135), ('OF-FUN-210', 'OF-M-TIR', 0.25), ('OF-FUN-210', 'OF-M-H21', 0.042), ('OF-FUN-210', 'OF-M-ACE', 2.55), ('OF-FUN-210', 'OF-M-CLA', 0.03),
  ('OF-FUN-211', 'OF-MO-OF', 0.5532), ('OF-FUN-211', 'OF-MO-OE', 0.2371), ('OF-FUN-211', 'OF-MO-AY', 1), ('OF-FUN-211', 'OF-M-H21', 1.05), ('OF-FUN-211', 'OF-E-VIB', 0.15), ('OF-FUN-211', 'OF-M-ACE', 115.5), ('OF-FUN-211', 'OF-M-ALA', 1.65), ('OF-FUN-211', 'OF-M-SEP', 11.2), ('OF-FUN-211', 'OF-M-FEN', 0.2667), ('OF-FUN-211', 'OF-M-TIR', 0.2133), ('OF-FUN-211', 'OF-M-CLA', 0.048), ('OF-FUN-211', 'OF-M-DES', 0.08),
  ('OF-FUN-212', 'OF-MO-OF', 0.599), ('OF-FUN-212', 'OF-MO-OE', 0.2567), ('OF-FUN-212', 'OF-MO-AY', 1), ('OF-FUN-212', 'OF-M-H21', 4.095), ('OF-FUN-212', 'OF-E-VIB', 0.585), ('OF-FUN-212', 'OF-M-ACE', 409.5), ('OF-FUN-212', 'OF-M-ALA', 5.85), ('OF-FUN-212', 'OF-M-SEP', 98.4), ('OF-FUN-212', 'OF-M-FEN', 8.2), ('OF-FUN-212', 'OF-M-TIR', 6.56), ('OF-FUN-212', 'OF-M-CLA', 1.476), ('OF-FUN-212', 'OF-M-DES', 2.46), ('OF-FUN-212', 'OF-OG-M16', 50),
  ('OF-EST-201', 'OF-MO-OF', 0.6209), ('OF-EST-201', 'OF-MO-OE', 0.2661), ('OF-EST-201', 'OF-MO-AY', 1), ('OF-EST-201', 'OF-M-H21', 1.05), ('OF-EST-201', 'OF-E-VIB', 0.15), ('OF-EST-201', 'OF-M-ACE', 84), ('OF-EST-201', 'OF-M-ALA', 1.2), ('OF-EST-201', 'OF-M-SEP', 53.32), ('OF-EST-201', 'OF-M-FEN', 3.3325), ('OF-EST-201', 'OF-M-TIR', 2.666), ('OF-EST-201', 'OF-M-CLA', 0.7998), ('OF-EST-201', 'OF-M-DES', 1.333), ('OF-EST-201', 'OF-M-PUN', 1),
  ('OF-EST-202', 'OF-MO-OF', 0.6079), ('OF-EST-202', 'OF-MO-OE', 0.2605), ('OF-EST-202', 'OF-MO-AY', 1), ('OF-EST-202', 'OF-M-H21', 1.05), ('OF-EST-202', 'OF-E-VIB', 0.15), ('OF-EST-202', 'OF-M-ACE', 84), ('OF-EST-202', 'OF-M-ALA', 1.2), ('OF-EST-202', 'OF-M-SEP', 40), ('OF-EST-202', 'OF-M-FEN', 2.5), ('OF-EST-202', 'OF-M-TIR', 2), ('OF-EST-202', 'OF-M-CLA', 0.6), ('OF-EST-202', 'OF-M-DES', 1), ('OF-EST-202', 'OF-M-PUN', 1),
  ('OF-EST-203', 'OF-MO-OF', 0.6326), ('OF-EST-203', 'OF-MO-OE', 0.2711), ('OF-EST-203', 'OF-MO-AY', 1), ('OF-EST-203', 'OF-M-H21', 1.05), ('OF-EST-203', 'OF-E-VIB', 0.15), ('OF-EST-203', 'OF-M-ACE', 94.5), ('OF-EST-203', 'OF-M-ALA', 1.35), ('OF-EST-203', 'OF-M-SEP', 53.32), ('OF-EST-203', 'OF-M-FEN', 4.4433), ('OF-EST-203', 'OF-M-TIR', 3.5547), ('OF-EST-203', 'OF-M-CLA', 0.7998), ('OF-EST-203', 'OF-M-DES', 1.333), ('OF-EST-203', 'OF-M-PUN', 1),
  ('OF-EST-204', 'OF-MO-OF', 0.6324), ('OF-EST-204', 'OF-MO-OE', 0.271), ('OF-EST-204', 'OF-MO-AY', 1), ('OF-EST-204', 'OF-M-H21', 1.05), ('OF-EST-204', 'OF-E-VIB', 0.15), ('OF-EST-204', 'OF-M-ACE', 84), ('OF-EST-204', 'OF-M-ALA', 1.2), ('OF-EST-204', 'OF-M-SEP', 40), ('OF-EST-204', 'OF-M-FEN', 5), ('OF-EST-204', 'OF-M-TIR', 4), ('OF-EST-204', 'OF-M-CLA', 0.6), ('OF-EST-204', 'OF-M-DES', 1.5), ('OF-EST-204', 'OF-M-PUN', 1), ('OF-EST-204', 'OF-M-SEL', 1.5),
  ('OF-EST-205', 'OF-MO-OF', 0.5947), ('OF-EST-205', 'OF-MO-OE', 0.2549), ('OF-EST-205', 'OF-MO-AY', 1), ('OF-EST-205', 'OF-M-H21', 1.05), ('OF-EST-205', 'OF-E-VIB', 0.15), ('OF-EST-205', 'OF-M-ACE', 89.25), ('OF-EST-205', 'OF-M-ALA', 1.275), ('OF-EST-205', 'OF-M-SEP', 24), ('OF-EST-205', 'OF-M-FEN', 2), ('OF-EST-205', 'OF-M-TIR', 1.6), ('OF-EST-205', 'OF-M-CLA', 0.36), ('OF-EST-205', 'OF-M-DES', 0.6), ('OF-EST-205', 'OF-M-PUN', 0.5),
  ('OF-EST-206', 'OF-MO-OF', 0.6059), ('OF-EST-206', 'OF-MO-OE', 0.2597), ('OF-EST-206', 'OF-MO-AY', 1), ('OF-EST-206', 'OF-OG-S04', 1), ('OF-EST-206', 'OF-M-FEN', 0.25), ('OF-EST-206', 'OF-M-TIR', 0.6), ('OF-EST-206', 'OF-M-PUN', 0.8), ('OF-EST-206', 'OF-M-CLA', 0.06), ('OF-EST-206', 'OF-M-DES', 0.15), ('OF-EST-206', 'OF-M-H21', 0.168), ('OF-EST-206', 'OF-E-VIB', 0.024), ('OF-EST-206', 'OF-M-ACE', 14.7), ('OF-EST-206', 'OF-M-ALA', 0.21), ('OF-EST-206', 'OF-M-SEP', 4),
  ('OF-EST-207', 'OF-MO-OF', 0.6019), ('OF-EST-207', 'OF-MO-OE', 0.2579), ('OF-EST-207', 'OF-MO-AY', 1), ('OF-EST-207', 'OF-OG-M11', 1), ('OF-EST-207', 'OF-M-FEN', 0.333), ('OF-EST-207', 'OF-M-TIR', 0.6), ('OF-EST-207', 'OF-M-PUN', 0.8), ('OF-EST-207', 'OF-M-CLA', 0.06), ('OF-EST-207', 'OF-M-DES', 0.1), ('OF-EST-207', 'OF-M-H21', 0.158), ('OF-EST-207', 'OF-E-VIB', 0.023), ('OF-EST-207', 'OF-M-ACE', 14.7), ('OF-EST-207', 'OF-M-ALA', 0.21), ('OF-EST-207', 'OF-M-SEP', 4),
  ('OF-EST-208', 'OF-MO-OF', 0.5), ('OF-EST-208', 'OF-MO-OE', 0.25), ('OF-EST-208', 'OF-MO-AY', 1), ('OF-EST-208', 'OF-M-VIG', 2.2), ('OF-EST-208', 'OF-OG-M08', 2.1), ('OF-EST-208', 'OF-M-TIR', 1.2), ('OF-EST-208', 'OF-M-PUN', 0.6), ('OF-EST-208', 'OF-M-CLA', 0.05),
  ('OF-EST-209', 'OF-MO-OF', 1), ('OF-EST-209', 'OF-MO-AY', 2), ('OF-EST-209', 'OF-OG-M10', 1.02), ('OF-EST-209', 'OF-OG-S03', 0.1125), ('OF-EST-209', 'OF-M-H21', 0.01), ('OF-EST-209', 'OF-M-ACE', 1),
  ('OF-EST-210', 'OF-MO-OF', 1), ('OF-EST-210', 'OF-MO-AY', 1), ('OF-EST-210', 'OF-MO-OE', 0.5), ('OF-EST-210', 'OF-OG-M09', 1.1), ('OF-EST-210', 'OF-M-MSI', 1.15), ('OF-EST-210', 'OF-M-H21', 0.08), ('OF-EST-210', 'OF-M-TAU', 5), ('OF-EST-210', 'OF-M-SEP', 4), ('OF-EST-210', 'OF-M-PUN', 0.2), ('OF-EST-210', 'OF-M-ALA', 0.02),
  ('OF-EST-211', 'OF-GR-CAR', 1), ('OF-EST-211', 'OF-GR-AYU', 1), ('OF-EST-211', 'OF-M-T26', 2.8), ('OF-EST-211', 'OF-M-OSB', 1.08), ('OF-EST-211', 'OF-M-ANC', 1.7), ('OF-EST-211', 'OF-M-CLA', 0.3),
  ('OF-EST-212', 'OF-MO-OF', 0.6235), ('OF-EST-212', 'OF-MO-OE', 0.2672), ('OF-EST-212', 'OF-MO-AY', 1), ('OF-EST-212', 'OF-M-H21', 1.05), ('OF-EST-212', 'OF-E-VIB', 0.15), ('OF-EST-212', 'OF-M-ACE', 126), ('OF-EST-212', 'OF-M-ALA', 1.8), ('OF-EST-212', 'OF-M-SEP', 40), ('OF-EST-212', 'OF-M-FEN', 3.3333), ('OF-EST-212', 'OF-M-TIR', 2.6667), ('OF-EST-212', 'OF-M-CLA', 0.6), ('OF-EST-212', 'OF-M-DES', 1),
  ('OF-EST-213', 'OF-MO-OF', 0.6041), ('OF-EST-213', 'OF-MO-OE', 0.2589), ('OF-EST-213', 'OF-MO-AY', 1), ('OF-EST-213', 'OF-M-H21', 1.05), ('OF-EST-213', 'OF-E-VIB', 0.15), ('OF-EST-213', 'OF-M-ACE', 94.5), ('OF-EST-213', 'OF-M-ALA', 1.35), ('OF-EST-213', 'OF-M-SEP', 40), ('OF-EST-213', 'OF-M-FEN', 3.3333), ('OF-EST-213', 'OF-M-TIR', 2.6667), ('OF-EST-213', 'OF-M-CLA', 0.6), ('OF-EST-213', 'OF-M-DES', 1),
  ('OF-EST-214', 'OF-MO-OF', 0.6355), ('OF-EST-214', 'OF-MO-OE', 0.2724), ('OF-EST-214', 'OF-MO-AY', 1), ('OF-EST-214', 'OF-M-H21', 1.05), ('OF-EST-214', 'OF-E-VIB', 0.15), ('OF-EST-214', 'OF-M-ACE', 136.5), ('OF-EST-214', 'OF-M-ALA', 1.95), ('OF-EST-214', 'OF-M-SEP', 40), ('OF-EST-214', 'OF-M-FEN', 3.3333), ('OF-EST-214', 'OF-M-TIR', 2.6667), ('OF-EST-214', 'OF-M-CLA', 0.6), ('OF-EST-214', 'OF-M-DES', 1), ('OF-EST-214', 'OF-M-PUN', 7),
  ('OF-EST-215', 'OF-MO-OE', 0.6), ('OF-EST-215', 'OF-MO-OF', 0.4), ('OF-EST-215', 'OF-MO-AY', 1), ('OF-EST-215', 'OF-M-ACE', 1.05), ('OF-EST-215', 'OF-M-ALA', 0.015),
  ('OF-EST-216', 'OF-MO-OF', 1), ('OF-EST-216', 'OF-MO-AY', 1), ('OF-EST-216', 'OF-M-MSI', 1.15), ('OF-EST-216', 'OF-M-ALA', 0.03), ('OF-EST-216', 'OF-M-SEP', 4),
  ('OF-EST-217', 'OF-MO-OF', 1), ('OF-EST-217', 'OF-MO-AY', 1), ('OF-EST-217', 'OF-M-FEN', 0.333), ('OF-EST-217', 'OF-M-TIR', 0.267), ('OF-EST-217', 'OF-M-CLA', 0.06), ('OF-EST-217', 'OF-M-DES', 0.1),
  ('OF-EST-218', 'OF-MO-OF', 1), ('OF-EST-218', 'OF-MO-AY', 1), ('OF-EST-218', 'OF-M-FEN', 0.5), ('OF-EST-218', 'OF-M-TIR', 0.4), ('OF-EST-218', 'OF-M-CLA', 0.08), ('OF-EST-218', 'OF-M-DES', 0.15), ('OF-EST-218', 'OF-M-SEL', 0.15),
  ('OF-EST-219', 'OF-MO-AY', 4), ('OF-EST-219', 'OF-MO-OF', 1.5556), ('OF-EST-219', 'OF-MO-OE', 0.6667), ('OF-EST-219', 'OF-M-H21', 1.05), ('OF-EST-219', 'OF-E-VIB', 0.15),
  ('OF-EST-220', 'OF-MO-AY', 1), ('OF-EST-220', 'OF-M-POL', 0.4),
  ('OF-EST-221', 'OF-MO-OF', 0.5), ('OF-EST-221', 'OF-MO-AY', 1), ('OF-EST-221', 'OF-OG-M13', 0.12),
  ('OF-EST-222', 'OF-MO-OF', 1), ('OF-EST-222', 'OF-MO-AY', 0.5), ('OF-EST-222', 'OF-OG-M14', 1.05), ('OF-EST-222', 'OF-M-ALA', 0.05),
  ('OF-EST-223', 'OF-GR-HER', 1), ('OF-EST-223', 'OF-GR-AYU', 1), ('OF-EST-223', 'OF-M-PLA2', 1.05), ('OF-EST-223', 'OF-M-ELE', 0.03), ('OF-EST-223', 'OF-M-ANT', 0.006), ('OF-EST-223', 'OF-M-RES', 0.01),
  ('OF-EST-224', 'OF-MO-OE', 1), ('OF-EST-224', 'OF-MO-AY', 1), ('OF-EST-224', 'OF-OG-M15', 1.1), ('OF-EST-224', 'OF-M-MRE', 2), ('OF-EST-224', 'OF-E-AMO', 0.06),
  ('OF-EST-225', 'OF-MO-OF', 0.6444), ('OF-EST-225', 'OF-MO-OE', 0.2762), ('OF-EST-225', 'OF-MO-AY', 1), ('OF-EST-225', 'OF-M-H21', 1.1), ('OF-EST-225', 'OF-E-VIB', 0.15), ('OF-EST-225', 'OF-M-ACE', 157.5), ('OF-EST-225', 'OF-M-ALA', 2.25), ('OF-EST-225', 'OF-M-SEP', 53.32), ('OF-EST-225', 'OF-M-FEN', 4.4433), ('OF-EST-225', 'OF-M-TIR', 3.5547), ('OF-EST-225', 'OF-M-CLA', 0.7998), ('OF-EST-225', 'OF-M-DES', 1.333), ('OF-EST-225', 'OF-M-PUN', 2), ('OF-EST-225', 'OF-OG-M13', 4),
  ('OF-EST-226', 'OF-MO-OE', 0.5), ('OF-EST-226', 'OF-MO-OF', 1), ('OF-EST-226', 'OF-MO-AY', 1), ('OF-EST-226', 'OF-M-ANT', 0.3), ('OF-EST-226', 'OF-M-PLA2', 57), ('OF-EST-226', 'OF-M-PUN', 6), ('OF-EST-226', 'OF-M-T26', 6), ('OF-EST-226', 'OF-M-CEM', 25), ('OF-EST-226', 'OF-M-ARG', 0.08), ('OF-EST-226', 'OF-M-LC', 30), ('OF-EST-226', 'OF-M-BOL', 25), ('OF-EST-226', 'OF-E-AMO', 0.5), ('OF-EST-226', 'OF-M-CLA', 0.4),
  ('OF-EST-227', 'OF-MO-OE', 1), ('OF-EST-227', 'OF-MO-AY', 1), ('OF-EST-227', 'OF-STF-M01', 6), ('OF-EST-227', 'OF-STF-M02', 0.6), ('OF-EST-227', 'OF-STF-M08', 24), ('OF-EST-227', 'OF-STF-M10', 0.12), ('OF-EST-227', 'OF-DUR-M13', 0.6),
  ('OF-EST-228', 'OF-GR-CAR', 1), ('OF-EST-228', 'OF-GR-AYU', 1), ('OF-EST-228', 'OF-OG-M12', 4.7), ('OF-EST-228', 'OF-M-CLA', 0.2), ('OF-EST-228', 'OF-M-ANC', 0.35),
  ('OF-MAM-201', 'OF-MO-OF', 1), ('OF-MAM-201', 'OF-MO-AY', 0.8333), ('OF-MAM-201', 'OF-M-ARG', 0.0605), ('OF-MAM-201', 'OF-M-CAL', 5.4), ('OF-MAM-201', 'OF-M-LCV', 63), ('OF-MAM-201', 'OF-M-CEM', 3.15), ('OF-MAM-201', 'OF-M-LH8', 16.3), ('OF-MAM-201', 'OF-M-CAB', 3), ('OF-MAM-201', 'OF-M-ACE', 0.6),
  ('OF-MAM-202', 'OF-MO-OF', 1), ('OF-MAM-202', 'OF-MO-AY', 1), ('OF-MAM-202', 'OF-OG-M01', 15.8), ('OF-MAM-202', 'OF-M-CAB', 5), ('OF-MAM-202', 'OF-M-ARG', 0.022),
  ('OF-MAM-203', 'OF-MO-OF', 1), ('OF-MAM-203', 'OF-MO-AY', 1), ('OF-MAM-203', 'OF-OG-M02', 13.1), ('OF-MAM-203', 'OF-M-CAB', 2.5), ('OF-MAM-203', 'OF-M-ARG', 0.011),
  ('OF-MAM-204', 'OF-MO-OF', 1), ('OF-MAM-204', 'OF-MO-AY', 1), ('OF-MAM-204', 'OF-OG-M03', 13.1), ('OF-MAM-204', 'OF-M-CAB', 3.2), ('OF-MAM-204', 'OF-M-ARG', 0.014),
  ('OF-MAM-205', 'OF-MO-OF', 1), ('OF-MAM-205', 'OF-MO-AY', 1), ('OF-MAM-205', 'OF-M-BH20', 13.1), ('OF-MAM-205', 'OF-M-CAB', 3.75), ('OF-MAM-205', 'OF-M-ARG', 0.0165), ('OF-MAM-205', 'OF-M-ACE', 3.7), ('OF-MAM-205', 'OF-M-ALA', 0.05), ('OF-MAM-205', 'OF-M-H21', 0.032),
  ('OF-MAM-206', 'OF-MO-OF', 1), ('OF-MAM-206', 'OF-MO-AY', 1), ('OF-MAM-206', 'OF-OG-M04', 8.4), ('OF-MAM-206', 'OF-OG-M06', 4.7), ('OF-MAM-206', 'OF-M-ACE', 0.6),
  ('OF-MAM-207', 'OF-MO-OF', 1), ('OF-MAM-207', 'OF-MO-AY', 1), ('OF-MAM-207', 'OF-OG-M05', 8.4), ('OF-MAM-207', 'OF-OG-M06', 6.25), ('OF-MAM-207', 'OF-M-ACE', 0.6),
  ('OF-MAM-208', 'OF-MO-OF', 1), ('OF-MAM-208', 'OF-MO-AY', 0.5), ('OF-MAM-208', 'OF-OG-M07', 26), ('OF-MAM-208', 'OF-M-CEM', 9), ('OF-MAM-208', 'OF-M-ARF', 0.02), ('OF-MAM-208', 'OF-M-ACE', 2.5),
  ('OF-MAM-209', 'OF-MO-OF', 1), ('OF-MAM-209', 'OF-MO-AY', 1), ('OF-MAM-209', 'OF-M-LC', 32), ('OF-MAM-209', 'OF-M-CEM', 1.2), ('OF-MAM-209', 'OF-M-CAL', 2), ('OF-MAM-209', 'OF-M-ARG', 0.012),
  ('OF-MAM-210', 'OF-MO-OF', 1), ('OF-MAM-210', 'OF-MO-AY', 1), ('OF-MAM-210', 'OF-M-LH18', 16.3), ('OF-MAM-210', 'OF-M-ARG', 0.0275), ('OF-MAM-210', 'OF-M-CAB', 6.25), ('OF-MAM-210', 'OF-M-ALA', 0.04), ('OF-MAM-210', 'OF-M-FEN', 0.1), ('OF-MAM-210', 'OF-M-TIR', 0.2), ('OF-MAM-210', 'OF-M-H21', 0.024), ('OF-MAM-210', 'OF-M-ACE', 2.35), ('OF-MAM-210', 'OF-M-CLA', 0.02),
  ('OF-MAM-211', 'OF-MO-OF', 1), ('OF-MAM-211', 'OF-MO-AY', 1), ('OF-MAM-211', 'OF-M-LC', 60), ('OF-MAM-211', 'OF-M-CEM', 3.4), ('OF-MAM-211', 'OF-M-CAL', 5.8), ('OF-MAM-211', 'OF-M-ARG', 0.05), ('OF-MAM-211', 'OF-M-ACE', 3.2), ('OF-MAM-211', 'OF-M-ALA', 0.05), ('OF-MAM-211', 'OF-M-H21', 0.022),
  ('OF-MAM-212', 'OF-MO-OF', 1), ('OF-MAM-212', 'OF-MO-AY', 1), ('OF-MAM-212', 'OF-M-LH12', 17), ('OF-MAM-212', 'OF-M-CAB', 5), ('OF-MAM-212', 'OF-M-ARG', 0.022), ('OF-MAM-212', 'OF-M-ACE', 0.6), ('OF-MAM-212', 'OF-M-RES', 0.03),
  ('OF-MAM-213', 'OF-MO-OF', 1), ('OF-MAM-213', 'OF-MO-AY', 0.5), ('OF-MAM-213', 'OF-M-LC', 12), ('OF-MAM-213', 'OF-M-CEM', 1), ('OF-MAM-213', 'OF-M-CAL', 1.2), ('OF-MAM-213', 'OF-M-ARG', 0.012),
  ('OF-MAM-214', 'OF-MO-OF', 1), ('OF-MAM-214', 'OF-MO-AY', 1), ('OF-MAM-214', 'OF-M-LH8', 22.82), ('OF-MAM-214', 'OF-M-ARG', 0.0185), ('OF-MAM-214', 'OF-M-CAB', 4.2),
  ('OF-MAM-215', 'OF-MO-OE', 0.6901), ('OF-MAM-215', 'OF-MO-AY', 0.6901), ('OF-MAM-215', 'OF-GR-DUR', 1), ('OF-MAM-215', 'OF-GR-AYU', 0.8028), ('OF-MAM-215', 'OF-STF-M01', 4.7), ('OF-MAM-215', 'OF-STF-M02', 1.1), ('OF-MAM-215', 'OF-STF-M08', 8), ('OF-MAM-215', 'OF-STF-M09', 0.32), ('OF-MAM-215', 'OF-STF-M10', 0.09), ('OF-MAM-215', 'OF-DUR-M13', 0.5), ('OF-MAM-215', 'OF-STF-M05', 1.1), ('OF-MAM-215', 'OF-DUR-M53', 25), ('OF-MAM-215', 'OF-DUR-M07', 1.05), ('OF-MAM-215', 'OF-STF-M07', 1.05), ('OF-MAM-215', 'OF-DUR-M35', 0.37), ('OF-MAM-215', 'OF-DUR-M57', 14), ('OF-MAM-215', 'OF-DUR-M02', 1.05), ('OF-MAM-215', 'OF-DUR-M08', 0.2), ('OF-MAM-215', 'OF-DUR-M15', 0.023), ('OF-MAM-215', 'OF-DUR-M51', 4),
  ('OF-AIS-201', 'OF-MO-OF', 1), ('OF-AIS-201', 'OF-MO-AY', 1), ('OF-AIS-201', 'OF-M-CEM', 11), ('OF-AIS-201', 'OF-M-ARG', 0.03), ('OF-AIS-201', 'OF-M-HID', 1.1), ('OF-AIS-201', 'OF-M-IMP', 0.35),
  ('OF-AIS-202', 'OF-MO-OF', 1), ('OF-AIS-202', 'OF-MO-AY', 0.5), ('OF-AIS-202', 'OF-OG-M16', 3.1), ('OF-AIS-202', 'OF-M-MRE', 0.4),
  ('OF-AIS-203', 'OF-MO-OF', 1), ('OF-AIS-203', 'OF-MO-AY', 1), ('OF-AIS-203', 'OF-OG-M17', 1.1), ('OF-AIS-203', 'OF-M-GEO', 1.1), ('OF-AIS-203', 'OF-M-FIJ', 3),
  ('OF-AIS-204', 'OF-MO-OF', 0.5), ('OF-AIS-204', 'OF-MO-AY', 1), ('OF-AIS-204', 'OF-OG-M18', 1.05), ('OF-AIS-204', 'OF-M-PIE', 0.12), ('OF-AIS-204', 'OF-M-GEO', 1.6),
  ('OF-AIS-205', 'OF-MO-AY', 1), ('OF-AIS-205', 'OF-M-LV', 1.05), ('OF-AIS-205', 'OF-M-ALA', 0.02),
  ('OF-AIS-206', 'OF-MO-AY', 1), ('OF-AIS-206', 'OF-OG-S05', 1),
  ('OF-AIS-207', 'OF-MO-AY', 1), ('OF-AIS-207', 'OF-M-POL', 1.1), ('OF-AIS-207', 'OF-M-CIP', 0.02);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Obra gruesa: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
    RETURN;
  END IF;

  UPDATE public.resources r SET name = s.name, unit = s.unit, type = s.type, base_cost = s.cost,
         pricing_notes = s.notes, commercial_unit = s.unit, conversion_factor = 1, is_active = true
    FROM _of_res s WHERE r.catalog_id = v_cat AND r.code = s.code;
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, s.code, s.name, s.unit, s.type, s.cost, s.notes, s.unit, 1, true
    FROM _of_res s
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = s.code);

  SELECT string_agg(DISTINCT y.res_code, ', ') INTO v_miss FROM _of_yields y
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = y.res_code);
  IF v_miss IS NOT NULL THEN
    RAISE EXCEPTION 'Obra gruesa: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0,
              '["base-maestra","obra-gruesa"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-obra-gruesa', 'rendimiento', t.basis), true)
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.master_tasks SET
        name = t.name, unit = t.unit, category = t.category, description = t.description,
        specifications = t.specifications, daily_yield = t.daily_yield, is_active = true, updated_at = now()
      WHERE id = v_id;
    END IF;
    DELETE FROM public.catalog_task_yields WHERE master_task_id = v_id;
    INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
    SELECT v_id, r.id, y.qty FROM _of_yields y
      JOIN public.resources r ON r.catalog_id = v_cat AND r.code = y.res_code
     WHERE y.task_code = t.code;
  END LOOP;

  -- Tareas viejas: quedan fuera del catálogo, con la marca para poder reactivarlas.
  UPDATE public.master_tasks SET is_active = false, updated_at = now(),
         source_metadata = coalesce(source_metadata, '{}'::jsonb) || '{"retirada":"20261222100000"}'::jsonb
   WHERE organization_id IS NULL AND is_active
     AND code IN ('T1033', 'HA_BASE', 'HA_COLUMNA', 'HA_VIGA', 'HA_LOSA', 'MAMP_LC15', 'MAMP_LH8', 'ELEC_BOCA_ILUM_CENTRO', 'AAC');
END $$;

COMMIT;
