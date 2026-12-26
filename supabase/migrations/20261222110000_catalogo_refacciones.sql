-- =============================================================================
-- Catálogo ObraFlow, tanda 2: refacciones y terminaciones (organization_id IS NULL)
--
--   · 25 insumos OF-RT-... La fuente de cada precio queda en resources.pricing_notes; los que
--     dicen «Estimado» no tienen fuente comercial y hay que verificarlos.
--   · 63 APU: demoliciones (11), revoques (6), contrapisos (3), carpetas (3), pisos (12),
--     cielorrasos (4), revestimientos (5), cubiertas (12) y pintura (7).
--
-- source_metadata.rendimiento: «derivado» = sale de APU que ya estaban en el catálogo;
-- «estimado» = criterio de ObraFlow, a validar en obra.
--
-- Requiere 20261222100000_catalogo_obra_gruesa. Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261222110000_revertir_catalogo_refacciones.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_res (code text, name text, unit text, type text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_res VALUES
  ('OF-RT-M01', 'Arcilla expandida, bolsa de 28 kg (unos 50 l)', 'u', 'MATERIAL', 10300, 'Diciembre 2026: Easy, $ 10.300 la bolsa; el volumen por bolsa es una estimación según su densidad'),
  ('OF-RT-M02', 'Adhesivo para parquet', 'kg', 'MATERIAL', 9500, 'Mercado Libre Argentina, consultado en diciembre de 2026: Fortex P-60 de 1 kg, $ 9.500'),
  ('OF-RT-M03', 'Piso de goma en rollo de 3 mm', 'm²', 'MATERIAL', 17133, 'Mercado Libre Argentina, consultado en diciembre de 2026: Odranid $ 17.133 (otras de $ 15.461 a $ 16.527)'),
  ('OF-RT-M04', 'Alfombra bouclé de alto tránsito', 'm²', 'MATERIAL', 30000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M05', 'Piso técnico elevado: panel 60x60 con pedestales y travesaños', 'm²', 'MATERIAL', 160000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M06', 'Mosaico calcáreo 20x20', 'm²', 'MATERIAL', 32900, 'Mercado Libre Argentina, consultado en diciembre de 2026: liso en varios colores, $ 32.900 (Easy, Lanik, $ 25.995)'),
  ('OF-RT-M07', 'Baldosa cerámica colonial roja 20x20', 'm²', 'MATERIAL', 34483, 'Mercado Libre Argentina, consultado en diciembre de 2026: $ 33.155 a $ 37.273'),
  ('OF-RT-M08', 'Baldosón de cemento 40x40', 'm²', 'MATERIAL', 17499, 'Mercado Libre Argentina, consultado en diciembre de 2026: MosaicosAndes $ 17.499 (otras de $ 16.500 a $ 19.249)'),
  ('OF-RT-M09', 'Loseta atérmica 50x50', 'm²', 'MATERIAL', 38000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M10', 'Pedestal regulable para losetas', 'u', 'MATERIAL', 9000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M11', 'Azulejo tipo subway 7,5x15', 'm²', 'MATERIAL', 33083, 'Mercado Libre Argentina, consultado en diciembre de 2026: $ 31.747 a $ 33.638 (Easy $ 33.146 con descuento)'),
  ('OF-RT-M12', 'Piedra natural para revestir (murete San Luis)', 'm²', 'MATERIAL', 35000, 'Mercado Libre Argentina, consultado en diciembre de 2026: $ 27.770 y $ 35.000'),
  ('OF-RT-M13', 'Panel compuesto de aluminio de 4 mm', 'm²', 'MATERIAL', 130000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M14', 'Membrana asfáltica con geotextil transitable 4 mm', 'm²', 'MATERIAL', 13000, 'Diciembre 2026: mediana del rollo de 10 m²: Easy $ 107.200; Mercado Libre $ 129.300, $ 129.999, $ 148.192 y $ 170.000'),
  ('OF-RT-M15', 'Epoxi autonivelante para pisos', 'kg', 'MATERIAL', 25000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M16', 'Baldosa podotáctil', 'm²', 'MATERIAL', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M17', 'Nariz de escalón de aluminio', 'ml', 'MATERIAL', 15412, 'Mercado Libre Argentina, consultado en diciembre de 2026: Atrim $ 15.412 por metro'),
  ('OF-RT-M18', 'Pintura bloqueadora de humedad', 'l', 'MATERIAL', 33000, 'Mercado Libre Argentina, consultado en diciembre de 2026: Recublock de 1 l, $ 33.000; en envase de 4 l sale menos por litro'),
  ('OF-RT-M19', 'Barniz protector antigrafiti', 'l', 'MATERIAL', 45000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M20', 'Placa cementicia de 15 mm para piso', 'm²', 'MATERIAL', 52000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-M21', 'Plantas tapizantes para cubierta verde', 'm²', 'MATERIAL', 35000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-S01', 'Hormigón celular elaborado y bombeado', 'm³', 'SUBCONTRACT', 160000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-S02', 'Perforación con mecha copa diamantada (empresa, por perforación)', 'u', 'SUBCONTRACT', 90000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-RT-S03', 'Membrana de PVC o TPO colocada', 'm²', 'SUBCONTRACT', 62500, 'servidos.ar, julio de 2026: $ 47.000 a $ 78.000 por m²; se toma el valor medio'),
  ('OF-RT-S04', 'Alquiler de llana mecánica (por día)', 'u', 'SUBCONTRACT', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor');

CREATE TEMP TABLE _of_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric, basis text) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-DEM-201', 'Demolición de tabique de ladrillo hueco', 'm²', '01 DEMOLICIONES', 'Tirar un tabique de ladrillo hueco de 8 o 12 cm con sus revoques y embolsar. No incluye bajada de escombros ni volquete.',
   'Solo tabiques no portantes: verificalo antes. Cortar la electricidad, el gas y el agua que pasen por adentro. Se mide una cara, sin descontar puertas chicas.', 12, 'estimado'),
  ('OF-DEM-202', 'Demolición de tabique de placa de yeso', 'm²', '01 DEMOLICIONES', 'Desarmar placas y perfiles de un tabique en seco y embolsar. No incluye bajada de escombros ni volquete.',
   'Se mide una cara. Cortar antes la electricidad que pase por adentro.', 35, 'estimado'),
  ('OF-DEM-203', 'Demolición de escalera de hormigón', 'u', '01 DEMOLICIONES', 'Demoler una escalera recta de un tramo, de hasta 1 m de ancho, con apuntalamiento de la losa de apoyo. No incluye embolsado, bajada de escombros ni volquete.',
   'Considera 1,3 m³ de hormigón armado. Necesita intervención del calculista.', 0.6, 'estimado'),
  ('OF-DEM-204', 'Retiro de azulejos con recuperación de revoque', 'm²', '01 DEMOLICIONES', 'Sacar los azulejos y rehacer el revoque grueso dañado, para volver a revestir. No incluye bajada de escombros ni volquete.',
   'Reúne «Picado de revestimiento de paredes» y «Reparación de revoque grueso»: no las sumes además de esta.', 6.2376, 'derivado'),
  ('OF-DEM-205', 'Retiro de piso de madera o flotante', 'm²', '01 DEMOLICIONES', 'Levantar piso flotante, parquet o entablonado con sus zócalos y embolsar. No incluye bajada de escombros ni volquete.',
   'Si hay brea o adhesivo pegado a la carpeta, su remoción va aparte.', 30, 'estimado'),
  ('OF-DEM-206', 'Retiro de alfombra o piso vinílico', 'm²', '01 DEMOLICIONES', 'Levantar alfombra o vinílico pegado y rasquetear el adhesivo. No incluye bajada de escombros ni volquete.',
   'Los vinílicos y los adhesivos negros muy viejos pueden tener amianto: ante la duda, no lijar y consultar a una empresa habilitada.', 30, 'estimado'),
  ('OF-DEM-207', 'Retiro de tejas con recuperación', 'm²', '01 DEMOLICIONES', 'Desmontar las tejas, limpiarlas y acopiarlas para volver a usarlas. No incluye clavaderas, aislación ni bajada de escombros.',
   'Se mide la superficie inclinada del techo. Trabajo en altura: prever protecciones.', 18, 'estimado'),
  ('OF-DEM-208', 'Retiro de inodoro, bidet y lavatorio', 'u', '01 DEMOLICIONES', 'Desconectar y sacar los tres artefactos del baño y taponar las salidas. No incluye bañera ni retiro de cañerías.',
   'Se cuenta un juego por baño.', 4, 'estimado'),
  ('OF-DEM-209', 'Retiro de tanque de reserva', 'u', '01 DEMOLICIONES', 'Vaciar, desconectar, trozar si hace falta y bajar un tanque de hasta 1.000 l. No incluye base ni colector.',
   'Los tanques de fibrocemento los retira una empresa habilitada. Prever protecciones y cómo se baja.', 3, 'estimado'),
  ('OF-DEM-210', 'Perforación con mecha copa en hormigón', 'u', '01 DEMOLICIONES', 'Pase de hasta 110 mm de diámetro en losa o tabique de hasta 20 cm, hecho por empresa con corona diamantada, con ayuda de gremio.',
   'Todo pase en la estructura lo autoriza el calculista; hay que ubicar las armaduras antes. Pedí cotización: las empresas suelen cobrar un mínimo por visita.', 8, 'estimado'),
  ('OF-DEM-211', 'Corte con disco diamantado', 'ml', '01 DEMOLICIONES', 'Corte recto con amoladora o sierra de disco en contrapiso, carpeta o mampostería, de hasta 7 cm de profundidad.',
   'Para cortes más profundos o en hormigón armado, pedí cotización a una empresa.', 40, 'estimado'),
  ('OF-REV-201', 'Azotado cementicio de adherencia', 'm²', '08 REVOQUES', 'Salpicado de mortero de cemento sobre hormigón o ladrillo liso, para que agarre el revoque.',
   'Espesor de unos 5 mm, mortero 1:3.', 60, 'estimado'),
  ('OF-REV-202', 'Revoque completo exterior a la cal', 'm²', '08 REVOQUES', 'Azotado hidrófugo, revoque grueso y fino a la cal en una sola tarea. No incluye andamio ni pintura.',
   'Reúne las tres capas: no las sumes además de esta.', 6.4286, 'derivado'),
  ('OF-REV-203', 'Revoque completo interior a la cal', 'm²', '08 REVOQUES', 'Revoque grueso y fino a la cal en una sola tarea. No incluye pintura.',
   'Reúne las dos capas: no las sumes además de esta.', 8.1818, 'derivado'),
  ('OF-REV-204', 'Revoque grueso reforzado con malla', 'm²', '08 REVOQUES', 'Revoque grueso con malla de fibra de vidrio embebida, para paredes con fisuras o encuentros de materiales distintos.',
   'La malla se solapa 10 cm. El fino va aparte.', 12, 'estimado'),
  ('OF-REV-205', 'Reparación de humedad de cimientos en muro', 'm²', '08 REVOQUES', 'Picar el revoque hasta el ladrillo, azotado hidrófugo, revoque grueso hidrófugo y fino. No incluye bajada de escombros ni volquete.',
   'No corta el ascenso de humedad: combinala con «Barrera química contra humedad ascendente». Lo usual es llegar a 1 m de altura.', 4.5627, 'derivado'),
  ('OF-REV-206', 'Buñas en revoque', 'ml', '08 REVOQUES', 'Marcar la buña en el revoque fresco con regla y perfilar los bordes.',
   'Se mide el largo de la buña. El revoque va aparte.', 40, 'estimado'),
  ('OF-CON-201', 'Contrapiso de arcilla expandida', 'm²', '09 CONTRAPISOS', 'Contrapiso liviano de arcilla expandida ligada con lechada de cemento, de 10 cm.',
   'Para losas donde importa el peso. Lleva carpeta encima.', 18, 'estimado'),
  ('OF-CON-202', 'Contrapiso de hormigón celular', 'm²', '09 CONTRAPISOS', 'Contrapiso liviano de hormigón celular de 10 cm, elaborado y bombeado por empresa, con ayuda de gremio.',
   'Conviene en superficies grandes: las empresas piden un volumen mínimo. Lleva carpeta encima.', 60, 'estimado'),
  ('OF-CON-203', 'Relleno liviano en baños bajo nivel', 'm³', '09 CONTRAPISOS', 'Relleno con perlas de poliestireno y cemento entre la losa baja y el contrapiso, tapando las cañerías ya probadas.',
   'Se mide el volumen a rellenar. No incluye cañerías ni impermeabilización.', 2, 'derivado'),
  ('OF-CAR-201', 'Carpeta reforzada con malla', 'm²', '10 CARPETAS', 'Carpeta de cemento de 4 cm con malla electrosoldada, para tránsito pesado o bases con riesgo de fisura.',
   'Prever juntas cada 3 o 4 m.', 14.5, 'derivado'),
  ('OF-CAR-202', 'Llaneado mecánico con endurecedor sobre hormigón fresco', 'm²', '10 CARPETAS', 'Espolvorear endurecedor y alisar con llana mecánica el hormigón recién colado, con curador. No incluye el hormigón ni el corte de juntas.',
   'Considera 4 kg de endurecedor por m².', 100, 'estimado'),
  ('OF-CAR-203', 'Base seca de placa cementicia para piso', 'm²', '10 CARPETAS', 'Placa cementicia de 15 mm atornillada sobre entramado o piso existente, con juntas selladas, lista para revestir.',
   'La separación de apoyos la fija el fabricante de la placa.', 20, 'estimado'),
  ('OF-PIS-201', 'Piso de parquet pegado', 'm²', '11 PISOS', 'Parquet o tabla corta pegada sobre carpeta seca y nivelada. No incluye pulido ni plastificado.',
   'La carpeta tiene que estar seca: medir la humedad antes de pegar.', 12, 'estimado'),
  ('OF-PIS-202', 'Piso de goma en rollo', 'm²', '11 PISOS', 'Goma de 3 mm pegada sobre carpeta lisa. No incluye zócalos.',
   'Usá el adhesivo que indique el fabricante. Las baldosas de goma de primera marca cuestan varias veces más que el rollo: cambiá el precio si es el caso.', 25.7143, 'derivado'),
  ('OF-PIS-203', 'Alfombra en rollo o modular', 'm²', '11 PISOS', 'Alfombra bouclé pegada sobre carpeta lisa. No incluye zócalos ni bajo alfombra.',
   'Considera 8 % de recortes.', 30, 'estimado'),
  ('OF-PIS-204', 'Piso elevado técnico', 'm²', '11 PISOS', 'Paneles de 60 x 60 sobre pedestales regulables, para pasar instalaciones por debajo. No incluye la terminación ni las cajas de piso.',
   'Altura de hasta 30 cm. Definí la carga y pedí cotización.', 20, 'estimado'),
  ('OF-PIS-205', 'Piso de mosaico calcáreo', 'm²', '11 PISOS', 'Mosaico de 20 x 20 colocado con mezcla, empastinado y sellado.',
   'Los diseños con guarda o color cuestan más: cambiá el precio del mosaico.', 10, 'derivado'),
  ('OF-PIS-206', 'Piso de mármol o granito en placas', 'm²', '11 PISOS', 'Placas cortadas a medida, pegadas y con la junta tomada. No incluye pulido en obra.',
   'El precio cambia mucho según la piedra: pedí cotización a la marmolería.', 6, 'estimado'),
  ('OF-PIS-207', 'Piso de baldosa cerámica colonial', 'm²', '11 PISOS', 'Baldosa roja de 20 x 20 colocada con adhesivo y junta ancha de mortero, para patios y terrazas. No incluye curado ni sellado.',
   'Pendiente mínima hacia el desagüe de 1 a 1,5 %.', 11, 'estimado'),
  ('OF-PIS-208', 'Baldosones de cemento sobre césped', 'm²', '11 PISOS', 'Baldosones de 40 x 40 apoyados en cama de arena, con juntas de unos 6 cm de césped. No incluye tierra ni semilla.',
   'Se mide la superficie total con juntas: el baldosón cubre un 75 %.', 14, 'estimado'),
  ('OF-PIS-209', 'Piso epoxi autonivelante', 'm²', '11 PISOS', 'Lijado, imprimación y capa epoxi de 2 mm sobre carpeta u hormigón firme. No incluye reparación de la base.',
   'La base tiene que estar seca y con barrera de humedad.', 25, 'estimado'),
  ('OF-PIS-210', 'Reparación de piso con reposición de piezas', 'm²', '11 PISOS', 'Sacar las piezas rotas, limpiar la base y colocar las nuevas. No incluye las piezas.',
   'Para arreglos chicos y salteados. Las piezas iguales a las existentes las consigue el cliente o se cargan aparte.', 5, 'estimado'),
  ('OF-PIS-211', 'Piso podotáctil', 'm²', '11 PISOS', 'Baldosas de guía o de alerta para personas con discapacidad visual, pegadas sobre base firme.',
   'La ubicación y el tipo de baldosa los fija la normativa de accesibilidad.', 10, 'estimado'),
  ('OF-PIS-212', 'Nariz de escalón antideslizante', 'ml', '11 PISOS', 'Perfil de aluminio fijado al borde del escalón.',
   'Se mide el ancho de cada escalón.', 25, 'estimado'),
  ('OF-CIE-201', 'Garganta para luz difusa en placa de yeso', 'ml', '13 CIELORRASOS', 'Garganta perimetral de placa de yeso con su estructura, cantonera y masillado. No incluye la tira de luz ni la pintura.',
   'Desarrollo de unos 60 cm por metro.', 10, 'estimado'),
  ('OF-CIE-202', 'Cajón o viga falsa de placa de yeso', 'ml', '13 CIELORRASOS', 'Cajón de tres caras de hasta 30 x 30 cm para tapar cañerías o vigas, con cantoneras y masillado. No incluye pintura.',
   'Desarrollo de unos 90 cm por metro.', 8, 'estimado'),
  ('OF-CIE-203', 'Reparación de cielorraso de placa de yeso', 'm²', '13 CIELORRASOS', 'Cortar la parte dañada, reponer placa y refuerzos, y masillar. No incluye pintura ni el arreglo de la filtración.',
   'Para paños chicos. Primero hay que resolver el origen del daño.', 8, 'estimado'),
  ('OF-CIE-204', 'Cielorraso a la cal bajo losa', 'm²', '13 CIELORRASOS', 'Azotado, revoque grueso y fino a la cal aplicados bajo losa. No incluye andamio ni pintura.',
   'El rendimiento es menor que en paredes.', 5.5385, 'derivado'),
  ('OF-RVE-201', 'Colocación de revestimiento provisto por el cliente', 'm²', '14 REVESTIMIENTOS', 'Colocar en pared cerámicos o porcelanatos que compra el cliente, con adhesivo y pastina.',
   'No incluye las piezas. Pedí al cliente 10 % más de lo medido para recortes.', 12, 'derivado'),
  ('OF-RVE-202', 'Revestimiento de azulejo tipo subway', 'm²', '14 REVESTIMIENTOS', 'Azulejo de 7,5 x 15 con adhesivo y pastina.',
   'Pieza chica, con más junta: rinde menos que un cerámico común.', 8, 'estimado'),
  ('OF-RVE-203', 'Revestimiento de piedra natural', 'm²', '14 REVESTIMIENTOS', 'Piedra tipo murete pegada sobre revoque firme. No incluye hidrorrepelente ni andamio.',
   'En altura o con piezas pesadas lleva anclajes: consultá al fabricante del adhesivo.', 6, 'estimado'),
  ('OF-RVE-204', 'Revestimiento de panel compuesto en fachada', 'm²', '14 REVESTIMIENTOS', 'Paneles de aluminio compuesto plegados y fijados sobre perfiles, con juntas selladas. No incluye andamio.',
   'En edificios verificá la clasificación de fuego del panel (núcleo mineral). Pedí cotización con modulación.', 6, 'estimado'),
  ('OF-RVE-205', 'Sistema EIFS sobre mampostería', 'm²', '14 REVESTIMIENTOS', 'Placa de EPS pegada y fijada al muro, base con malla y revestimiento texturado. No incluye perfil de arranque, cantoneras ni andamio.',
   'Pedí EPS difícilmente inflamable. El espesor sale del cálculo térmico. La base tiene que estar firme y pareja.', 9, 'estimado'),
  ('OF-CUB-201', 'Reparación puntual de membrana', 'm²', '16 CUBIERTAS', 'Cortar lo dañado, secar, imprimar y soldar un parche de membrana asfáltica.',
   'Para parches de hasta unos 2 m². Se mide el parche con sus solapes. Se trabaja con soplete: tener matafuego a mano.', 10, 'estimado'),
  ('OF-CUB-202', 'Reparación de techo de tejas', 'm²', '16 CUBIERTAS', 'Reponer tejas rotas o corridas y ajustar clavaderas y encuentros.',
   'Considera cambiar 4 tejas por m². Se mide la zona a reparar.', 9, 'estimado'),
  ('OF-CUB-203', 'Reemplazo de chapas y fijaciones', 'm²', '16 CUBIERTAS', 'Sacar la chapa vieja y colocar chapa prepintada nueva sobre la estructura existente. No incluye estructura, aislación ni sacar de la obra la chapa vieja.',
   'Las chapas de fibrocemento las retira una empresa habilitada. Trabajo en altura: prever protecciones.', 14, 'estimado'),
  ('OF-CUB-204', 'Membrana de PVC o TPO', 'm²', '16 CUBIERTAS', 'Lámina soldada con aire caliente, colocada por empresa especializada, con ayuda de gremio.',
   'Considera techo libre, con pocos pases. Pedí cotización con garantía.', 60, 'estimado'),
  ('OF-CUB-205', 'Membrana geotextil transitable', 'm²', '16 CUBIERTAS', 'Membrana asfáltica de 4 mm con cara de geotextil, soldada con soplete. No incluye imprimación, babetas ni la pintura de terminación.',
   'La cara de geotextil se tiene que pintar: sumá «Membrana líquida en techos». Considera 15 % de solapes.', 20, 'derivado'),
  ('OF-CUB-206', 'Losetas atérmicas sobre pedestales', 'm²', '16 CUBIERTAS', 'Losetas de 50 x 50 sobre pedestales regulables, encima de la membrana ya probada.',
   'Considera 5 pedestales por m² con el perímetro. Verificá el peso sobre la losa.', 18, 'estimado'),
  ('OF-CUB-207', 'Cubierta verde extensiva', 'm²', '16 CUBIERTAS', 'Lámina drenante, geotextil, sustrato liviano de 10 cm y plantas tapizantes. No incluye membrana antirraíz ni riego.',
   'Suma unos 160 kg por m² saturada: verificá la losa con el calculista.', 12, 'estimado'),
  ('OF-CUB-208', 'Limahoya o canaleta oculta a medida', 'ml', '16 CUBIERTAS', 'Pieza de chapa plegada a medida, colocada y sellada en el encuentro de dos faldones o contra un muro.',
   'Desarrollo de hasta 60 cm: considera el doble de chapa que una babeta común.', 10, 'estimado'),
  ('OF-CUB-209', 'Alero de placa cementicia', 'ml', '16 CUBIERTAS', 'Alero de 50 cm con frente, en placa cementicia sobre estructura galvanizada, con juntas tomadas. No incluye pintura ni cubierta.',
   'Desarrollo de unos 75 cm por metro. Ménsulas y anclajes según cálculo estructural.', 7, 'estimado'),
  ('OF-CUB-210', 'Techo de galería de madera completo', 'm²', '16 CUBIERTAS', 'Tirantes, machimbre, protección de la madera, barrera de agua y chapa con clavaderas en una sola tarea. No incluye columnas, vigas principales, zinguería ni bases.',
   'Reúne las tareas por separado: no las sumes además de esta. Secciones según cálculo estructural.', 4.7297, 'derivado'),
  ('OF-CUB-211', 'Cubierta de chapa con aislación completa', 'm²', '16 CUBIERTAS', 'Estructura de perfiles galvanizados, aislación con barrera de vapor y alambre de sostén, y chapa prepintada en una sola tarea. No incluye zinguería ni cielorraso.',
   'Reúne las tareas por separado: no las sumes además de esta. Perfiles según cálculo estructural.', 6.5217, 'derivado'),
  ('OF-CUB-212', 'Limpieza de canaletas y desagües', 'ml', '16 CUBIERTAS', 'Sacar hojas y barro, probar el escurrimiento y sellar uniones chicas.',
   'Se mide el largo de canaleta. Trabajo en altura: prever protecciones.', 45, 'estimado'),
  ('OF-PIN-201', 'Pintura completa de vivienda habitada', 'm²', '34 PINTURA', 'Mover y cubrir muebles, enduido parcial, fijador y látex en paredes y cielorrasos de una casa en uso.',
   'Se mide la superficie a pintar, no la del piso. No incluye aberturas.', 16, 'estimado'),
  ('OF-PIN-202', 'Pintura de escaleras y barandas metálicas', 'ml', '34 PINTURA', 'Cepillar, dar antióxido y dos manos de esmalte en baranda o escalera metálica.',
   'Se mide el largo de baranda, de hasta 1 m de altura.', 12, 'estimado'),
  ('OF-PIN-203', 'Pintura de radiadores', 'u', '34 PINTURA', 'Limpiar, lijar y dar dos manos de esmalte en un radiador de hasta 10 elementos, sin desmontarlo.',
   'Pintar en frío, con esmalte apto para temperatura.', 5, 'estimado'),
  ('OF-PIN-204', 'Pintura de machimbre y vigas de madera', 'm²', '34 PINTURA', 'Lijar y dar dos manos de impregnante o barniz en techos y vigas a la vista.',
   'Se mide el desarrollo de la madera. En altura, el andamio va aparte.', 18, 'estimado'),
  ('OF-PIN-205', 'Tratamiento de humedad con pintura bloqueadora', 'm²', '34 PINTURA', 'Rasquetear, aplicar fungicida y dos manos de pintura bloqueadora de humedad.',
   'Tapa manchas y salitre leve: no resuelve filtraciones ni humedad de cimientos.', 20, 'estimado'),
  ('OF-PIN-206', 'Pintura de galpón o tinglado', 'm²', '34 PINTURA', 'Cepillar, dar antióxido donde haga falta y dos manos de esmalte en chapas y estructura. No incluye andamio ni plataforma.',
   'Se mide la superficie a pintar. No cepillar ni lijar chapas de fibrocemento: pueden tener amianto y las trata una empresa habilitada. Trabajo en altura: prever protecciones.', 28, 'estimado'),
  ('OF-PIN-207', 'Protección antigrafiti', 'm²', '34 PINTURA', 'Dos manos de barniz antigrafiti sobre frente limpio y seco.',
   'Según el producto, se renueva después de cada limpieza. El hidrolavado va aparte.', 40, 'estimado');

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-DEM-201', 'OF-MO-OF', 1), ('OF-DEM-201', 'OF-MO-AY', 1), ('OF-DEM-201', 'OF-M-BOL', 6), ('OF-DEM-201', 'OF-M-HME', 0.01),
  ('OF-DEM-202', 'OF-MO-OF', 1), ('OF-DEM-202', 'OF-MO-AY', 1), ('OF-DEM-202', 'OF-M-BOL', 1.5),
  ('OF-DEM-203', 'OF-MO-OF', 1), ('OF-DEM-203', 'OF-MO-AY', 2), ('OF-DEM-203', 'OF-E-MAR', 1.7), ('OF-DEM-203', 'OF-E-AMO', 0.8), ('OF-DEM-203', 'OF-M-HME', 0.3), ('OF-DEM-203', 'OF-M-PUN', 4),
  ('OF-DEM-204', 'OF-MO-OF', 1), ('OF-DEM-204', 'OF-MO-AY', 1), ('OF-DEM-204', 'OF-M-BOL', 1), ('OF-DEM-204', 'OF-M-ARG', 0.021), ('OF-DEM-204', 'OF-M-CAL', 2.4), ('OF-DEM-204', 'OF-M-CEM', 1.4),
  ('OF-DEM-205', 'OF-MO-AY', 2), ('OF-DEM-205', 'OF-M-BOL', 0.6),
  ('OF-DEM-206', 'OF-MO-AY', 1), ('OF-DEM-206', 'OF-M-BOL', 0.3),
  ('OF-DEM-207', 'OF-GR-TEC', 1), ('OF-DEM-207', 'OF-GR-AYU', 2),
  ('OF-DEM-208', 'OF-MO-OF', 1), ('OF-DEM-208', 'OF-MO-AY', 1), ('OF-DEM-208', 'OF-M-TAG', 8),
  ('OF-DEM-209', 'OF-MO-OF', 1), ('OF-DEM-209', 'OF-MO-AY', 2), ('OF-DEM-209', 'OF-M-TAG', 2),
  ('OF-DEM-210', 'OF-MO-AY', 1), ('OF-DEM-210', 'OF-RT-S02', 1),
  ('OF-DEM-211', 'OF-MO-OF', 1), ('OF-DEM-211', 'OF-MO-AY', 1), ('OF-DEM-211', 'OF-E-AMO', 0.025),
  ('OF-REV-201', 'OF-MO-OF', 1), ('OF-REV-201', 'OF-MO-AY', 1), ('OF-REV-201', 'OF-M-CEM', 3), ('OF-REV-201', 'OF-M-ARG', 0.006),
  ('OF-REV-202', 'OF-MO-OF', 1), ('OF-REV-202', 'OF-MO-AY', 0.8214), ('OF-REV-202', 'OF-M-CEM', 4.64), ('OF-REV-202', 'OF-M-ARG', 0.027), ('OF-REV-202', 'OF-M-HID', 0.3), ('OF-REV-202', 'OF-M-CAL', 3.42), ('OF-REV-202', 'OF-M-ARF', 0.006),
  ('OF-REV-203', 'OF-MO-OF', 1), ('OF-REV-203', 'OF-MO-AY', 0.8636), ('OF-REV-203', 'OF-M-ARG', 0.021), ('OF-REV-203', 'OF-M-CAL', 3.42), ('OF-REV-203', 'OF-M-CEM', 1.64), ('OF-REV-203', 'OF-M-ARF', 0.006),
  ('OF-REV-204', 'OF-MO-OF', 1), ('OF-REV-204', 'OF-MO-AY', 0.9), ('OF-REV-204', 'OF-M-ARG', 0.021), ('OF-REV-204', 'OF-M-CAL', 2.4), ('OF-REV-204', 'OF-M-CEM', 1.4), ('OF-REV-204', 'OF-M-MFV', 1.15),
  ('OF-REV-205', 'OF-MO-OF', 1), ('OF-REV-205', 'OF-MO-AY', 1), ('OF-REV-205', 'OF-M-BOL', 1.5), ('OF-REV-205', 'OF-M-CEM', 11.24), ('OF-REV-205', 'OF-M-ARG', 0.028), ('OF-REV-205', 'OF-M-HID', 1.1), ('OF-REV-205', 'OF-M-ARF', 0.006), ('OF-REV-205', 'OF-M-CAL', 1.02),
  ('OF-REV-206', 'OF-MO-OF', 1), ('OF-REV-206', 'OF-MO-AY', 0.5),
  ('OF-CON-201', 'OF-MO-OF', 0.7), ('OF-CON-201', 'OF-MO-AY', 1), ('OF-CON-201', 'OF-RT-M01', 2.2), ('OF-CON-201', 'OF-M-CEM', 18),
  ('OF-CON-202', 'OF-MO-OF', 1), ('OF-CON-202', 'OF-MO-AY', 1), ('OF-CON-202', 'OF-RT-S01', 0.105),
  ('OF-CON-203', 'OF-MO-OF', 0.7), ('OF-CON-203', 'OF-MO-AY', 1), ('OF-CON-203', 'OF-M-PEPS', 0.95), ('OF-CON-203', 'OF-M-ARG', 0.28), ('OF-CON-203', 'OF-M-CEM', 230),
  ('OF-CAR-201', 'OF-MO-OF', 1), ('OF-CAR-201', 'OF-MO-AY', 0.8), ('OF-CAR-201', 'OF-M-CEM', 20), ('OF-CAR-201', 'OF-M-ARG', 0.044), ('OF-CAR-201', 'OF-M-MSI', 1.1),
  ('OF-CAR-202', 'OF-MO-OE', 1), ('OF-CAR-202', 'OF-MO-AY', 1), ('OF-CAR-202', 'OF-M-END', 4), ('OF-CAR-202', 'OF-M-SLP', 0.15), ('OF-CAR-202', 'OF-RT-S04', 0.01),
  ('OF-CAR-203', 'OF-GR-CAR', 1), ('OF-CAR-203', 'OF-GR-AYU', 1), ('OF-CAR-203', 'OF-RT-M20', 1.08), ('OF-CAR-203', 'OF-DUR-M53', 16), ('OF-CAR-203', 'OF-M-SEL', 0.08),
  ('OF-PIS-201', 'OF-GR-CAR', 1), ('OF-PIS-201', 'OF-GR-AYU', 0.5), ('OF-PIS-201', 'OF-M-MAD', 1.08), ('OF-PIS-201', 'OF-RT-M02', 1),
  ('OF-PIS-202', 'OF-GR-COL', 1), ('OF-PIS-202', 'OF-GR-AYU', 0.4286), ('OF-PIS-202', 'OF-RT-M03', 1.08), ('OF-PIS-202', 'OF-M-AVI', 0.35),
  ('OF-PIS-203', 'OF-GR-COL', 1), ('OF-PIS-203', 'OF-GR-AYU', 0.4), ('OF-PIS-203', 'OF-RT-M04', 1.08), ('OF-PIS-203', 'OF-M-AVI', 0.3),
  ('OF-PIS-204', 'OF-GR-COL', 1), ('OF-PIS-204', 'OF-GR-AYU', 1), ('OF-PIS-204', 'OF-RT-M05', 1.05), ('OF-PIS-204', 'OF-M-FIJ', 3),
  ('OF-PIS-205', 'OF-MO-OF', 1), ('OF-PIS-205', 'OF-MO-AY', 0.75), ('OF-PIS-205', 'OF-RT-M06', 1.05), ('OF-PIS-205', 'OF-M-PAS', 0.5), ('OF-PIS-205', 'OF-M-ARG', 0.0315), ('OF-PIS-205', 'OF-M-CAL', 3.6), ('OF-PIS-205', 'OF-M-CEM', 2.1), ('OF-PIS-205', 'OF-M-SLP', 0.15),
  ('OF-PIS-206', 'OF-GR-COL', 1), ('OF-PIS-206', 'OF-GR-AYU', 1), ('OF-PIS-206', 'OF-M-MGR', 1.1), ('OF-PIS-206', 'OF-M-ADP', 8), ('OF-PIS-206', 'OF-M-PAS', 0.2),
  ('OF-PIS-207', 'OF-MO-OF', 1), ('OF-PIS-207', 'OF-MO-AY', 0.75), ('OF-PIS-207', 'OF-RT-M07', 1), ('OF-PIS-207', 'OF-M-ADC', 6), ('OF-PIS-207', 'OF-M-CEM', 1.5), ('OF-PIS-207', 'OF-M-ARF', 0.003),
  ('OF-PIS-208', 'OF-MO-OF', 1), ('OF-PIS-208', 'OF-MO-AY', 1), ('OF-PIS-208', 'OF-RT-M08', 0.79), ('OF-PIS-208', 'OF-M-ARG', 0.05),
  ('OF-PIS-209', 'OF-GR-PIN', 1), ('OF-PIS-209', 'OF-GR-AYU', 1), ('OF-PIS-209', 'OF-RT-M15', 3.4), ('OF-PIS-209', 'OF-M-EPX', 0.2), ('OF-PIS-209', 'OF-M-LIJ', 0.1), ('OF-PIS-209', 'OF-E-LIJ', 0.04),
  ('OF-PIS-210', 'OF-MO-OF', 1), ('OF-PIS-210', 'OF-MO-AY', 1), ('OF-PIS-210', 'OF-M-ADC', 6), ('OF-PIS-210', 'OF-M-PAS', 0.5), ('OF-PIS-210', 'OF-M-BOL', 1),
  ('OF-PIS-211', 'OF-GR-COL', 1), ('OF-PIS-211', 'OF-GR-AYU', 0.5), ('OF-PIS-211', 'OF-RT-M16', 1.05), ('OF-PIS-211', 'OF-M-ADP', 6), ('OF-PIS-211', 'OF-M-PAS', 0.2),
  ('OF-PIS-212', 'OF-MO-OF', 1), ('OF-PIS-212', 'OF-RT-M17', 1.05), ('OF-PIS-212', 'OF-M-FIJ', 4), ('OF-PIS-212', 'OF-M-SEL', 0.03),
  ('OF-CIE-201', 'OF-GR-DUR', 1), ('OF-CIE-201', 'OF-GR-AYU', 1), ('OF-CIE-201', 'OF-M-PY', 0.66), ('OF-CIE-201', 'OF-M-S35', 2.1), ('OF-CIE-201', 'OF-M-M35', 1.6), ('OF-CIE-201', 'OF-M-T1', 8), ('OF-CIE-201', 'OF-M-T2', 14), ('OF-CIE-201', 'OF-M-FIJ', 2), ('OF-CIE-201', 'OF-M-CAT', 1.05), ('OF-CIE-201', 'OF-M-MAS', 0.5), ('OF-CIE-201', 'OF-M-CIN', 2.2),
  ('OF-CIE-202', 'OF-GR-DUR', 1), ('OF-CIE-202', 'OF-GR-AYU', 1), ('OF-CIE-202', 'OF-M-PY', 1), ('OF-CIE-202', 'OF-M-S35', 4.2), ('OF-CIE-202', 'OF-M-M35', 2), ('OF-CIE-202', 'OF-M-T1', 10), ('OF-CIE-202', 'OF-M-T2', 22), ('OF-CIE-202', 'OF-M-FIJ', 3), ('OF-CIE-202', 'OF-M-CAT', 2.1), ('OF-CIE-202', 'OF-M-MAS', 0.8), ('OF-CIE-202', 'OF-M-CIN', 2.2),
  ('OF-CIE-203', 'OF-GR-DUR', 1), ('OF-CIE-203', 'OF-GR-AYU', 1), ('OF-CIE-203', 'OF-M-PY', 1.15), ('OF-CIE-203', 'OF-M-M35', 1.5), ('OF-CIE-203', 'OF-M-T1', 6), ('OF-CIE-203', 'OF-M-T2', 18), ('OF-CIE-203', 'OF-M-MAS', 1), ('OF-CIE-203', 'OF-M-CIN', 3), ('OF-CIE-203', 'OF-M-BOL', 0.5),
  ('OF-CIE-204', 'OF-MO-OF', 1), ('OF-CIE-204', 'OF-MO-AY', 0.88), ('OF-CIE-204', 'OF-M-CEM', 4.64), ('OF-CIE-204', 'OF-M-ARG', 0.027), ('OF-CIE-204', 'OF-M-CAL', 3.42), ('OF-CIE-204', 'OF-M-ARF', 0.006),
  ('OF-RVE-201', 'OF-GR-COL', 1), ('OF-RVE-201', 'OF-GR-AYU', 0.4667), ('OF-RVE-201', 'OF-M-PAS', 0.3), ('OF-RVE-201', 'OF-M-ADC', 5),
  ('OF-RVE-202', 'OF-GR-COL', 1), ('OF-RVE-202', 'OF-GR-AYU', 0.5), ('OF-RVE-202', 'OF-RT-M11', 1.1), ('OF-RVE-202', 'OF-M-ADC', 5), ('OF-RVE-202', 'OF-M-PAS', 0.6),
  ('OF-RVE-203', 'OF-GR-COL', 1), ('OF-RVE-203', 'OF-GR-AYU', 1), ('OF-RVE-203', 'OF-RT-M12', 1.08), ('OF-RVE-203', 'OF-M-ADP', 10),
  ('OF-RVE-204', 'OF-GR-DUR', 1), ('OF-RVE-204', 'OF-GR-AYU', 1), ('OF-RVE-204', 'OF-RT-M13', 1.15), ('OF-RVE-204', 'OF-DUR-M24', 1), ('OF-RVE-204', 'OF-M-FIJ', 8), ('OF-RVE-204', 'OF-M-TAU', 10), ('OF-RVE-204', 'OF-M-SEL', 0.5), ('OF-RVE-204', 'OF-M-FJU', 2),
  ('OF-RVE-205', 'OF-GR-DUR', 1), ('OF-RVE-205', 'OF-GR-AYU', 1), ('OF-RVE-205', 'OF-GR-PIN', 0.3), ('OF-RVE-205', 'OF-DUR-M02', 1.05), ('OF-RVE-205', 'OF-DUR-M08', 0.32), ('OF-RVE-205', 'OF-DUR-M15', 0.023), ('OF-RVE-205', 'OF-DUR-M51', 6), ('OF-RVE-205', 'OF-M-FIX', 0.1), ('OF-RVE-205', 'OF-M-RAC', 2.5),
  ('OF-CUB-201', 'OF-MO-OF', 1), ('OF-CUB-201', 'OF-MO-AY', 1), ('OF-CUB-201', 'OF-M-MEM', 1.1), ('OF-CUB-201', 'OF-M-IMP', 0.4), ('OF-CUB-201', 'OF-M-GAR', 0.03),
  ('OF-CUB-202', 'OF-GR-TEC', 1), ('OF-CUB-202', 'OF-GR-AYU', 1), ('OF-CUB-202', 'OF-M-TCE', 4), ('OF-CUB-202', 'OF-M-CLV', 0.5), ('OF-CUB-202', 'OF-M-CLA', 0.05), ('OF-CUB-202', 'OF-M-SEL', 0.05),
  ('OF-CUB-203', 'OF-GR-TEC', 1), ('OF-CUB-203', 'OF-GR-AYU', 1), ('OF-CUB-203', 'OF-M-CHP', 1.12), ('OF-CUB-203', 'OF-M-TAU', 7), ('OF-CUB-203', 'OF-M-SEL', 0.03),
  ('OF-CUB-204', 'OF-GR-AYU', 1), ('OF-CUB-204', 'OF-RT-S03', 1),
  ('OF-CUB-205', 'OF-MO-OF', 1), ('OF-CUB-205', 'OF-MO-AY', 1), ('OF-CUB-205', 'OF-RT-M14', 1.15), ('OF-CUB-205', 'OF-M-GAR', 0.02),
  ('OF-CUB-206', 'OF-MO-OF', 1), ('OF-CUB-206', 'OF-MO-AY', 1), ('OF-CUB-206', 'OF-RT-M09', 1.05), ('OF-CUB-206', 'OF-RT-M10', 5),
  ('OF-CUB-207', 'OF-MO-OF', 0.5), ('OF-CUB-207', 'OF-MO-AY', 2), ('OF-CUB-207', 'OF-OG-M17', 1.1), ('OF-CUB-207', 'OF-M-GEO', 1.1), ('OF-CUB-207', 'OF-M-TNE', 0.06), ('OF-CUB-207', 'OF-RT-M01', 1), ('OF-CUB-207', 'OF-RT-M21', 1.05),
  ('OF-CUB-208', 'OF-GR-TEC', 1), ('OF-CUB-208', 'OF-GR-AYU', 1), ('OF-CUB-208', 'OF-M-ZIN', 2.1), ('OF-CUB-208', 'OF-M-SEL', 0.15), ('OF-CUB-208', 'OF-M-TAU', 5),
  ('OF-CUB-209', 'OF-GR-DUR', 1), ('OF-CUB-209', 'OF-GR-AYU', 1), ('OF-CUB-209', 'OF-DUR-M44', 0.29), ('OF-CUB-209', 'OF-DUR-M25', 0.42), ('OF-CUB-209', 'OF-DUR-M26', 0.33), ('OF-CUB-209', 'OF-DUR-M53', 14), ('OF-CUB-209', 'OF-DUR-M56', 8), ('OF-CUB-209', 'OF-M-ANC', 3), ('OF-CUB-209', 'OF-DUR-M45', 0.1), ('OF-CUB-209', 'OF-DUR-M19', 0.15),
  ('OF-CUB-210', 'OF-MO-AY', 1), ('OF-CUB-210', 'OF-MO-OE', 0.473), ('OF-CUB-210', 'OF-MO-OF', 0.6453), ('OF-CUB-210', 'OF-GR-TEC', 0.0263), ('OF-CUB-210', 'OF-M-CLA', 0.27), ('OF-CUB-210', 'OF-M-ANC', 0.4), ('OF-CUB-210', 'OF-M-T26', 1.8), ('OF-CUB-210', 'OF-M-MAC', 1.08), ('OF-CUB-210', 'OF-M-IMG', 0.3), ('OF-CUB-210', 'OF-M-TYV', 1.1), ('OF-CUB-210', 'OF-M-CIP', 0.01), ('OF-CUB-210', 'OF-M-CHP', 1.12), ('OF-CUB-210', 'OF-M-CLV', 2.5), ('OF-CUB-210', 'OF-M-TAU', 6),
  ('OF-CUB-211', 'OF-MO-AY', 1), ('OF-CUB-211', 'OF-MO-OE', 0.6522), ('OF-CUB-211', 'OF-MO-OF', 0.3478), ('OF-CUB-211', 'OF-M-PGC', 1.6), ('OF-CUB-211', 'OF-M-PGU', 0.4), ('OF-CUB-211', 'OF-M-ANC', 0.4), ('OF-CUB-211', 'OF-M-TAU', 18), ('OF-CUB-211', 'OF-M-LVF', 1.1), ('OF-CUB-211', 'OF-M-CIP', 0.02), ('OF-CUB-211', 'OF-M-CHP', 1.12), ('OF-CUB-211', 'OF-M-ALA', 0.08),
  ('OF-CUB-212', 'OF-GR-TEC', 1), ('OF-CUB-212', 'OF-GR-AYU', 1), ('OF-CUB-212', 'OF-M-BOL', 0.1), ('OF-CUB-212', 'OF-M-SEL', 0.02),
  ('OF-PIN-201', 'OF-GR-PIN', 1), ('OF-PIN-201', 'OF-GR-AYU', 0.3), ('OF-PIN-201', 'OF-M-LXI', 0.25), ('OF-PIN-201', 'OF-M-FIX', 0.1), ('OF-PIN-201', 'OF-M-ENP', 0.15), ('OF-PIN-201', 'OF-M-LIJ', 0.1), ('OF-PIN-201', 'OF-M-NYL', 0.4), ('OF-PIN-201', 'OF-M-CIP', 0.03),
  ('OF-PIN-202', 'OF-GR-PIN', 1), ('OF-PIN-202', 'OF-M-ANT', 0.08), ('OF-PIN-202', 'OF-M-ESM', 0.15), ('OF-PIN-202', 'OF-M-LIJ', 0.2),
  ('OF-PIN-203', 'OF-GR-PIN', 1), ('OF-PIN-203', 'OF-M-ESM', 0.4), ('OF-PIN-203', 'OF-M-ANT', 0.05), ('OF-PIN-203', 'OF-M-LIJ', 0.5),
  ('OF-PIN-204', 'OF-GR-PIN', 1), ('OF-PIN-204', 'OF-M-IMG', 0.22), ('OF-PIN-204', 'OF-M-LIJ', 0.25),
  ('OF-PIN-205', 'OF-GR-PIN', 1), ('OF-PIN-205', 'OF-RT-M18', 0.3), ('OF-PIN-205', 'OF-M-FUN', 0.12), ('OF-PIN-205', 'OF-M-LIJ', 0.15),
  ('OF-PIN-206', 'OF-GR-PIN', 1), ('OF-PIN-206', 'OF-GR-AYU', 0.5), ('OF-PIN-206', 'OF-M-ANT', 0.08), ('OF-PIN-206', 'OF-M-ESM', 0.2), ('OF-PIN-206', 'OF-M-LIJ', 0.05),
  ('OF-PIN-207', 'OF-GR-PIN', 1), ('OF-PIN-207', 'OF-RT-M19', 0.2);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Refacciones: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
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
    RAISE EXCEPTION 'Refacciones: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0,
              '["base-maestra","refacciones"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-refacciones', 'rendimiento', t.basis), true)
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
END $$;

COMMIT;
