-- =============================================================================
-- Catálogo ObraFlow, tanda 4: locales, edificios, exteriores y profesionales (organization_id IS NULL)
--
--   · 50 insumos OF-LE-... La fuente de cada precio queda en resources.pricing_notes; los 40 que
--     dicen «Estimado» no tienen fuente comercial y hay que verificarlos.
--   · 50 APU: preliminares (7), aberturas (7), carpintería de madera (4), herrería (7), equipamiento (6),
--     terminaciones especiales (5), exteriores (10) y profesionales (4).
--   · Dirección de obra, coordinación de gremios e informe técnico (OF-DOC-201 a 203, insumos OF-LE-S10 a
--     S12) se cargan ocultos (is_active = false) hasta tener honorarios validados. Se ofrecen 47.
--
-- source_metadata.rendimiento: «derivado» = sale de APU que ya estaban en el catálogo;
-- «estimado» = criterio de ObraFlow, a validar en obra.
--
-- Requiere 20261222100000_catalogo_obra_gruesa, 20261222110000_catalogo_refacciones y
-- 20261222120000_catalogo_instalaciones. Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261222140000_revertir_catalogo_locales_edificios.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_res (code text, name text, unit text, type text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_res VALUES
  ('OF-LE-M01', 'Red y media sombra para pantalla de fachada', 'm²', 'MATERIAL', 4500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M02', 'Baranda provisoria: postes, dos barandas y rodapié (varios usos)', 'ml', 'MATERIAL', 9000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M03', 'Frente de aluminio línea pesada para vidriera, sin vidrio', 'm²', 'MATERIAL', 260000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M04', 'Cerramiento de balcón de aluminio corredizo con vidrio de seguridad', 'm²', 'MATERIAL', 300000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M05', 'Puerta automática corrediza de vidrio con operador y sensores', 'u', 'MATERIAL', 4500000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M06', 'Paño fijo de aluminio con vidrio laminado 3+3', 'm²', 'MATERIAL', 260000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M07', 'Puerta de aluminio para baño, 0,70 m, con marco', 'u', 'MATERIAL', 320000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M08', 'Cajón metálico para puerta corrediza embutida, 0,80 m', 'u', 'MATERIAL', 280000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M09', 'Puerta corrediza tipo granero 80 x 200 con riel y herrajes', 'u', 'MATERIAL', 181459, 'Mercado Libre Argentina, consultado en diciembre de 2026: Herfasa en pino con guía, $ 181.459 con descuento ($ 191.010 de lista)'),
  ('OF-LE-M10', 'Puerta plegadiza de PVC 70 x 200', 'u', 'MATERIAL', 48338, 'Mercado Libre Argentina, consultado en diciembre de 2026: Fracas de 6 mm con caja, $ 48.338'),
  ('OF-LE-M11', 'Escalera marinera de acero con guarda', 'ml', 'MATERIAL', 220000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M12', 'Panel de malla electrosoldada plastificada de 2 m con poste', 'ml', 'MATERIAL', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M13', 'Pasamanos de acero inoxidable con soportes', 'ml', 'MATERIAL', 130000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M14', 'Reja plegable tipo ballesta', 'm²', 'MATERIAL', 190000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M15', 'Baranda de acero inoxidable con vidrio laminado', 'ml', 'MATERIAL', 380000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M16', 'Juego de accesorios de baño accesible: espejo inclinable, percheros y señalización', 'u', 'MATERIAL', 220000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M17', 'Pulsador de pedido de auxilio con alarma', 'u', 'MATERIAL', 90000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M18', 'Mesada gastronómica de acero inoxidable con bacha y patas', 'ml', 'MATERIAL', 650000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M19', 'Campana industrial de acero inoxidable con filtros', 'ml', 'MATERIAL', 700000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M20', 'Cambiador de bebés rebatible para baño público', 'u', 'MATERIAL', 252199, 'Mercado Libre Argentina, consultado en diciembre de 2026: cambiador rígido reforzado, $ 252.199 con descuento ($ 399.999 de lista)'),
  ('OF-LE-M21', 'Secamanos eléctrico con sensor', 'u', 'MATERIAL', 183399, 'mejorescompras.com.ar, precio de Mercado Libre, mediana de 42 días en 2026: Gadnic, $ 183.399'),
  ('OF-LE-M22', 'Locker metálico de 12 puertas', 'u', 'MATERIAL', 715000, 'Mercado Libre Argentina, consultado en diciembre de 2026: Fusión Muebles, $ 715.000'),
  ('OF-LE-M23', 'Toldo retráctil de brazos invisibles con lona acrílica', 'm²', 'MATERIAL', 181867, 'Mercado Libre Argentina, consultado en diciembre de 2026: BAT de aluminio de 3 x 2 m, $ 1.091.200 ($ 181.867 el m²)'),
  ('OF-LE-M24', 'Cortina roller blackout', 'm²', 'MATERIAL', 31000, 'Mercado Libre Argentina, consultado en diciembre de 2026: de $ 30.400 a $ 31.100 el m² (1,80 x 2,20 m, $ 120.516; 1,20 x 1,30 m, $ 48.517)'),
  ('OF-LE-M25', 'Cartel luminoso para frente comercial', 'm²', 'MATERIAL', 450000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M26', 'Placa de señalización interior', 'u', 'MATERIAL', 15000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M27', 'Módulo de jardín vertical con plantas y sustrato', 'm²', 'MATERIAL', 180000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M28', 'Riego por goteo con programador para jardín vertical', 'm²', 'MATERIAL', 35000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M29', 'Césped sintético de 20 mm', 'm²', 'MATERIAL', 21450, 'Mercado Libre Argentina, consultado en diciembre de 2026: 20 mm reforzado con drenaje, $ 21.450 el m²'),
  ('OF-LE-M30', 'Adhesivo y cinta de unión para césped sintético', 'm²', 'MATERIAL', 4000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M31', 'Canal de hormigón polímero con rejilla', 'ml', 'MATERIAL', 75000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M32', 'Vidrio laminado de seguridad 5+5', 'm²', 'MATERIAL', 110000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M33', 'Broca de expansión M10', 'u', 'MATERIAL', 4500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M34', 'Varilla roscada con broca y tuercas', 'u', 'MATERIAL', 5000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M35', 'Baranda de rampa accesible con doble pasamanos y zócalo', 'ml', 'MATERIAL', 190000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M36', 'Masilla, cola y fondo para restaurar una abertura', 'u', 'MATERIAL', 14000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-M37', 'Tirador embutido y cerradura para puerta corrediza', 'u', 'MATERIAL', 30000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S01', 'Casilla o contenedor obrador (alquiler mensual)', 'u', 'SUBCONTRACT', 350000, 'Mercado Libre Argentina, consultado en diciembre de 2026: alquiler de módulo contenedor oficina, $ 350.000'),
  ('OF-LE-S02', 'Traslado y descarga de contenedor (ida y vuelta)', 'u', 'SUBCONTRACT', 650000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S03', 'Escalera provisoria de obra con baranda (alquiler mensual por piso)', 'u', 'SUBCONTRACT', 120000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S04', 'Ensayo a compresión de un juego de tres probetas (laboratorio)', 'u', 'SUBCONTRACT', 90000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S05', 'Equipo de escaneo de armaduras (alquiler por día)', 'u', 'SUBCONTRACT', 120000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S06', 'Frente integral de aluminio con vidrio, provisto y montado (empresa)', 'm²', 'SUBCONTRACT', 650000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S07', 'Escalera de incendio metálica exterior, por piso, montada (empresa)', 'u', 'SUBCONTRACT', 9000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S08', 'Tinglado o galpón metálico montado, estructura y techo (empresa)', 'm²', 'SUBCONTRACT', 166778, 'Agrofy, consultado en diciembre de 2026: galpón nuevo de 15 x 30 m, $ 75.050.000 ($ 166.778 el m²)'),
  ('OF-LE-S09', 'Carpeta asfáltica en caliente de 5 cm, colocada (empresa)', 'm²', 'SUBCONTRACT', 38000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S10', 'Dirección de obra (honorarios por mes)', 'u', 'SUBCONTRACT', 2500000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S11', 'Coordinación de gremios (honorarios por mes)', 'u', 'SUBCONTRACT', 1800000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S12', 'Informe técnico de patologías con relevamiento y fotos', 'u', 'SUBCONTRACT', 700000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-LE-S13', 'Mensura con plano registrado por agrimensor', 'u', 'SUBCONTRACT', 1300000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor');

CREATE TEMP TABLE _of_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric, basis text) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-PRE-201', 'Silletas para trabajo en fachada', 'm²', '02 TRABAJOS PRELIMINARES', 'Equipo de silletas con cuerdas de vida independientes: armado, corrimientos y retiro. No incluye las horas de los silleteros mientras trabajan sobre el muro: van en la tarea que hagan.',
   'Se mide la fachada tratada. Requiere anclajes verificados, vallado de la vereda, programa de seguridad y personal habilitado.', 90, 'estimado'),
  ('OF-PRE-202', 'Cerramiento de andamio con red y media sombra', 'm²', '02 TRABAJOS PRELIMINARES', 'Pantalla de red y media sombra atada al andamio, con mantenimiento y retiro. No incluye el andamio.',
   'Aumenta la carga del viento: verificá los amarres. No reemplaza la bandeja o pantalla rígida que exige el código.', 60, 'estimado'),
  ('OF-PRE-203', 'Casilla o contenedor obrador en alquiler (por mes)', 'u', '02 TRABAJOS PRELIMINARES', 'Un mes de alquiler con su parte de traslado, nivelado y conexión.',
   'Se cuenta por mes. El traslado está repartido en seis meses.', 6, 'estimado'),
  ('OF-PRE-204', 'Escalera provisoria de obra (por piso y mes)', 'u', '02 TRABAJOS PRELIMINARES', 'Escalera con baranda para un piso, por mes, con su parte de armado y desarme.',
   'Se cuenta por piso y por mes. El armado está repartido en cuatro meses.', 4, 'estimado'),
  ('OF-PRE-205', 'Baranda provisoria en bordes y huecos', 'ml', '02 TRABAJOS PRELIMINARES', 'Postes, baranda superior, intermedia y rodapié en bordes de losa, con retiro.',
   'Protección colectiva según el programa de seguridad. Los huecos chicos se tapan con tablero fijo.', 35, 'estimado'),
  ('OF-PRE-206', 'Ensayo de probetas de hormigón (por juego)', 'u', '02 TRABAJOS PRELIMINARES', 'Toma de un juego de tres probetas en obra, traslado y ensayo a compresión en laboratorio.',
   'Se cuenta por juego. La cantidad y la edad de ensayo las fija el proyecto estructural.', 9, 'estimado'),
  ('OF-PRE-207', 'Cateo de estructura existente', 'u', '02 TRABAJOS PRELIMINARES', 'Picar un punto, descubrir armadura, medir y cerrar con mortero de reparación, con escaneo previo.',
   'Los puntos los indica el calculista. No picar elementos cargados sin su indicación.', 5, 'estimado'),
  ('OF-ABE-201', 'Vidriera comercial de aluminio', 'm²', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Frente de aluminio con vidrio laminado 5+5, colocado y sellado. No incluye puerta, cortina ni cartel.',
   'El espesor del vidrio depende del paño: tiene que ser vidrio de seguridad.', 8, 'estimado'),
  ('OF-ABE-202', 'Frente integral de aluminio y vidrio', 'm²', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Piel de vidrio o muro cortina con perfiles, anclajes y sellados, provista y montada por empresa, con ayuda de gremio. No incluye andamio.',
   'Requiere cálculo de viento y planos de taller. Pedí cotización: el valor es solo una previsión.', 20, 'estimado'),
  ('OF-ABE-203', 'Cerramiento de balcón', 'm²', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Hojas corredizas de aluminio con vidrio de seguridad, colocadas y selladas.',
   'Se mide el paño. Usá vidrio de seguridad. Cambia la fachada y puede sumar superficie cubierta: consultá el permiso municipal y el reglamento del consorcio.', 7, 'estimado'),
  ('OF-ABE-204', 'Puerta automática corrediza', 'u', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Puerta de vidrio con operador, sensores y batería, montada y regulada. No incluye el toma eléctrico.',
   'Si es medio de salida necesita sistema antipánico o apertura automática ante falla, según el proyecto de incendio. Pedí cotización: el valor es solo una previsión.', 0.5, 'estimado'),
  ('OF-ABE-205', 'Paño fijo de aluminio', 'm²', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Marco de aluminio con vidrio laminado 3+3, colocado y sellado.',
   'Para paños grandes, el espesor sale del cálculo.', 9, 'estimado'),
  ('OF-ABE-206', 'Puerta de aluminio para baño', 'u', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Puerta ciega de 0,70 m con marco y cerradura, colocada. No incluye el arreglo del vano.',
   'Verificá la mano y el espesor de la pared.', 4, 'estimado'),
  ('OF-ABE-207', 'Colocación de aberturas provistas por el cliente', 'u', '17 CARPINTERÍA METÁLICA Y DE PVC', 'Presentar, nivelar, fijar y sellar una ventana o puerta de hasta 3 m². No incluye la abertura ni el arreglo del vano.',
   'Se cuenta por abertura.', 4, 'estimado'),
  ('OF-CMA-201', 'Puerta corrediza embutida', 'u', '18 CARPINTERÍA DE MADERA', 'Cajón metálico dentro del tabique y hoja placa de 0,80 m con tirador y cerradura. No incluye el tabique, su emplacado ni los contramarcos.',
   'El cajón se coloca antes de emplacar y necesita el doble del ancho de la puerta.', 1.5, 'estimado'),
  ('OF-CMA-202', 'Puerta corrediza tipo granero', 'u', '18 CARPINTERÍA DE MADERA', 'Puerta de 80 x 200 colgada de un riel a la vista, con herrajes.',
   'La pared necesita apoyo firme para el riel; en placa de yeso hace falta refuerzo.', 4, 'estimado'),
  ('OF-CMA-203', 'Puerta plegadiza', 'u', '18 CARPINTERÍA DE MADERA', 'Puerta plegadiza de PVC de 70 x 200, cortada a medida y colocada.',
   'Para otro material o medida, cambiá el precio.', 6, 'estimado'),
  ('OF-CMA-204', 'Restauración de abertura de madera', 'u', '18 CARPINTERÍA DE MADERA', 'Desmontar, reparar encastres, masillar, lijar, ajustar y dar tres manos de esmalte o barniz a una puerta o ventana de hasta 2 m². No incluye vidrios ni herrajes nuevos.',
   'La pintura vieja puede tener plomo: no la lijes en seco ni uses pistola de calor, y trabajá con respirador para partículas y buena ventilación.', 0.6, 'estimado'),
  ('OF-HER-201', 'Escalera marinera', 'ml', '19 HERRERÍA', 'Escalera vertical de acero con guarda, fijada al muro y pintada con antióxido y esmalte. No incluye línea de vida.',
   'Se mide la altura. Guarda, descansos y línea de vida según la normativa de seguridad.', 5, 'estimado'),
  ('OF-HER-202', 'Escalera de incendio metálica (por piso)', 'u', '19 HERRERÍA', 'Un piso de escalera exterior con descansos y barandas, provista y montada por empresa, con ayuda de gremio. No incluye fundaciones.',
   'Ancho, pedadas y resistencia al fuego según el proyecto aprobado. Pedí cotización: el valor es solo una previsión.', 0.4, 'estimado'),
  ('OF-HER-203', 'Tinglado o galpón metálico', 'm²', '19 HERRERÍA', 'Estructura y techo de chapa, montados por empresa, con ayuda de gremio. No incluye cerramientos laterales, bases, piso ni instalaciones.',
   'Se mide la superficie cubierta. Requiere cálculo de viento. Pedí cotización: el valor es solo una previsión.', 60, 'estimado'),
  ('OF-HER-204', 'Cerco de paneles de malla electrosoldada', 'ml', '19 HERRERÍA', 'Paneles de 2 m de alto con postes empotrados en hormigón.',
   'Se mide el largo del cerco.', 16, 'estimado'),
  ('OF-HER-205', 'Pasamanos de acero inoxidable', 'ml', '19 HERRERÍA', 'Pasamanos con soportes, fijado a la pared y pulido en las uniones.',
   'En rampas y escaleras accesibles va a dos alturas: contá los dos. En placa de yeso hace falta refuerzo.', 8, 'estimado'),
  ('OF-HER-206', 'Reja plegable tipo ballesta', 'm²', '19 HERRERÍA', 'Reja plegable con guías y cerradura, amurada y regulada.',
   'En un medio de salida tiene que quedar abierta y trabada mientras el local está en uso.', 4, 'estimado'),
  ('OF-HER-207', 'Baranda de acero inoxidable y vidrio', 'ml', '19 HERRERÍA', 'Parantes y pasamanos de inoxidable con paños de vidrio laminado, fijada a losa.',
   'Altura y resistencia según la normativa. Siempre vidrio laminado. Verificá el anclaje al borde de la losa.', 5, 'estimado'),
  ('OF-EQU-201', 'Accesorios de baño accesible', 'u', '30 EQUIPAMIENTO', 'Espejo inclinable, percheros, señalización y pulsador de pedido de auxilio con alarma. No incluye artefactos ni barrales.',
   'Los barrales están en «Inodoro y barrales accesibles». Alturas según la normativa de accesibilidad.', 3, 'estimado'),
  ('OF-EQU-202', 'Mesada gastronómica de acero inoxidable', 'ml', '30 EQUIPAMIENTO', 'Mesada con bacha, zócalo y patas, nivelada y conectada al desagüe. No incluye grifería.',
   'Se mide el largo. Para medidas especiales, pedí cotización.', 4, 'estimado'),
  ('OF-EQU-203', 'Campana industrial de acero inoxidable', 'ml', '30 EQUIPAMIENTO', 'Campana de cocina con filtros, colgada y nivelada. No incluye conducto, extractor ni sistema de extinción.',
   'Dimensiones y caudal según el proyecto de ventilación y la normativa del local.', 2.5, 'estimado'),
  ('OF-EQU-204', 'Cambiador de bebés', 'u', '30 EQUIPAMIENTO', 'Cambiador rebatible para baño público, fijado a la pared.',
   'En placa de yeso hace falta refuerzo.', 8, 'estimado'),
  ('OF-EQU-205', 'Secamanos eléctrico', 'u', '30 EQUIPAMIENTO', 'Secador de manos con sensor, fijado y conectado a una boca existente.',
   'Verificá que la línea admita la potencia y la distancia a las piletas.', 7, 'estimado'),
  ('OF-EQU-206', 'Lockers metálicos', 'u', '30 EQUIPAMIENTO', 'Módulo de 12 puertas, armado, nivelado y fijado a la pared.',
   'Se cuenta por módulo de 12 puertas.', 8, 'estimado'),
  ('OF-TER-201', 'Toldo retráctil', 'm²', '32 TERMINACIONES ESPECIALES', 'Toldo de brazos invisibles con lona acrílica, fijado y regulado. No incluye motor.',
   'Se mide ancho por salida. El muro tiene que resistir los brazos. Sobre la vereda, altura y salida según el municipio.', 8, 'estimado'),
  ('OF-TER-202', 'Cortinas roller', 'm²', '32 TERMINACIONES ESPECIALES', 'Cortina roller blackout con cadena, medida, colocada y regulada.',
   'Se mide el paño terminado; las muy chicas cuestan más por m².', 20, 'estimado'),
  ('OF-TER-203', 'Cartel luminoso para frente de local', 'm²', '32 TERMINACIONES ESPECIALES', 'Cartel plano fijado al frente y conectado a una boca existente. No incluye permiso ni andamio.',
   'En CABA y otros municipios necesita permiso de publicidad. Si es saliente o marquesina, requiere cálculo y un profesional responsable.', 4, 'estimado'),
  ('OF-TER-204', 'Señalética interior', 'u', '32 TERMINACIONES ESPECIALES', 'Placa de señalización fijada a pared o puerta.',
   'Se cuenta por placa. La de evacuación está en «Cartelería de evacuación».', 30, 'estimado'),
  ('OF-TER-205', 'Jardín vertical', 'm²', '32 TERMINACIONES ESPECIALES', 'Módulos con plantas naturales, membrana, estructura y riego por goteo. No incluye toma de agua ni mantenimiento.',
   'La pared tiene que estar impermeabilizada y resistir el peso mojado.', 5, 'estimado'),
  ('OF-EXT-201', 'Quincho completo', 'm²', '35 OBRAS EXTERIORES', 'Contrapiso, carpeta, piso de baldosa cerámica, techo de madera con chapa y su parte de iluminación y tomas. No incluye bases, columnas, parrilla, paredes, mesada ni sanitarios.',
   'Se mide la superficie cubierta. Reúne las tareas por separado: no las sumes además de esta.', 2.1714, 'derivado'),
  ('OF-EXT-202', 'Césped sintético', 'm²', '35 OBRAS EXTERIORES', 'Césped de 20 mm pegado sobre base firme y limpia, con uniones y recortes. No incluye la base.',
   'La base tiene que tener pendiente y drenaje.', 30, 'estimado'),
  ('OF-EXT-203', 'Pavimento de hormigón para cochera', 'm²', '35 OBRAS EXTERIORES', 'Losa de hormigón H-21 de 15 cm sobre film, con malla, juntas y terminación peinada. No incluye excavación, base ni bombeo.',
   'Para autos. Para camiones, el espesor y la armadura salen del cálculo.', 12, 'estimado'),
  ('OF-EXT-204', 'Carpeta asfáltica', 'm²', '35 OBRAS EXTERIORES', 'Carpeta en caliente de 5 cm con riego de liga, colocada por empresa, con ayuda de gremio. No incluye base.',
   'En superficies chicas el traslado de equipos pesa mucho. Pedí cotización: el valor es solo una previsión.', 150, 'estimado'),
  ('OF-EXT-205', 'Rampa accesible con baranda', 'm²', '35 OBRAS EXTERIORES', 'Losa de hormigón armado sobre terreno o relleno existente, con terminación antideslizante, encofrado lateral y su parte de baranda con doble pasamanos y zócalo. No incluye relleno ni solado podotáctil.',
   'Pendiente, ancho y descansos según la normativa de accesibilidad. Considera 1,60 ml de baranda por m². Para poco volumen, la hormigonera cobra una carga mínima.', 2.8, 'estimado'),
  ('OF-EXT-206', 'Vado peatonal', 'u', '35 OBRAS EXTERIORES', 'Demoler el cordón y la vereda, hacer el vado de hormigón y colocar solado podotáctil.',
   'Medidas y permiso según el municipio. Considera 3 m² de vado.', 0.7, 'estimado'),
  ('OF-EXT-207', 'Muro perimetral con encadenado', 'ml', '35 OBRAS EXTERIORES', 'Cimiento con encadenado, muro de ladrillo hueco de 18 de 2 m de alto con pilares cada 3 m y viga superior. No incluye excavación ni revoques.',
   'El cimiento depende del suelo y del viento.', 1.1488, 'derivado'),
  ('OF-EXT-208', 'Canal de desagüe con rejilla', 'ml', '35 OBRAS EXTERIORES', 'Canal prefabricado con rejilla para cocheras y patios, asentado en hormigón y conectado. No incluye rotura de piso ni la cañería de salida.',
   'En cocheras, la rejilla tiene que ser para tránsito de autos.', 10, 'estimado'),
  ('OF-EXT-209', 'Solárium con loseta atérmica', 'm²', '35 OBRAS EXTERIORES', 'Contrapiso armado y loseta atérmica de 50 x 50 pegada y tomada. No incluye el borde de la pileta.',
   'Pendiente hacia afuera de la pileta y juntas de dilatación cada 3 o 4 m.', 11.25, 'derivado'),
  ('OF-EXT-210', 'Reparación y revestimiento de pileta', 'm²', '35 OBRAS EXTERIORES', 'Picar partes flojas, reparar, impermeabilizar y revestir con venecita. No incluye vaciado, cañerías ni bomba.',
   'Se mide fondo y paredes. Pastina apta para inmersión. Si hay grietas activas, primero lo ve un calculista.', 6, 'derivado'),
  ('OF-DOC-201', 'Dirección de obra (por mes)', 'u', '38 DOCUMENTOS CONFORME A OBRA', 'Un mes de dirección de obra a cargo de un profesional matriculado. No incluye proyecto ni trámites.',
   'Se cuenta por mes. El honorario se acuerda según la escala, la complejidad y la frecuencia de visitas.', 1, 'estimado'),
  ('OF-DOC-202', 'Coordinación de gremios (por mes)', 'u', '38 DOCUMENTOS CONFORME A OBRA', 'Un mes de coordinación de contratistas, entregas y calidad en obra.',
   'Se cuenta por mes. No reemplaza a la dirección de obra.', 1, 'estimado'),
  ('OF-DOC-203', 'Informe técnico de patologías', 'u', '38 DOCUMENTOS CONFORME A OBRA', 'Relevamiento, fotos, diagnóstico y recomendaciones de un inmueble o sector, firmado. No incluye ensayos ni trámites.',
   'Para el informe de fachada de la Ley 6116 de CABA usá «Relevamiento e informe técnico».', 1, 'estimado'),
  ('OF-DOC-204', 'Mensura', 'u', '38 DOCUMENTOS CONFORME A OBRA', 'Mensura de un lote urbano con plano registrado, a cargo de un agrimensor.',
   'Los aranceles y plazos cambian según la jurisdicción. Pedí cotización: el valor es solo una previsión.', 1, 'estimado');

CREATE TEMP TABLE _of_ocultos (code text) ON COMMIT DROP;
INSERT INTO _of_ocultos VALUES ('OF-DOC-201'), ('OF-DOC-202'), ('OF-DOC-203'), ('OF-LE-S10'), ('OF-LE-S11'), ('OF-LE-S12');

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-PRE-201', 'OF-MO-OF', 1), ('OF-PRE-201', 'OF-MO-AY', 1), ('OF-PRE-201', 'OF-S-SIL', 0.004),
  ('OF-PRE-202', 'OF-MO-OF', 1), ('OF-PRE-202', 'OF-MO-AY', 1), ('OF-PRE-202', 'OF-LE-M01', 1.1),
  ('OF-PRE-203', 'OF-MO-AY', 2), ('OF-PRE-203', 'OF-LE-S01', 1), ('OF-PRE-203', 'OF-LE-S02', 0.1667),
  ('OF-PRE-204', 'OF-MO-OF', 1), ('OF-PRE-204', 'OF-MO-AY', 1), ('OF-PRE-204', 'OF-LE-S03', 1),
  ('OF-PRE-205', 'OF-MO-OF', 1), ('OF-PRE-205', 'OF-MO-AY', 1), ('OF-PRE-205', 'OF-LE-M02', 1),
  ('OF-PRE-206', 'OF-MO-AY', 1), ('OF-PRE-206', 'OF-LE-S04', 1),
  ('OF-PRE-207', 'OF-MO-OF', 1), ('OF-PRE-207', 'OF-MO-AY', 1), ('OF-PRE-207', 'OF-M-MRE', 4), ('OF-PRE-207', 'OF-LE-S05', 0.2),
  ('OF-ABE-201', 'OF-MO-OF', 1), ('OF-ABE-201', 'OF-MO-AY', 1), ('OF-ABE-201', 'OF-GR-VID', 0.5), ('OF-ABE-201', 'OF-M-FIJ', 4), ('OF-ABE-201', 'OF-M-SEL', 0.5), ('OF-ABE-201', 'OF-LE-M03', 1), ('OF-ABE-201', 'OF-LE-M32', 1.05),
  ('OF-ABE-202', 'OF-MO-OF', 1), ('OF-ABE-202', 'OF-MO-AY', 1), ('OF-ABE-202', 'OF-LE-S06', 1),
  ('OF-ABE-203', 'OF-MO-OF', 1), ('OF-ABE-203', 'OF-MO-AY', 1), ('OF-ABE-203', 'OF-M-FIJ', 5), ('OF-ABE-203', 'OF-M-SEL', 0.5), ('OF-ABE-203', 'OF-LE-M04', 1),
  ('OF-ABE-204', 'OF-MO-OF', 1), ('OF-ABE-204', 'OF-MO-AY', 1), ('OF-ABE-204', 'OF-GR-ELE', 0.5), ('OF-ABE-204', 'OF-M-FIJ', 20), ('OF-ABE-204', 'OF-M-SEL', 2), ('OF-ABE-204', 'OF-LE-M05', 1),
  ('OF-ABE-205', 'OF-MO-OF', 1), ('OF-ABE-205', 'OF-MO-AY', 1), ('OF-ABE-205', 'OF-M-FIJ', 4), ('OF-ABE-205', 'OF-M-SEL', 0.4), ('OF-ABE-205', 'OF-LE-M06', 1),
  ('OF-ABE-206', 'OF-MO-OF', 1), ('OF-ABE-206', 'OF-MO-AY', 1), ('OF-ABE-206', 'OF-M-FIJ', 8), ('OF-ABE-206', 'OF-M-SEL', 0.5), ('OF-ABE-206', 'OF-LE-M07', 1),
  ('OF-ABE-207', 'OF-MO-OF', 1), ('OF-ABE-207', 'OF-MO-AY', 1), ('OF-ABE-207', 'OF-M-FIJ', 8), ('OF-ABE-207', 'OF-M-SEL', 1),
  ('OF-CMA-201', 'OF-GR-CAR', 1), ('OF-CMA-201', 'OF-GR-AYU', 1), ('OF-CMA-201', 'OF-M-HPP', 1), ('OF-CMA-201', 'OF-M-FIJ', 8), ('OF-CMA-201', 'OF-LE-M08', 1), ('OF-CMA-201', 'OF-LE-M37', 1),
  ('OF-CMA-202', 'OF-GR-CAR', 1), ('OF-CMA-202', 'OF-GR-AYU', 0.5), ('OF-CMA-202', 'OF-M-FIJ', 8), ('OF-CMA-202', 'OF-LE-M09', 1),
  ('OF-CMA-203', 'OF-GR-CAR', 1), ('OF-CMA-203', 'OF-M-FIJ', 10), ('OF-CMA-203', 'OF-LE-M10', 1),
  ('OF-CMA-204', 'OF-GR-CAR', 1), ('OF-CMA-204', 'OF-GR-PIN', 0.7), ('OF-CMA-204', 'OF-M-LIJ', 8), ('OF-CMA-204', 'OF-M-ESM', 1), ('OF-CMA-204', 'OF-M-REM', 1), ('OF-CMA-204', 'OF-LE-M36', 1),
  ('OF-HER-201', 'OF-GR-HER', 1), ('OF-HER-201', 'OF-GR-AYU', 1), ('OF-HER-201', 'OF-GR-PIN', 0.3), ('OF-HER-201', 'OF-M-ANT', 0.1), ('OF-HER-201', 'OF-M-ESM', 0.15), ('OF-HER-201', 'OF-LE-M11', 1), ('OF-HER-201', 'OF-LE-M33', 2),
  ('OF-HER-202', 'OF-MO-OF', 1), ('OF-HER-202', 'OF-MO-AY', 1), ('OF-HER-202', 'OF-LE-S07', 1),
  ('OF-HER-203', 'OF-MO-OF', 1), ('OF-HER-203', 'OF-MO-AY', 1), ('OF-HER-203', 'OF-LE-S08', 1),
  ('OF-HER-204', 'OF-MO-OF', 1), ('OF-HER-204', 'OF-MO-AY', 1), ('OF-HER-204', 'OF-M-CEM', 5), ('OF-HER-204', 'OF-M-ARG', 0.012), ('OF-HER-204', 'OF-M-PIE', 0.016), ('OF-HER-204', 'OF-LE-M12', 1),
  ('OF-HER-205', 'OF-GR-HER', 1), ('OF-HER-205', 'OF-GR-AYU', 1), ('OF-HER-205', 'OF-IN-M50', 3), ('OF-HER-205', 'OF-LE-M13', 1.03),
  ('OF-HER-206', 'OF-GR-HER', 1), ('OF-HER-206', 'OF-GR-AYU', 1), ('OF-HER-206', 'OF-M-FIJ', 6), ('OF-HER-206', 'OF-M-CEM', 2), ('OF-HER-206', 'OF-M-ARG', 0.005), ('OF-HER-206', 'OF-LE-M14', 1),
  ('OF-HER-207', 'OF-GR-HER', 1), ('OF-HER-207', 'OF-GR-AYU', 1), ('OF-HER-207', 'OF-LE-M15', 1), ('OF-HER-207', 'OF-LE-M33', 4),
  ('OF-EQU-201', 'OF-MO-OF', 1), ('OF-EQU-201', 'OF-GR-ELE', 0.4), ('OF-EQU-201', 'OF-M-C15', 20), ('OF-EQU-201', 'OF-M-COR', 8), ('OF-EQU-201', 'OF-M-FIJ', 12), ('OF-EQU-201', 'OF-LE-M16', 1), ('OF-EQU-201', 'OF-LE-M17', 1),
  ('OF-EQU-202', 'OF-MO-OF', 1), ('OF-EQU-202', 'OF-MO-AY', 1), ('OF-EQU-202', 'OF-GR-SAN', 0.3), ('OF-EQU-202', 'OF-M-SIF', 0.5), ('OF-EQU-202', 'OF-M-SEL', 0.2), ('OF-EQU-202', 'OF-LE-M18', 1),
  ('OF-EQU-203', 'OF-GR-HER', 1), ('OF-EQU-203', 'OF-GR-AYU', 1), ('OF-EQU-203', 'OF-M-SEL', 0.5), ('OF-EQU-203', 'OF-LE-M19', 1), ('OF-EQU-203', 'OF-LE-M34', 4),
  ('OF-EQU-204', 'OF-MO-OF', 1), ('OF-EQU-204', 'OF-M-FIJ', 8), ('OF-EQU-204', 'OF-LE-M20', 1),
  ('OF-EQU-205', 'OF-GR-ELE', 1), ('OF-EQU-205', 'OF-M-FIJ', 4), ('OF-EQU-205', 'OF-LE-M21', 1),
  ('OF-EQU-206', 'OF-MO-OF', 1), ('OF-EQU-206', 'OF-MO-AY', 1), ('OF-EQU-206', 'OF-M-FIJ', 4), ('OF-EQU-206', 'OF-LE-M22', 1),
  ('OF-TER-201', 'OF-MO-OF', 1), ('OF-TER-201', 'OF-MO-AY', 1), ('OF-TER-201', 'OF-LE-M23', 1), ('OF-TER-201', 'OF-LE-M33', 1),
  ('OF-TER-202', 'OF-MO-OF', 1), ('OF-TER-202', 'OF-M-FIJ', 2), ('OF-TER-202', 'OF-LE-M24', 1),
  ('OF-TER-203', 'OF-MO-OF', 1), ('OF-TER-203', 'OF-MO-AY', 1), ('OF-TER-203', 'OF-GR-ELE', 0.3), ('OF-TER-203', 'OF-M-SEL', 0.2), ('OF-TER-203', 'OF-LE-M25', 1), ('OF-TER-203', 'OF-LE-M33', 2),
  ('OF-TER-204', 'OF-MO-OF', 1), ('OF-TER-204', 'OF-M-FIJ', 2), ('OF-TER-204', 'OF-LE-M26', 1),
  ('OF-TER-205', 'OF-MO-OF', 1), ('OF-TER-205', 'OF-MO-AY', 1), ('OF-TER-205', 'OF-M-FIJ', 8), ('OF-TER-205', 'OF-OG-M17', 1.1), ('OF-TER-205', 'OF-LE-M27', 1), ('OF-TER-205', 'OF-LE-M28', 1),
  ('OF-EXT-201', 'OF-MO-AY', 1), ('OF-EXT-201', 'OF-MO-OE', 0.3084), ('OF-EXT-201', 'OF-MO-OF', 0.7404), ('OF-EXT-201', 'OF-GR-TEC', 0.0133), ('OF-EXT-201', 'OF-M-CLA', 0.297), ('OF-EXT-201', 'OF-M-ANC', 0.44), ('OF-EXT-201', 'OF-M-T26', 1.98), ('OF-EXT-201', 'OF-M-MAC', 1.188), ('OF-EXT-201', 'OF-M-IMG', 0.33), ('OF-EXT-201', 'OF-M-TYV', 1.21), ('OF-EXT-201', 'OF-M-CIP', 0.011), ('OF-EXT-201', 'OF-M-CHP', 1.232), ('OF-EXT-201', 'OF-M-CLV', 2.75), ('OF-EXT-201', 'OF-M-TAU', 6.6), ('OF-EXT-201', 'OF-M-PIE', 0.12), ('OF-EXT-201', 'OF-M-ARG', 0.1142), ('OF-EXT-201', 'OF-M-CEM', 40.3), ('OF-EXT-201', 'OF-M-MSI', 1.1), ('OF-EXT-201', 'OF-M-HID', 0.198), ('OF-EXT-201', 'OF-RT-M07', 1), ('OF-EXT-201', 'OF-M-ADC', 6), ('OF-EXT-201', 'OF-M-ARF', 0.003), ('OF-EXT-201', 'OF-M-CJR', 0.16), ('OF-EXT-201', 'OF-M-C15', 1.28), ('OF-EXT-201', 'OF-M-COR', 1.04), ('OF-EXT-201', 'OF-M-CJO', 0.08), ('OF-EXT-201', 'OF-M-MOD', 0.16), ('OF-EXT-201', 'OF-M-C25', 1.12),
  ('OF-EXT-202', 'OF-MO-OF', 1), ('OF-EXT-202', 'OF-MO-AY', 1), ('OF-EXT-202', 'OF-LE-M29', 1.08), ('OF-EXT-202', 'OF-LE-M30', 1),
  ('OF-EXT-203', 'OF-MO-OF', 1), ('OF-EXT-203', 'OF-MO-AY', 2), ('OF-EXT-203', 'OF-M-H21', 0.158), ('OF-EXT-203', 'OF-M-MSI', 1.1), ('OF-EXT-203', 'OF-E-REG', 0.0833), ('OF-EXT-203', 'OF-M-SJU', 0.15), ('OF-EXT-203', 'OF-M-POL', 1.1),
  ('OF-EXT-204', 'OF-MO-AY', 1), ('OF-EXT-204', 'OF-LE-S09', 1),
  ('OF-EXT-205', 'OF-MO-OF', 1), ('OF-EXT-205', 'OF-MO-AY', 1), ('OF-EXT-205', 'OF-GR-HER', 0.8), ('OF-EXT-205', 'OF-GR-AYU', 0.8), ('OF-EXT-205', 'OF-M-H21', 0.16), ('OF-EXT-205', 'OF-M-MSI', 1.1), ('OF-EXT-205', 'OF-M-FEN', 0.1), ('OF-EXT-205', 'OF-M-ELE', 0.08), ('OF-EXT-205', 'OF-LE-M35', 1.6), ('OF-EXT-205', 'OF-LE-M33', 3.2),
  ('OF-EXT-206', 'OF-MO-OF', 1), ('OF-EXT-206', 'OF-MO-AY', 2), ('OF-EXT-206', 'OF-M-CEM', 140), ('OF-EXT-206', 'OF-M-ARG', 0.26), ('OF-EXT-206', 'OF-M-PIE', 0.26), ('OF-EXT-206', 'OF-M-MSI', 3.3), ('OF-EXT-206', 'OF-RT-M16', 1), ('OF-EXT-206', 'OF-M-ADP', 5), ('OF-EXT-206', 'OF-S-VOL', 0.15),
  ('OF-EXT-207', 'OF-MO-OF', 0.7631), ('OF-EXT-207', 'OF-MO-AY', 1), ('OF-EXT-207', 'OF-MO-OE', 0.0193), ('OF-EXT-207', 'OF-M-PIE', 0.168), ('OF-EXT-207', 'OF-M-ARG', 0.216), ('OF-EXT-207', 'OF-M-PBO', 0.1575), ('OF-EXT-207', 'OF-M-CEM', 44.38), ('OF-EXT-207', 'OF-M-ALA', 0.129), ('OF-EXT-207', 'OF-M-FEN', 0.2683), ('OF-EXT-207', 'OF-M-TIR', 0.3567), ('OF-EXT-207', 'OF-M-H21', 0.0994), ('OF-EXT-207', 'OF-M-ACE', 8.57), ('OF-EXT-207', 'OF-M-CLA', 0.054), ('OF-EXT-207', 'OF-M-LH18', 32.6), ('OF-EXT-207', 'OF-M-CAB', 12.5), ('OF-EXT-207', 'OF-M-LC', 42), ('OF-EXT-207', 'OF-M-CAL', 4.06), ('OF-EXT-207', 'OF-E-VIB', 0.006), ('OF-EXT-207', 'OF-M-SEP', 1.6), ('OF-EXT-207', 'OF-M-DES', 0.04),
  ('OF-EXT-208', 'OF-MO-OF', 1), ('OF-EXT-208', 'OF-MO-AY', 1), ('OF-EXT-208', 'OF-M-CEM', 15), ('OF-EXT-208', 'OF-M-ARG', 0.035), ('OF-EXT-208', 'OF-M-PIE', 0.045), ('OF-EXT-208', 'OF-M-APV', 0.3), ('OF-EXT-208', 'OF-LE-M31', 1.02),
  ('OF-EXT-209', 'OF-MO-OF', 0.5625), ('OF-EXT-209', 'OF-MO-AY', 1), ('OF-EXT-209', 'OF-GR-COL', 0.875), ('OF-EXT-209', 'OF-GR-AYU', 0.4375), ('OF-EXT-209', 'OF-M-PIE', 0.12), ('OF-EXT-209', 'OF-M-ARG', 0.09), ('OF-EXT-209', 'OF-M-CEM', 30), ('OF-EXT-209', 'OF-M-MSI', 1.1), ('OF-EXT-209', 'OF-M-ADP', 8), ('OF-EXT-209', 'OF-M-PAS', 1.5), ('OF-EXT-209', 'OF-RT-M09', 1.08),
  ('OF-EXT-210', 'OF-MO-OF', 0.2886), ('OF-EXT-210', 'OF-MO-AY', 0.2886), ('OF-EXT-210', 'OF-GR-TEC', 0.2182), ('OF-EXT-210', 'OF-GR-COL', 1), ('OF-EXT-210', 'OF-GR-AYU', 0.3333), ('OF-EXT-210', 'OF-M-BOL', 0.3), ('OF-EXT-210', 'OF-M-ARG', 0.0063), ('OF-EXT-210', 'OF-M-CEM', 2.5), ('OF-EXT-210', 'OF-M-MFV', 0.3), ('OF-EXT-210', 'OF-M-ICB', 3.5), ('OF-EXT-210', 'OF-M-ADP', 4), ('OF-EXT-210', 'OF-M-PAS', 1.5), ('OF-EXT-210', 'OF-M-VEC', 1.1),
  ('OF-DOC-201', 'OF-LE-S10', 1),
  ('OF-DOC-202', 'OF-LE-S11', 1),
  ('OF-DOC-203', 'OF-LE-S12', 1),
  ('OF-DOC-204', 'OF-LE-S13', 1);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Locales y edificios: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
    RETURN;
  END IF;

  UPDATE public.resources r SET name = s.name, unit = s.unit, type = s.type, base_cost = s.cost,
         pricing_notes = s.notes, commercial_unit = s.unit, conversion_factor = 1, is_active = s.code NOT IN (SELECT code FROM _of_ocultos)
    FROM _of_res s WHERE r.catalog_id = v_cat AND r.code = s.code;
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, s.code, s.name, s.unit, s.type, s.cost, s.notes, s.unit, 1, s.code NOT IN (SELECT code FROM _of_ocultos)
    FROM _of_res s
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = s.code);

  SELECT string_agg(DISTINCT y.res_code, ', ') INTO v_miss FROM _of_yields y
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = y.res_code);
  IF v_miss IS NOT NULL THEN
    RAISE EXCEPTION 'Locales y edificios: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0,
              '["base-maestra","locales-edificios"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-locales-edificios', 'rendimiento', t.basis), t.code NOT IN (SELECT code FROM _of_ocultos))
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.master_tasks SET
        name = t.name, unit = t.unit, category = t.category, description = t.description,
        specifications = t.specifications, daily_yield = t.daily_yield, is_active = t.code NOT IN (SELECT code FROM _of_ocultos), updated_at = now()
      WHERE id = v_id;
    END IF;
    DELETE FROM public.catalog_task_yields WHERE master_task_id = v_id;
    INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
    SELECT v_id, r.id, y.qty FROM _of_yields y
      JOIN public.resources r ON r.catalog_id = v_cat AND r.code = y.res_code
     WHERE y.task_code = t.code;
  END LOOP;
END $$;

COMMIT;
