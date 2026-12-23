-- =============================================================================
-- Catálogo ObraFlow, tanda 3: instalaciones (organization_id IS NULL)
--
--   · 80 insumos OF-IN-... La fuente de cada precio queda en resources.pricing_notes; los 63 que
--     dicen «Estimado» no tienen fuente comercial y hay que verificarlos.
--   · 61 APU: sanitaria (16), incendio (7), gas (4), eléctrica (14), electromecánicas (5),
--     calefacción (4), aire acondicionado (7) y comunicaciones (4).
--
-- source_metadata.rendimiento: «derivado» = sale de APU que ya estaban en el catálogo;
-- «estimado» = criterio de ObraFlow, a validar en obra.
--
-- Requiere 20261222100000_catalogo_obra_gruesa. Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261222120000_revertir_catalogo_instalaciones.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_res (code text, name text, unit text, type text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_res VALUES
  ('OF-IN-M01', 'Biodigestor autolimpiable 1.300 l', 'u', 'MATERIAL', 1386300, 'Diciembre 2026: Easy, Rotoplas $ 1.386.300'),
  ('OF-IN-M02', 'Inodoro suspendido con depósito embutido y tecla', 'u', 'MATERIAL', 799999, 'Mercado Libre Argentina, consultado en diciembre de 2026: kit Bath Art, $ 799.999 con descuento ($ 1.343.148 de lista)'),
  ('OF-IN-M03', 'Mingitorio de loza', 'u', 'MATERIAL', 183766, 'Mercado Libre Argentina, consultado en diciembre de 2026: Roca Apolo, $ 183.766'),
  ('OF-IN-M04', 'Válvula de descarga para mingitorio', 'u', 'MATERIAL', 120000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M05', 'Inodoro alto accesible con depósito y tapa', 'u', 'MATERIAL', 450000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M06', 'Juego de barrales de baño accesible (fijo y rebatible)', 'u', 'MATERIAL', 220000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M07', 'Asiento rebatible para ducha accesible', 'u', 'MATERIAL', 130000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M08', 'Cámara interceptora de grasa con canasto', 'u', 'MATERIAL', 116160, 'Diciembre 2026: Easy, Waterplast $ 116.160'),
  ('OF-IN-M09', 'Cisterna modular 1.100 l', 'u', 'MATERIAL', 1564839, 'Mercado Libre Argentina, consultado en diciembre de 2026: Rotoplas modular $ 1.564.839'),
  ('OF-IN-M10', 'Caño termofusión 50 mm con accesorios', 'ml', 'MATERIAL', 14000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M11', 'Bomba trituradora cloacal para baño', 'u', 'MATERIAL', 900000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M12', 'Medidor de agua domiciliario', 'u', 'MATERIAL', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M13', 'Filtro y separador de primeras aguas de lluvia', 'u', 'MATERIAL', 180000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M14', 'Rociador automático con accesorios', 'u', 'MATERIAL', 35000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M15', 'Caño de acero 3" para incendio con accesorios', 'ml', 'MATERIAL', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M16', 'Boca de impulsión con caja y tapa', 'u', 'MATERIAL', 450000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M17', 'Equipo de bombeo contra incendio con colector, válvulas y tablero', 'u', 'MATERIAL', 25000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M18', 'Pulsador manual de alarma', 'u', 'MATERIAL', 45000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M19', 'Sirena con luz para alarma de incendio', 'u', 'MATERIAL', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M20', 'Caño de gas epoxi 1"', 'ml', 'MATERIAL', 15000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M21', 'Detector de gas y monóxido', 'u', 'MATERIAL', 69840, 'mejorescompras.com.ar, precio de Mercado Libre estable 47 días en 2026: $ 69.840'),
  ('OF-IN-M22', 'Gabinete para 36 módulos', 'u', 'MATERIAL', 95000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M23', 'Interruptor diferencial tetrapolar 4x40 A 30 mA', 'u', 'MATERIAL', 62551, 'Mercado Libre Argentina, consultado en diciembre de 2026: Sica $ 62.551'),
  ('OF-IN-M24', 'Interruptor termomagnético tetrapolar 4x40 A', 'u', 'MATERIAL', 26995, 'Diciembre 2026: Easy, Sica $ 26.995 (Mercado Libre $ 25.567)'),
  ('OF-IN-M25', 'Módulo de gabinete de medidores por unidad', 'u', 'MATERIAL', 180000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M26', 'Cable unipolar 10 mm²', 'ml', 'MATERIAL', 3800, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M27', 'Bandeja portacables perforada 150 mm con ménsulas', 'ml', 'MATERIAL', 22000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M28', 'Cable canal 20x10 mm', 'ml', 'MATERIAL', 1232, 'Mercado Libre Argentina, consultado en diciembre de 2026: Taad, $ 36.959 los 30 m'),
  ('OF-IN-M29', 'Caño de hierro galvanizado 3/4" con accesorios', 'ml', 'MATERIAL', 9000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M30', 'Descargador de sobretensiones monofásico 20 kA', 'u', 'MATERIAL', 228835, 'Mercado Libre Argentina, consultado en diciembre de 2026: ABB $ 228.835'),
  ('OF-IN-M31', 'Pararrayos con mástil, dos bajadas de cobre y sujeciones', 'u', 'MATERIAL', 2600000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M32', 'Cargador de vehículo eléctrico 7,4 kW', 'u', 'MATERIAL', 1200000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M33', 'Columna de alumbrado de 5 m con luminaria LED', 'u', 'MATERIAL', 650000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M34', 'Sensor de movimiento para iluminación', 'u', 'MATERIAL', 18000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M35', 'Campana LED industrial 200 W', 'u', 'MATERIAL', 60722, 'Mercado Libre Argentina, consultado en diciembre de 2026: LCI, $ 60.722 con descuento ($ 106.530 de lista)'),
  ('OF-IN-M36', 'Portón levadizo automático de chapa con puerta y motor', 'u', 'MATERIAL', 1417500, 'Mercado Libre Argentina, consultado en diciembre de 2026: HGS de 2,70 x 2,35 m, $ 1.417.500 ($ 1.739.538 con postigo)'),
  ('OF-IN-M37', 'Bomba de calor para pileta', 'u', 'MATERIAL', 4725735, 'Mercado Libre Argentina, consultado en diciembre de 2026: Vulcano Pool Inverter 50, $ 4.725.735; hay equipos más chicos desde unos $ 1.744.000 (Infonegocios, sin fecha)'),
  ('OF-IN-M38', 'Toallero calefactor eléctrico', 'u', 'MATERIAL', 384750, 'Diciembre 2026: Frávega, Peisa Domino, $ 769.500 las dos unidades'),
  ('OF-IN-M39', 'Manta calefactora eléctrica para piso', 'm²', 'MATERIAL', 60000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M40', 'Cortina de aire para acceso de 1,20 m', 'u', 'MATERIAL', 650000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M41', 'Equipo piso-techo inverter 15.000 frigorías', 'u', 'MATERIAL', 4189500, 'Mercado Libre Argentina, consultado en diciembre de 2026: Midea trifásico, $ 4.189.500 (BGH de 18.000, $ 3.626.571)'),
  ('OF-IN-M42', 'Equipo rooftop de 30.000 frigorías', 'u', 'MATERIAL', 18000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M43', 'Conducto flexible aislado Ø 200', 'ml', 'MATERIAL', 12000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M44', 'Extractor en línea para local', 'u', 'MATERIAL', 280000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M45', 'Patch cord categoría 6', 'u', 'MATERIAL', 8000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M46', 'Cable de fibra óptica interior', 'ml', 'MATERIAL', 1200, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M47', 'Roseta óptica con conectores', 'u', 'MATERIAL', 25000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M48', 'Ramal o curva de PVC 110 mm', 'u', 'MATERIAL', 8000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M49', 'Abrazadera metálica con anclaje', 'u', 'MATERIAL', 4500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M50', 'Anclaje metálico de 8 mm', 'u', 'MATERIAL', 1500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M51', 'Caño PVC a presión 50 mm con accesorios', 'ml', 'MATERIAL', 7000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M52', 'Válvula esférica de PVC 50 mm', 'u', 'MATERIAL', 30000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M53', 'Automático de nivel para bomba', 'u', 'MATERIAL', 25000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M54', 'Válvula de retención 3"', 'u', 'MATERIAL', 220000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M55', 'Cable para detección de incendio 2x1 mm²', 'ml', 'MATERIAL', 1800, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M56', 'Lana de roca de alta densidad 50 mm', 'm²', 'MATERIAL', 12000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M57', 'Sellador de roscas y pintura epoxi para gas', 'u', 'MATERIAL', 12000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M58', 'Interruptor termomagnético 2x40 A', 'u', 'MATERIAL', 26000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M59', 'Disyuntor diferencial 2x40 A 30 mA tipo A', 'u', 'MATERIAL', 110000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M60', 'Cable subterráneo 3 x 6 mm²', 'ml', 'MATERIAL', 8500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M61', 'Cable subterráneo 3 x 2,5 mm²', 'ml', 'MATERIAL', 4000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M62', 'Caño rígido 3/4" con accesorios', 'ml', 'MATERIAL', 2200, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M63', 'Caño rígido 1" con accesorios', 'ml', 'MATERIAL', 3500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M64', 'Juego de borneras, peine y barras de neutro y tierra', 'u', 'MATERIAL', 35000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M65', 'Morseto de puesta a tierra para bandeja', 'u', 'MATERIAL', 1500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M66', 'Linga de seguridad para luminaria', 'u', 'MATERIAL', 6000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M67', 'Cañería de cobre aislada para equipo de gran capacidad (par)', 'ml', 'MATERIAL', 50000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M68', 'Soporte reforzado de unidad exterior', 'u', 'MATERIAL', 80000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M69', 'Cable de interconexión 5 x 1,5 mm²', 'ml', 'MATERIAL', 2500, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M70', 'Caja de pase 30 x 30 cm', 'u', 'MATERIAL', 30000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-M71', 'Teléfono de portero con su parte de frente y central', 'u', 'MATERIAL', 90000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S01', 'Destape de cañería con máquina (servicio)', 'u', 'SUBCONTRACT', 44250, 'servidos.ar, noviembre de 2026: $ 32.500 a $ 56.000 en horario normal; se toma el valor medio'),
  ('OF-IN-S02', 'Control y recarga anual de matafuego de 5 kg', 'u', 'SUBCONTRACT', 35000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S03', 'Base, cerco y accesorios para tanque de gas a granel', 'u', 'SUBCONTRACT', 1500000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S04', 'Ascensor electromecánico para edificio, hasta 6 paradas (empresa)', 'u', 'SUBCONTRACT', 65000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor. Infonegocios cita US$ 30.000 a US$ 50.000 por equipo estándar, sin fecha'),
  ('OF-IN-S05', 'Modernización de ascensor: control, máquina y puertas (empresa)', 'u', 'SUBCONTRACT', 35000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S06', 'Montacargas de 2 paradas (empresa)', 'u', 'SUBCONTRACT', 28000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S07', 'Plataforma elevadora vertical accesible hasta 2 m (empresa)', 'u', 'SUBCONTRACT', 18000000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S08', 'Sistema VRF: unidad interior con su parte de exterior y cañerías', 'u', 'SUBCONTRACT', 4500000, 'Estimado ObraFlow diciembre 2026; verificar con tu proveedor'),
  ('OF-IN-S09', 'Carga de gas refrigerante de split (servicio)', 'u', 'SUBCONTRACT', 125000, 'servidos.ar, julio de 2026: $ 70.000 a $ 180.000; se toma el valor medio');

CREATE TEMP TABLE _of_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric, basis text) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-SAN-201', 'Baño completo: agua y desagües', 'u', '23 INSTALACIÓN SANITARIA', 'Cañerías de agua fría y caliente y desagües de un baño con inodoro, bidet, lavatorio y ducha, con llaves de paso y prueba hidráulica. No incluye artefactos, griferías ni canaletas.',
   'Se cuenta por baño. Reúne las tareas por separado: no las sumes además de esta.', 0.6667, 'derivado'),
  ('OF-SAN-202', 'Cocina completa: agua y desagües', 'u', '23 INSTALACIÓN SANITARIA', 'Agua fría y caliente para pileta, conexión de lavavajillas, desagüe, boca de acceso, llaves de paso y prueba. No incluye pileta, grifería ni canaletas.',
   'Se cuenta por cocina. Reúne las tareas por separado: no las sumes además de esta.', 0.9917, 'derivado'),
  ('OF-SAN-203', 'Montante de agua para edificio', 'ml', '23 INSTALACIÓN SANITARIA', 'Cañería vertical de termofusión de 50 mm con sus fijaciones y derivaciones por piso. No incluye pases en losa ni pleno.',
   'El diámetro sale del cálculo sanitario.', 16, 'estimado'),
  ('OF-SAN-204', 'Columna cloacal de edificio', 'ml', '23 INSTALACIÓN SANITARIA', 'Bajada cloacal de PVC de 110 mm con ramales y fijaciones. No incluye pases en losa, pleno ni collarines cortafuego.',
   'Se mide la altura. Prever acceso para desobstrucción.', 12, 'estimado'),
  ('OF-SAN-205', 'Cisterna con conexión', 'u', '23 INSTALACIÓN SANITARIA', 'Cisterna de 1.100 l con flotante, llaves y conexiones, para reserva o bombeo. No incluye base, excavación ni bomba.',
   'La capacidad de reserva sale del cálculo sanitario.', 1.5, 'estimado'),
  ('OF-SAN-206', 'Cámara interceptora de grasa', 'u', '23 INSTALACIÓN SANITARIA', 'Cámara plástica con canasto, asentada y conectada al desagüe de cocina.',
   'Medida para vivienda o local chico. Los locales gastronómicos la dimensionan según la prestataria.', 3, 'estimado'),
  ('OF-SAN-207', 'Biodigestor', 'u', '23 INSTALACIÓN SANITARIA', 'Biodigestor autolimpiable de 1.300 l nivelado, relleno y conectado. No incluye excavación, cámara de lodos ni lecho de infiltración.',
   'La capacidad depende de la cantidad de personas. Verificá si el municipio lo admite.', 1, 'estimado'),
  ('OF-SAN-208', 'Inodoro suspendido con depósito embutido', 'u', '23 INSTALACIÓN SANITARIA', 'Bastidor fijado al muro, depósito embutido, tecla e inodoro colgado, conectado y probado. No incluye el cierre ni el revestimiento.',
   'El bastidor necesita muro firme o refuerzo en tabiques de placa de yeso.', 1.5, 'estimado'),
  ('OF-SAN-209', 'Mingitorio con válvula', 'u', '23 INSTALACIÓN SANITARIA', 'Mingitorio de loza con válvula de descarga, fijado, conectado y probado. No incluye las cañerías.',
   'Se cuenta por artefacto.', 3, 'estimado'),
  ('OF-SAN-210', 'Inodoro y barrales accesibles', 'u', '23 INSTALACIÓN SANITARIA', 'Inodoro alto con depósito, barral fijo y barral rebatible para baño accesible. No incluye cañerías.',
   'Alturas y distancias según la normativa de accesibilidad. En placa de yeso hacen falta refuerzos para los barrales.', 2, 'estimado'),
  ('OF-SAN-211', 'Ducha accesible', 'u', '23 INSTALACIÓN SANITARIA', 'Grifería con duchador, asiento rebatible y barrales. No incluye piso con pendiente, desagüe ni cañerías.',
   'Alturas y distancias según la normativa de accesibilidad.', 1.8, 'estimado'),
  ('OF-SAN-212', 'Destape de cañerías', 'u', '23 INSTALACIÓN SANITARIA', 'Destape de un desagüe de baño o cocina con máquina, en horario normal, con ayuda de gremio para limpiar y probar.',
   'La cloaca principal, la columna de edificio y las urgencias cuestan más.', 6, 'estimado'),
  ('OF-SAN-213', 'Reparación de pérdida de agua', 'u', '23 INSTALACIÓN SANITARIA', 'Picar, cortar y reponer un tramo corto de caño, probar y cerrar con revoque grueso. No incluye fino, revestimiento ni pintura.',
   'Para una pérdida ya ubicada. La búsqueda con equipo va aparte.', 2.5, 'estimado'),
  ('OF-SAN-214', 'Medidor de agua por unidad', 'u', '23 INSTALACIÓN SANITARIA', 'Medidor individual con llaves de paso y conexiones, en gabinete o nicho existente.',
   'Verificá con la prestataria si admite medición individual.', 3, 'estimado'),
  ('OF-SAN-215', 'Bomba cloacal trituradora', 'u', '23 INSTALACIÓN SANITARIA', 'Equipo triturador para un baño sin pendiente a la cloaca, conectado a descarga y electricidad. No incluye el toma.',
   'La descarga es a presión: diámetro, altura y distancia según la ficha del equipo.', 2, 'estimado'),
  ('OF-SAN-216', 'Captación de agua de lluvia', 'u', '23 INSTALACIÓN SANITARIA', 'Filtro, tanque de 1.000 l, bomba presurizadora con protección y cañerías para riego o limpieza. No incluye canaletas ni bajadas.',
   'El agua no es potable: cañería separada e identificada.', 0.5, 'estimado'),
  ('OF-INC-201', 'Rociadores automáticos', 'u', '24 INSTALACIÓN CONTRA INCENDIO', 'Rociador con su parte de cañería de acero, fijaciones y prueba. No incluye montante, bombeo ni reserva.',
   'Considera 3,5 m de cañería por rociador. Lo proyecta y lo firma un matriculado.', 3.5, 'estimado'),
  ('OF-INC-202', 'Montante de incendio', 'ml', '24 INSTALACIÓN CONTRA INCENDIO', 'Cañería vertical de acero de 3" con accesorios, soportes y pintura roja. No incluye pases ni bocas.',
   'El diámetro sale del cálculo. Lo proyecta y lo firma un matriculado.', 7, 'estimado'),
  ('OF-INC-203', 'Boca de impulsión', 'u', '24 INSTALACIÓN CONTRA INCENDIO', 'Boca de impulsión para bomberos en vereda o frente, con caja, tapa, válvula de retención y conexión corta. No incluye rotura ni reparación de vereda.',
   'Ubicación según bomberos y el proyecto aprobado.', 1.5, 'estimado'),
  ('OF-INC-204', 'Bomba de incendio con tablero', 'u', '24 INSTALACIÓN CONTRA INCENDIO', 'Equipo de bombeo con bomba principal, reserva, jockey, colector, válvulas y tablero, montado y conectado. No incluye sala, reserva de agua ni línea eléctrica exclusiva.',
   'Caudal y presión según cálculo. Lo proyecta y lo firma un matriculado. Pedí cotización.', 0.15, 'estimado'),
  ('OF-INC-205', 'Pulsador manual y sirena', 'u', '24 INSTALACIÓN CONTRA INCENDIO', 'Pulsador de alarma y sirena con luz, cableados a la central. No incluye la central.',
   'Se cuenta un pulsador con su sirena.', 3, 'estimado'),
  ('OF-INC-206', 'Sellado cortafuego de pases', 'u', '24 INSTALACIÓN CONTRA INCENDIO', 'Sellado de un pase de cables o caños metálicos en losa o muro, de hasta 110 mm, con lana de roca y sellador cortafuego.',
   'Los caños plásticos llevan además collarín intumescente, que va aparte. Usar productos con ensayo.', 10, 'estimado'),
  ('OF-INC-207', 'Conservación anual de matafuegos', 'u', '24 INSTALACIÓN CONTRA INCENDIO', 'Control, recarga y tarjeta anual de un matafuego de 5 kg por empresa habilitada, con retiro y recolocación.',
   'Se cuenta por matafuego y por año.', 20, 'estimado'),
  ('OF-GAS-201', 'Cañería de gas epoxi 1"', 'ml', '25 INSTALACIÓN DE GAS', 'Cañería de 1" con accesorios, uniones protegidas y prueba de hermeticidad. No incluye canaletas, llaves ni documentación.',
   'El diámetro sale del cálculo del matriculado. La hace un gasista matriculado.', 15, 'derivado'),
  ('OF-GAS-202', 'Detector de gas y monóxido', 'u', '25 INSTALACIÓN DE GAS', 'Detector dual fijado en pared y probado, conectado a un toma existente.',
   'Gas natural: arriba. Gas envasado: abajo. Monóxido: a la altura que indica el fabricante. No reemplaza las rejillas.', 8, 'estimado'),
  ('OF-GAS-203', 'Tanque de gas a granel', 'u', '25 INSTALACIÓN DE GAS', 'Base, cerco, conexión y regulación en dos etapas para un tanque de 1 m³ en comodato, con 10 m de cañería a la vista hasta la casa.',
   'El tanque lo entrega la distribuidora. Distancias de seguridad y habilitación a cargo del matriculado.', 1, 'estimado'),
  ('OF-GAS-204', 'Reemplazo de cañería de gas', 'ml', '25 INSTALACIÓN DE GAS', 'Abrir canaleta, colocar cañería epoxi de 3/4" nueva y cerrar con mortero de cemento, con prueba de hermeticidad. No incluye retiro de la vieja, terminación ni documentación.',
   'La hace un gasista matriculado, con el gas cortado. Reúne las tareas por separado: no las sumes además de esta.', 13.6364, 'derivado'),
  ('OF-ELE-201', 'Tablero trifásico', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Gabinete de 36 módulos con corte general, diferencial tetrapolar y seis circuitos, cableado y rotulado. No incluye la línea de alimentación.',
   'Calibres según el proyecto eléctrico.', 1, 'estimado'),
  ('OF-ELE-202', 'Tablero de medidores de edificio', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Módulo de gabinete normalizado con protección y conexionado para un medidor. No incluye la acometida.',
   'Se cuenta por unidad funcional. Lo aprueba la distribuidora.', 2, 'estimado'),
  ('OF-ELE-203', 'Montante eléctrica', 'ml', '26 INSTALACIÓN ELÉCTRICA', 'Línea de fase, neutro y tierra de 10 mm² en caño rígido, para una unidad. No incluye el pleno.',
   'Se mide el recorrido por unidad. La sección sale del cálculo.', 25, 'estimado'),
  ('OF-ELE-204', 'Bandeja portacables', 'ml', '26 INSTALACIÓN ELÉCTRICA', 'Bandeja perforada de 150 mm con uniones y ménsulas cada 1,50 m, puesta a tierra. No incluye los cables.',
   'Ancho y carga según proyecto.', 18, 'estimado'),
  ('OF-ELE-205', 'Cable canal a la vista', 'ml', '26 INSTALACIÓN ELÉCTRICA', 'Cable canal de 20 x 10 mm fijado a la pared, con sus uniones. No incluye los cables.',
   'Para otras medidas, cambiá el precio.', 45, 'estimado'),
  ('OF-ELE-206', 'Cañería galvanizada a la vista', 'ml', '26 INSTALACIÓN ELÉCTRICA', 'Caño de 3/4" con cajas, conectores y grampas. No incluye los cables.',
   'Para galpones, locales y salas de máquinas.', 20, 'estimado'),
  ('OF-ELE-207', 'Recableado de instalación existente', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Sacar los cables viejos, pasar fase, neutro y tierra nuevos por la cañería existente y cambiar el módulo de una boca.',
   'Se cuenta por boca. Si la cañería está tapada u oxidada, hay que rehacerla.', 8, 'estimado'),
  ('OF-ELE-208', 'Adecuación de tablero con disyuntor', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Agregar disyuntor y dos térmicas en un tablero existente con lugar, reordenar y rotular.',
   'Si el gabinete no tiene lugar o no es seguro, corresponde «Tablero seccional».', 2.5, 'estimado'),
  ('OF-ELE-209', 'Protección contra sobretensiones', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Descargador de sobretensiones con su protección, montado en el tablero.',
   'Necesita puesta a tierra en buen estado.', 5, 'estimado'),
  ('OF-ELE-210', 'Pararrayos', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Captor, mástil, dos bajadas y dos jabalinas con cámara de inspección, medido. No incluye andamio.',
   'El nivel de protección sale de la evaluación de riesgo. Lo proyecta y lo firma un matriculado.', 0.4, 'estimado'),
  ('OF-ELE-211', 'Cargador de vehículo eléctrico', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Cargador de pared de 7,4 kW con línea exclusiva de 15 m y protecciones.',
   'Verificá la potencia contratada y el tipo de diferencial que pide el fabricante.', 1, 'estimado'),
  ('OF-ELE-212', 'Iluminación exterior con columna', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Columna de 5 m con luminaria LED, base de hormigón, protección, jabalina y 12 m de línea subterránea. No incluye zanja.',
   'La base depende del suelo y del viento.', 1.5, 'estimado'),
  ('OF-ELE-213', 'Sensor de movimiento para luz', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Sensor conectado a una boca de iluminación existente y regulado.',
   'Se cuenta por sensor.', 9, 'estimado'),
  ('OF-ELE-214', 'Luminaria industrial tipo campana', 'u', '26 INSTALACIÓN ELÉCTRICA', 'Campana LED de 200 W colgada con linga de seguridad y conectada, con 6 m de cañería galvanizada y cable. No incluye plataforma ni andamio.',
   'Cantidad y altura según el cálculo de iluminación. Trabajo en altura: prever protecciones.', 6, 'estimado'),
  ('OF-EME-201', 'Ascensor electromecánico para edificio', 'u', '27 INSTALACIÓN DE ELECTROMECANICAS', 'Provisión y montaje por empresa de un ascensor de hasta 6 paradas, con ayuda de gremio. No incluye hueco, sala de máquinas ni línea eléctrica.',
   'Requiere permiso, conservador y libro de inspección. Pedí cotización: el valor es solo una previsión.', 0.2, 'estimado'),
  ('OF-EME-202', 'Modernización de ascensor existente', 'u', '27 INSTALACIÓN DE ELECTROMECANICAS', 'Cambio de control, máquina y puertas de un ascensor por empresa habilitada, con ayuda de gremio.',
   'El alcance lo define el conservador. Pedí cotización: el valor es solo una previsión.', 0.4, 'estimado'),
  ('OF-EME-203', 'Montacargas', 'u', '27 INSTALACIÓN DE ELECTROMECANICAS', 'Provisión y montaje por empresa de un montacargas de 2 paradas, con ayuda de gremio. No incluye hueco ni línea eléctrica.',
   'Uso exclusivo para cargas. Pedí cotización: el valor es solo una previsión.', 0.3, 'estimado'),
  ('OF-EME-204', 'Plataforma elevadora para accesibilidad', 'u', '27 INSTALACIÓN DE ELECTROMECANICAS', 'Provisión y montaje por empresa de una plataforma vertical de hasta 2 m de desnivel, con ayuda de gremio.',
   'Verificá si la normativa de accesibilidad la admite en tu caso, sobre todo en obra nueva. Pedí cotización: el valor es solo una previsión.', 0.5, 'estimado'),
  ('OF-EME-205', 'Portón levadizo automatizado', 'u', '27 INSTALACIÓN DE ELECTROMECANICAS', 'Portón levadizo de chapa con puerta y motor, amurado, conectado y regulado. No incluye pintura ni el toma.',
   'Referencia: 2,70 x 2,35 m. Debe tener freno o detección de obstáculos y apertura manual.', 0.75, 'estimado'),
  ('OF-CAL-201', 'Bomba de calor para pileta', 'u', '28 CALEFACCIÓN', 'Equipo conectado al circuito de filtrado, con llaves de desvío y línea eléctrica de 10 m con diferencial. No incluye base.',
   'La potencia depende del volumen y de si la pileta tiene manta.', 1, 'estimado'),
  ('OF-CAL-202', 'Toallero calefactor', 'u', '28 CALEFACCIÓN', 'Toallero eléctrico fijado a la pared y conectado a un toma existente.',
   'Respetá las distancias a la ducha que fija la norma eléctrica.', 6, 'estimado'),
  ('OF-CAL-203', 'Losa radiante eléctrica', 'm²', '28 CALEFACCIÓN', 'Manta calefactora sobre placa aislante, conectada y medida antes de taparla. No incluye carpeta, piso ni termostato.',
   'Se mide la superficie calefaccionada. Verificá la potencia contratada.', 22, 'estimado'),
  ('OF-CAL-204', 'Cortina de aire en acceso de local', 'u', '28 CALEFACCIÓN', 'Cortina de aire de 1,20 m sin calefacción, sobre la puerta, con línea eléctrica de 10 m y protección.',
   'El ancho tiene que cubrir la puerta.', 2.5, 'estimado'),
  ('OF-AAC-201', 'Colocación de split provisto por el cliente', 'u', '29 AIRE ACONDICIONADO', 'Colocar unidad interior y exterior de hasta 4.500 frigorías con 3 m de cañería, vacío y puesta en marcha. No incluye el equipo ni el toma.',
   'Los metros de más y el trabajo en altura van aparte.', 2, 'derivado'),
  ('OF-AAC-202', 'Equipo piso-techo', 'u', '29 AIRE ACONDICIONADO', 'Equipo inverter trifásico de 15.000 frigorías con 5 m de cañería, desagüe y puesta en marcha. No incluye la línea eléctrica.',
   'La capacidad sale del balance térmico. Necesita suministro trifásico.', 1, 'estimado'),
  ('OF-AAC-203', 'Equipo rooftop', 'u', '29 AIRE ACONDICIONADO', 'Equipo compacto de techo de 30.000 frigorías, izado, montado y puesto en marcha. No incluye base, conductos ni línea eléctrica.',
   'La capacidad sale del balance térmico. Verificá la estructura que lo sostiene. Pedí cotización.', 0.3, 'estimado'),
  ('OF-AAC-204', 'Sistema VRF por unidad interior', 'u', '29 AIRE ACONDICIONADO', 'Unidad interior con su parte de unidad exterior, cañerías y control, instalada por empresa, con ayuda de gremio.',
   'Se cuenta por unidad interior. Pedí cotización con proyecto.', 1, 'estimado'),
  ('OF-AAC-205', 'Conducto flexible aislado', 'ml', '29 AIRE ACONDICIONADO', 'Conducto flexible de 200 mm con abrazaderas y soportes, entre el conducto principal y la rejilla.',
   'Tramos cortos y estirados: cada curva resta caudal.', 25, 'estimado'),
  ('OF-AAC-206', 'Ventilación mecánica de local', 'u', '29 AIRE ACONDICIONADO', 'Extractor en línea con 8 m de conducto de chapa, dos rejillas, sombrerete y conexión eléctrica.',
   'Caudal según superficie, uso y normativa de habilitaciones: verificalo con el proyecto.', 0.8, 'estimado'),
  ('OF-AAC-207', 'Servicio y recarga de split', 'u', '29 AIRE ACONDICIONADO', 'Limpieza de unidad interior y exterior, control y carga de gas refrigerante.',
   'Si falta gas hay una pérdida: su reparación va aparte. Sin carga, el servicio cuesta bastante menos.', 4.5, 'estimado'),
  ('OF-COM-201', 'Cableado estructurado por puesto', 'u', '36 SISTEMAS DE COMUNICACIONES', 'Dos bocas de red categoría 6 con cable hasta el rack, caja, módulos y patch cords, probadas. No incluye rack ni equipos.',
   'Considera 30 m de cable por boca.', 4, 'estimado'),
  ('OF-COM-202', 'Montante de comunicaciones de edificio', 'ml', '36 SISTEMAS DE COMUNICACIONES', 'Dos caños de 63 mm vacíos con cajas de pase por piso y guía. No incluye cables ni pases en losa.',
   'Se mide la altura. Separada de la montante eléctrica.', 16, 'estimado'),
  ('OF-COM-203', 'Fibra óptica interior', 'ml', '36 SISTEMAS DE COMUNICACIONES', 'Cable de fibra tendido por cañería existente, con su parte de rosetas y conectores, medido.',
   'No doblar por debajo del radio mínimo del fabricante.', 45, 'estimado'),
  ('OF-COM-204', 'Portero de edificio por unidad', 'u', '36 SISTEMAS DE COMUNICACIONES', 'Teléfono o monitor de la unidad con su parte de frente, central y cableado.',
   'Se cuenta por unidad funcional.', 4, 'estimado');

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-SAN-201', 'OF-GR-SAN', 1), ('OF-SAN-201', 'OF-GR-AYU', 0.8889), ('OF-SAN-201', 'OF-MO-OE', 0.25), ('OF-SAN-201', 'OF-M-LLP', 3.75), ('OF-SAN-201', 'OF-M-ATF', 25), ('OF-SAN-201', 'OF-M-TF20', 21), ('OF-SAN-201', 'OF-M-APV', 7.1), ('OF-SAN-201', 'OF-M-ARF', 0.15), ('OF-SAN-201', 'OF-M-P110', 3.15), ('OF-SAN-201', 'OF-M-P40', 2.7), ('OF-SAN-201', 'OF-M-P50', 3.6), ('OF-SAN-201', 'OF-M-PPA', 1),
  ('OF-SAN-202', 'OF-GR-SAN', 0.4486), ('OF-SAN-202', 'OF-GR-AYU', 0.2834), ('OF-SAN-202', 'OF-MO-OE', 1), ('OF-SAN-202', 'OF-MO-AY', 0.2975), ('OF-SAN-202', 'OF-M-LLP', 3.5), ('OF-SAN-202', 'OF-M-ATF', 13), ('OF-SAN-202', 'OF-M-TF20', 6), ('OF-SAN-202', 'OF-M-P40', 1.5), ('OF-SAN-202', 'OF-M-APV', 4.5), ('OF-SAN-202', 'OF-M-SIF', 1), ('OF-SAN-202', 'OF-M-P50', 3.15), ('OF-SAN-202', 'OF-M-BAT', 1),
  ('OF-SAN-203', 'OF-GR-SAN', 1), ('OF-SAN-203', 'OF-GR-AYU', 1), ('OF-SAN-203', 'OF-M-LLP', 0.15), ('OF-SAN-203', 'OF-IN-M10', 1.05), ('OF-SAN-203', 'OF-IN-M49', 0.5),
  ('OF-SAN-204', 'OF-GR-SAN', 1), ('OF-SAN-204', 'OF-GR-AYU', 1), ('OF-SAN-204', 'OF-M-P110', 1.05), ('OF-SAN-204', 'OF-IN-M48', 0.6), ('OF-SAN-204', 'OF-IN-M49', 0.6),
  ('OF-SAN-205', 'OF-GR-SAN', 1), ('OF-SAN-205', 'OF-GR-AYU', 1), ('OF-SAN-205', 'OF-M-FLO', 1), ('OF-SAN-205', 'OF-M-LLP', 2), ('OF-SAN-205', 'OF-M-ATF', 6), ('OF-SAN-205', 'OF-M-TF25', 4), ('OF-SAN-205', 'OF-IN-M09', 1),
  ('OF-SAN-206', 'OF-GR-SAN', 1), ('OF-SAN-206', 'OF-GR-AYU', 1), ('OF-SAN-206', 'OF-M-APV', 2), ('OF-SAN-206', 'OF-M-P63', 1), ('OF-SAN-206', 'OF-M-ARG', 0.05), ('OF-SAN-206', 'OF-M-CEM', 10), ('OF-SAN-206', 'OF-IN-M08', 1),
  ('OF-SAN-207', 'OF-GR-SAN', 1), ('OF-SAN-207', 'OF-GR-AYU', 2), ('OF-SAN-207', 'OF-M-APV', 6), ('OF-SAN-207', 'OF-M-P110', 4), ('OF-SAN-207', 'OF-M-ARG', 0.5), ('OF-SAN-207', 'OF-M-CEM', 50), ('OF-SAN-207', 'OF-IN-M01', 1),
  ('OF-SAN-208', 'OF-GR-SAN', 1), ('OF-SAN-208', 'OF-GR-AYU', 0.5), ('OF-SAN-208', 'OF-M-FLX', 1), ('OF-SAN-208', 'OF-M-APV', 1), ('OF-SAN-208', 'OF-M-SIL', 0.3), ('OF-SAN-208', 'OF-M-FIJ', 4), ('OF-SAN-208', 'OF-IN-M02', 1),
  ('OF-SAN-209', 'OF-GR-SAN', 1), ('OF-SAN-209', 'OF-M-APV', 1), ('OF-SAN-209', 'OF-M-SIL', 0.3), ('OF-SAN-209', 'OF-M-FIJ', 4), ('OF-SAN-209', 'OF-IN-M03', 1), ('OF-SAN-209', 'OF-IN-M04', 1),
  ('OF-SAN-210', 'OF-GR-SAN', 1), ('OF-SAN-210', 'OF-GR-AYU', 0.5), ('OF-SAN-210', 'OF-M-FLX', 1), ('OF-SAN-210', 'OF-M-SIL', 0.3), ('OF-SAN-210', 'OF-M-FIJ', 4), ('OF-SAN-210', 'OF-IN-M05', 1), ('OF-SAN-210', 'OF-IN-M06', 1), ('OF-SAN-210', 'OF-IN-M50', 12),
  ('OF-SAN-211', 'OF-GR-SAN', 1), ('OF-SAN-211', 'OF-GR-AYU', 0.5), ('OF-SAN-211', 'OF-M-GDU', 1), ('OF-SAN-211', 'OF-M-SIL', 0.3), ('OF-SAN-211', 'OF-IN-M07', 1), ('OF-SAN-211', 'OF-IN-M06', 1), ('OF-SAN-211', 'OF-IN-M50', 16),
  ('OF-SAN-212', 'OF-MO-AY', 1), ('OF-SAN-212', 'OF-IN-S01', 1),
  ('OF-SAN-213', 'OF-GR-SAN', 1), ('OF-SAN-213', 'OF-GR-AYU', 1), ('OF-SAN-213', 'OF-M-ATF', 4), ('OF-SAN-213', 'OF-M-TF20', 1), ('OF-SAN-213', 'OF-M-CEM', 5), ('OF-SAN-213', 'OF-M-ARG', 0.015), ('OF-SAN-213', 'OF-M-BOL', 2),
  ('OF-SAN-214', 'OF-GR-SAN', 1), ('OF-SAN-214', 'OF-M-LLP', 2), ('OF-SAN-214', 'OF-M-ATF', 4), ('OF-SAN-214', 'OF-IN-M12', 1),
  ('OF-SAN-215', 'OF-GR-SAN', 1), ('OF-SAN-215', 'OF-GR-ELE', 0.25), ('OF-SAN-215', 'OF-M-TF25', 4), ('OF-SAN-215', 'OF-M-ATF', 5), ('OF-SAN-215', 'OF-M-FLX', 1), ('OF-SAN-215', 'OF-IN-M11', 1),
  ('OF-SAN-216', 'OF-GR-SAN', 1), ('OF-SAN-216', 'OF-GR-AYU', 1), ('OF-SAN-216', 'OF-GR-ELE', 0.2), ('OF-SAN-216', 'OF-M-TAN', 1), ('OF-SAN-216', 'OF-M-BPR', 1), ('OF-SAN-216', 'OF-M-P110', 6), ('OF-SAN-216', 'OF-M-APV', 6), ('OF-SAN-216', 'OF-M-TF25', 6), ('OF-SAN-216', 'OF-M-ATF', 8), ('OF-SAN-216', 'OF-M-LLP', 2), ('OF-SAN-216', 'OF-M-C25', 24), ('OF-SAN-216', 'OF-M-TER', 1), ('OF-SAN-216', 'OF-IN-M13', 1), ('OF-SAN-216', 'OF-IN-M53', 1), ('OF-SAN-216', 'OF-IN-M62', 8),
  ('OF-INC-201', 'OF-GR-SAN', 1), ('OF-INC-201', 'OF-GR-AYU', 1), ('OF-INC-201', 'OF-M-CAC', 3.5), ('OF-INC-201', 'OF-IN-M14', 1), ('OF-INC-201', 'OF-IN-M49', 1.5),
  ('OF-INC-202', 'OF-GR-SAN', 1), ('OF-INC-202', 'OF-GR-AYU', 1), ('OF-INC-202', 'OF-M-ESM', 0.05), ('OF-INC-202', 'OF-M-ANT', 0.03), ('OF-INC-202', 'OF-IN-M15', 1.05), ('OF-INC-202', 'OF-IN-M49', 0.5),
  ('OF-INC-203', 'OF-GR-SAN', 1), ('OF-INC-203', 'OF-GR-AYU', 1), ('OF-INC-203', 'OF-M-CEM', 20), ('OF-INC-203', 'OF-M-ARG', 0.06), ('OF-INC-203', 'OF-IN-M16', 1), ('OF-INC-203', 'OF-IN-M54', 1), ('OF-INC-203', 'OF-IN-M15', 1.5),
  ('OF-INC-204', 'OF-GR-SAN', 1), ('OF-INC-204', 'OF-GR-AYU', 1), ('OF-INC-204', 'OF-GR-ELE', 0.5), ('OF-INC-204', 'OF-IN-M17', 1), ('OF-INC-204', 'OF-IN-M15', 6), ('OF-INC-204', 'OF-IN-M26', 40),
  ('OF-INC-205', 'OF-GR-ELE', 1), ('OF-INC-205', 'OF-M-CJR', 2), ('OF-INC-205', 'OF-M-FIJ', 4), ('OF-INC-205', 'OF-IN-M18', 1), ('OF-INC-205', 'OF-IN-M19', 1), ('OF-INC-205', 'OF-IN-M55', 20), ('OF-INC-205', 'OF-IN-M62', 18),
  ('OF-INC-206', 'OF-MO-OE', 1), ('OF-INC-206', 'OF-DUR-M46', 0.5), ('OF-INC-206', 'OF-IN-M56', 0.1),
  ('OF-INC-207', 'OF-MO-AY', 1), ('OF-INC-207', 'OF-IN-S02', 1),
  ('OF-GAS-201', 'OF-GR-GAS', 1), ('OF-GAS-201', 'OF-GR-AYU', 1), ('OF-GAS-201', 'OF-M-AGA', 0.5), ('OF-GAS-201', 'OF-IN-M20', 1.05), ('OF-GAS-201', 'OF-IN-M57', 0.08),
  ('OF-GAS-202', 'OF-GR-ELE', 1), ('OF-GAS-202', 'OF-M-FIJ', 2), ('OF-GAS-202', 'OF-IN-M21', 1),
  ('OF-GAS-203', 'OF-GR-GAS', 1), ('OF-GAS-203', 'OF-GR-AYU', 1), ('OF-GAS-203', 'OF-M-GEP34', 10), ('OF-GAS-203', 'OF-M-AGA', 5), ('OF-GAS-203', 'OF-M-REG', 2), ('OF-GAS-203', 'OF-IN-S03', 1),
  ('OF-GAS-204', 'OF-MO-OF', 1), ('OF-GAS-204', 'OF-MO-AY', 1), ('OF-GAS-204', 'OF-GR-AYU', 0.7576), ('OF-GAS-204', 'OF-GR-GAS', 0.9091), ('OF-GAS-204', 'OF-M-AGA', 0.5), ('OF-GAS-204', 'OF-M-GEP34', 1.05), ('OF-GAS-204', 'OF-M-ARG', 0.0042), ('OF-GAS-204', 'OF-M-CEM', 1.5), ('OF-GAS-204', 'OF-IN-M57', 0.08),
  ('OF-ELE-201', 'OF-GR-ELE', 1), ('OF-ELE-201', 'OF-M-TER', 6), ('OF-ELE-201', 'OF-M-C40', 15), ('OF-ELE-201', 'OF-IN-M22', 1), ('OF-ELE-201', 'OF-IN-M23', 1), ('OF-ELE-201', 'OF-IN-M24', 1), ('OF-ELE-201', 'OF-IN-M26', 6), ('OF-ELE-201', 'OF-IN-M64', 1),
  ('OF-ELE-202', 'OF-GR-ELE', 1), ('OF-ELE-202', 'OF-GR-AYU', 1), ('OF-ELE-202', 'OF-IN-M25', 1), ('OF-ELE-202', 'OF-IN-M26', 6), ('OF-ELE-202', 'OF-IN-M58', 1),
  ('OF-ELE-203', 'OF-GR-ELE', 1), ('OF-ELE-203', 'OF-GR-AYU', 1), ('OF-ELE-203', 'OF-M-FIJ', 1), ('OF-ELE-203', 'OF-IN-M26', 3.15), ('OF-ELE-203', 'OF-IN-M63', 1.05),
  ('OF-ELE-204', 'OF-GR-ELE', 1), ('OF-ELE-204', 'OF-GR-AYU', 1), ('OF-ELE-204', 'OF-M-FIJ', 2), ('OF-ELE-204', 'OF-IN-M27', 1.05), ('OF-ELE-204', 'OF-IN-M26', 1.05), ('OF-ELE-204', 'OF-IN-M65', 0.7),
  ('OF-ELE-205', 'OF-GR-ELE', 1), ('OF-ELE-205', 'OF-M-FIJ', 2), ('OF-ELE-205', 'OF-IN-M28', 1.05),
  ('OF-ELE-206', 'OF-GR-ELE', 1), ('OF-ELE-206', 'OF-GR-AYU', 0.5), ('OF-ELE-206', 'OF-M-FIJ', 2), ('OF-ELE-206', 'OF-IN-M29', 1.05),
  ('OF-ELE-207', 'OF-GR-ELE', 1), ('OF-ELE-207', 'OF-GR-AYU', 0.5), ('OF-ELE-207', 'OF-M-C25', 21), ('OF-ELE-207', 'OF-M-MOD', 1),
  ('OF-ELE-208', 'OF-GR-ELE', 1), ('OF-ELE-208', 'OF-M-DIS', 1), ('OF-ELE-208', 'OF-M-TER', 2), ('OF-ELE-208', 'OF-M-C40', 4),
  ('OF-ELE-209', 'OF-GR-ELE', 1), ('OF-ELE-209', 'OF-M-TER', 1), ('OF-ELE-209', 'OF-IN-M30', 1), ('OF-ELE-209', 'OF-IN-M26', 1.5),
  ('OF-ELE-210', 'OF-GR-ELE', 1), ('OF-ELE-210', 'OF-GR-AYU', 1), ('OF-ELE-210', 'OF-M-JAB', 2), ('OF-ELE-210', 'OF-M-CIJ', 2), ('OF-ELE-210', 'OF-IN-M31', 1),
  ('OF-ELE-211', 'OF-GR-ELE', 1), ('OF-ELE-211', 'OF-M-FIJ', 4), ('OF-ELE-211', 'OF-IN-M32', 1), ('OF-ELE-211', 'OF-IN-M60', 15.75), ('OF-ELE-211', 'OF-IN-M63', 15.75), ('OF-ELE-211', 'OF-IN-M58', 1), ('OF-ELE-211', 'OF-IN-M59', 1),
  ('OF-ELE-212', 'OF-GR-ELE', 1), ('OF-ELE-212', 'OF-GR-AYU', 1), ('OF-ELE-212', 'OF-M-H21', 0.25), ('OF-ELE-212', 'OF-M-TER', 1), ('OF-ELE-212', 'OF-M-JAB', 1), ('OF-ELE-212', 'OF-IN-M33', 1), ('OF-ELE-212', 'OF-IN-M61', 12.6), ('OF-ELE-212', 'OF-IN-M62', 12.6),
  ('OF-ELE-213', 'OF-GR-ELE', 1), ('OF-ELE-213', 'OF-M-C15', 3), ('OF-ELE-213', 'OF-M-FIJ', 2), ('OF-ELE-213', 'OF-IN-M34', 1),
  ('OF-ELE-214', 'OF-GR-ELE', 1), ('OF-ELE-214', 'OF-GR-AYU', 0.5), ('OF-ELE-214', 'OF-M-C15', 19), ('OF-ELE-214', 'OF-M-FIJ', 3), ('OF-ELE-214', 'OF-IN-M35', 1), ('OF-ELE-214', 'OF-IN-M29', 6.3), ('OF-ELE-214', 'OF-IN-M66', 1),
  ('OF-EME-201', 'OF-MO-OF', 1), ('OF-EME-201', 'OF-MO-AY', 1), ('OF-EME-201', 'OF-IN-S04', 1),
  ('OF-EME-202', 'OF-MO-OF', 1), ('OF-EME-202', 'OF-MO-AY', 1), ('OF-EME-202', 'OF-IN-S05', 1),
  ('OF-EME-203', 'OF-MO-OF', 1), ('OF-EME-203', 'OF-MO-AY', 1), ('OF-EME-203', 'OF-IN-S06', 1),
  ('OF-EME-204', 'OF-MO-OF', 1), ('OF-EME-204', 'OF-MO-AY', 1), ('OF-EME-204', 'OF-IN-S07', 1),
  ('OF-EME-205', 'OF-GR-HER', 1), ('OF-EME-205', 'OF-GR-AYU', 1), ('OF-EME-205', 'OF-GR-ELE', 0.3), ('OF-EME-205', 'OF-M-C25', 30), ('OF-EME-205', 'OF-M-COR', 10), ('OF-EME-205', 'OF-M-FIJ', 12), ('OF-EME-205', 'OF-M-CEM', 15), ('OF-EME-205', 'OF-M-ARG', 0.04), ('OF-EME-205', 'OF-IN-M36', 1),
  ('OF-CAL-201', 'OF-GR-SAN', 1), ('OF-CAL-201', 'OF-GR-ELE', 0.5), ('OF-CAL-201', 'OF-M-TER', 1), ('OF-CAL-201', 'OF-M-DIS', 1), ('OF-CAL-201', 'OF-IN-M37', 1), ('OF-CAL-201', 'OF-IN-M51', 8), ('OF-CAL-201', 'OF-IN-M52', 3), ('OF-CAL-201', 'OF-IN-M60', 10.5), ('OF-CAL-201', 'OF-IN-M63', 10.5),
  ('OF-CAL-202', 'OF-GR-ELE', 1), ('OF-CAL-202', 'OF-M-FIJ', 4), ('OF-CAL-202', 'OF-IN-M38', 1),
  ('OF-CAL-203', 'OF-GR-ELE', 1), ('OF-CAL-203', 'OF-GR-AYU', 1), ('OF-CAL-203', 'OF-M-EPR', 1.05), ('OF-CAL-203', 'OF-IN-M39', 1),
  ('OF-CAL-204', 'OF-GR-ELE', 1), ('OF-CAL-204', 'OF-GR-AYU', 1), ('OF-CAL-204', 'OF-M-C25', 31.5), ('OF-CAL-204', 'OF-M-COR', 10.5), ('OF-CAL-204', 'OF-M-TER', 1), ('OF-CAL-204', 'OF-M-FIJ', 8), ('OF-CAL-204', 'OF-IN-M40', 1),
  ('OF-AAC-201', 'OF-GR-AAC', 1), ('OF-AAC-201', 'OF-GR-AYU', 1), ('OF-AAC-201', 'OF-M-SOP', 1), ('OF-AAC-201', 'OF-M-FIJ', 8), ('OF-AAC-201', 'OF-M-CU', 3), ('OF-AAC-201', 'OF-M-P40', 2), ('OF-AAC-201', 'OF-M-APV', 1), ('OF-AAC-201', 'OF-IN-M69', 4),
  ('OF-AAC-202', 'OF-GR-AAC', 1), ('OF-AAC-202', 'OF-GR-AYU', 1), ('OF-AAC-202', 'OF-M-FIJ', 10), ('OF-AAC-202', 'OF-M-P40', 4), ('OF-AAC-202', 'OF-M-APV', 3), ('OF-AAC-202', 'OF-IN-M41', 1), ('OF-AAC-202', 'OF-IN-M67', 5), ('OF-AAC-202', 'OF-IN-M69', 7), ('OF-AAC-202', 'OF-IN-M68', 1),
  ('OF-AAC-203', 'OF-GR-AAC', 1), ('OF-AAC-203', 'OF-GR-AYU', 1), ('OF-AAC-203', 'OF-GR-ELE', 0.3), ('OF-AAC-203', 'OF-OG-S03', 4), ('OF-AAC-203', 'OF-M-SEL', 2), ('OF-AAC-203', 'OF-IN-M42', 1),
  ('OF-AAC-204', 'OF-GR-AYU', 1), ('OF-AAC-204', 'OF-IN-S08', 1),
  ('OF-AAC-205', 'OF-GR-AAC', 1), ('OF-AAC-205', 'OF-GR-AYU', 1), ('OF-AAC-205', 'OF-M-FIJ', 1), ('OF-AAC-205', 'OF-IN-M43', 1.05),
  ('OF-AAC-206', 'OF-GR-AAC', 1), ('OF-AAC-206', 'OF-GR-AYU', 1), ('OF-AAC-206', 'OF-GR-ELE', 0.3), ('OF-AAC-206', 'OF-M-CHG', 8.4), ('OF-AAC-206', 'OF-M-RIA', 2), ('OF-AAC-206', 'OF-M-SOM', 1), ('OF-AAC-206', 'OF-M-C25', 30), ('OF-AAC-206', 'OF-M-COR', 10), ('OF-AAC-206', 'OF-M-TER', 1), ('OF-AAC-206', 'OF-M-SEL', 0.5), ('OF-AAC-206', 'OF-M-FIJ', 8), ('OF-AAC-206', 'OF-IN-M44', 1),
  ('OF-AAC-207', 'OF-GR-AAC', 1), ('OF-AAC-207', 'OF-GR-AYU', 0.5), ('OF-AAC-207', 'OF-IN-S09', 1),
  ('OF-COM-201', 'OF-GR-ELE', 1), ('OF-COM-201', 'OF-GR-AYU', 0.5), ('OF-COM-201', 'OF-M-UTP', 60), ('OF-COM-201', 'OF-M-RJ', 2), ('OF-COM-201', 'OF-M-COR', 12), ('OF-COM-201', 'OF-M-CJR', 1), ('OF-COM-201', 'OF-IN-M45', 4),
  ('OF-COM-202', 'OF-GR-ELE', 1), ('OF-COM-202', 'OF-GR-AYU', 1), ('OF-COM-202', 'OF-M-P63', 2.1), ('OF-COM-202', 'OF-M-APV', 0.4), ('OF-COM-202', 'OF-M-FIJ', 2), ('OF-COM-202', 'OF-IN-M70', 0.35),
  ('OF-COM-203', 'OF-GR-ELE', 1), ('OF-COM-203', 'OF-IN-M46', 1.05), ('OF-COM-203', 'OF-IN-M47', 0.05),
  ('OF-COM-204', 'OF-GR-ELE', 1), ('OF-COM-204', 'OF-GR-AYU', 0.5), ('OF-COM-204', 'OF-M-UTP', 25), ('OF-COM-204', 'OF-M-COR', 8), ('OF-COM-204', 'OF-M-CJR', 1), ('OF-COM-204', 'OF-IN-M71', 1);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Instalaciones: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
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
    RAISE EXCEPTION 'Instalaciones: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0,
              '["base-maestra","instalaciones"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-instalaciones', 'rendimiento', t.basis), true)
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
