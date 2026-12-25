import type { QuickTemplate } from '../quickBudget/types';

/**
 * Tareas propias de una reforma: retiros, vanos, humedad y lo que se aprovecha o compra el cliente.
 * Las medidas llegan calculadas desde `obraModel`, que saca las tareas de obra nueva a las que
 * reemplazan. Las que tienen `include: false` se ofrecen para sumar a mano.
 */
export const REFORM_TEMPLATE: QuickTemplate = {
  id: 'reforma',
  name: 'Reforma',
  description: 'Retiros, vanos, humedad y materiales provistos por el cliente.',
  inputs: [
    { key: 'dh', label: 'Tabique de ladrillo hueco a demoler', kind: 'number', default: 0, unit: 'm²' },
    { key: 'dy', label: 'Tabique de placa de yeso a demoler', kind: 'number', default: 0, unit: 'm²' },
    { key: 'pc', label: 'Piso a picar, sin contrapiso', kind: 'number', default: 0, unit: 'm²' },
    { key: 'pm', label: 'Piso de madera o flotante a levantar', kind: 'number', default: 0, unit: 'm²' },
    { key: 'pv', label: 'Alfombra o vinílico a levantar', kind: 'number', default: 0, unit: 'm²' },
    { key: 'cp', label: 'Contrapiso a picar aparte', kind: 'number', default: 0, unit: 'm²' },
    { key: 'bn', label: 'Baños a desmontar', kind: 'number', default: 0, unit: 'u' },
    { key: 'vab', label: 'Vanos en pared común', kind: 'number', default: 0, unit: 'u' },
    { key: 'vpo', label: 'Vanos en pared portante', kind: 'number', default: 0, unit: 'u' },
    { key: 'sci', label: 'Vanos a tapar', kind: 'number', default: 0, unit: 'm²' },
    { key: 'hum', label: 'Pared con humedad', kind: 'number', default: 0, unit: 'm²' },
    { key: 'rvp', label: 'Revestimiento provisto', kind: 'number', default: 0, unit: 'm²' },
    { key: 'vcl', label: 'Ventanas provistas', kind: 'number', default: 0, unit: 'u' },
    { key: 'rec', label: 'Bocas a recablear', kind: 'number', default: 0, unit: 'u' },
    { key: 'tab', label: 'Tableros a adecuar', kind: 'number', default: 0, unit: 'u' },
    { key: 'spl', label: 'Equipos split provistos', kind: 'number', default: 0, unit: 'u' },
  ],
  calcs: [],
  rubros: [
    { rubro: '01 DEMOLICIONES · Retiros de la reforma', tasks: [
      { name: 'Demolición de tabique de ladrillo hueco', includes: 'Tirar el tabique de ladrillo hueco con sus revoques y embolsar.', scope: 'Largo por altura', unit: 'm²', qty: v => v.dh, include: v => v.dh > 0, code: 'OF-DEM-201' },
      { name: 'Demolición de tabique de placa de yeso', includes: 'Desarmar placas y perfiles y embolsar.', scope: 'Largo por altura', unit: 'm²', qty: v => v.dy, include: v => v.dy > 0, code: 'OF-DEM-202' },
      { name: 'Picado de piso existente', includes: 'Romper y sacar el piso con su mezcla, dejando el contrapiso.', scope: 'Superficie de piso', unit: 'm²', qty: v => v.pc, include: v => v.pc > 0, code: 'OF-DEM-007' },
      { name: 'Retiro de piso de madera o flotante', includes: 'Levantar el piso de madera o flotante con sus zócalos y embolsar.', scope: 'Ambientes secos', unit: 'm²', qty: v => v.pm, include: v => v.pm > 0, code: 'OF-DEM-205' },
      { name: 'Retiro de alfombra o piso vinílico', includes: 'Levantar la alfombra o el vinílico y rasquetear el adhesivo.', scope: 'Ambientes secos', unit: 'm²', qty: v => v.pv, include: v => v.pv > 0, code: 'OF-DEM-206' },
      { name: 'Picado de contrapiso', includes: 'Romper y sacar el contrapiso hasta la base, para hacerlo nuevo.', scope: 'Donde el piso se levanta aparte', unit: 'm²', qty: v => v.cp, include: v => v.cp > 0, code: 'OF-DEM-008' },
      { name: 'Retiro de inodoro, bidet y lavatorio', includes: 'Sacar los artefactos de cada baño y tapar las salidas.', scope: 'Por baño', unit: 'u', qty: v => v.bn, include: v => v.bn > 0, code: 'OF-DEM-208' },
      { name: 'Apertura de vano en muro existente', includes: 'Abrir el hueco en una pared que no sostiene techo ni losa. El dintel va aparte.', scope: 'Por vano', unit: 'u', qty: v => v.vab, include: v => v.vab > 0, code: 'OF-DEM-020' },
      { name: 'Demolición de escalera de hormigón', includes: 'Demoler una escalera recta de un tramo, con apuntalamiento.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-DEM-203', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Retiro de tanque de reserva', includes: 'Vaciar, desconectar y bajar el tanque viejo.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-DEM-209', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Perforación con mecha copa en hormigón', includes: 'Agujero redondo de hasta 110 mm en losa o tabique de hormigón.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-DEM-210', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Corte con disco diamantado', includes: 'Corte recto en contrapiso, carpeta o pared.', scope: 'Se suma a mano', unit: 'ml', qty: 1, include: false, code: 'OF-DEM-211', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '05 ESTRUCTURAS RESISTENTES · Vanos', tasks: [
      { name: 'Dintel en vano de puerta existente', includes: 'Refuerzo que se coloca antes de abrir la pared.', scope: 'Uno por vano', unit: 'u', qty: v => v.vab, include: v => v.vab > 0, code: 'OF-EST-004' },
      { name: 'Apertura de vano en muro portante con dintel metálico', includes: 'Apuntalar, colocar dos perfiles, demoler el vano de hasta 1,50 m y terminar los bordes.', scope: 'Por vano', unit: 'u', qty: v => v.vpo, include: v => v.vpo > 0, code: 'OF-EST-226', note: 'Los perfiles y el apuntalamiento los define el cálculo estructural.' },
    ] },
    { rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS · Vanos', tasks: [
      { name: 'Cierre de vano con mampostería', includes: 'Tapar la puerta o ventana con ladrillo, trabado a la pared. Los revoques van aparte.', scope: '1,60 m² por vano', unit: 'm²', qty: v => v.sci, include: v => v.sci > 0, code: 'OF-MAM-212' },
      { name: 'Mocheta y ajuste de vano', includes: 'Rehacer el borde de la pared para ajustarla a la abertura nueva.', scope: 'Se suma a mano', unit: 'ml', qty: 1, include: false, code: 'OF-MAM-213', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Tabique de ladrillo común de canto (panderete)', includes: 'Pared fina de ladrillo para cerrar una bañera o un pleno.', scope: 'Se suma a mano', unit: 'm²', qty: 1, include: false, code: 'OF-MAM-209', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '08 REVOQUES · Humedad', tasks: [
      { name: 'Reparación de humedad de cimientos en muro', includes: 'Picar hasta el ladrillo y rehacer azotado hidrófugo, revoque grueso y fino.', scope: 'Pared afectada', unit: 'm²', qty: v => v.hum, include: v => v.hum > 0, code: 'OF-REV-205', note: 'Si la humedad sube desde el cimiento, hay que cortar también la causa.' },
    ] },
    { rubro: '09 CONTRAPISOS · Baños', tasks: [
      { name: 'Relleno liviano en baños bajo nivel', includes: 'Relleno con perlas de poliestireno y cemento donde la losa del baño está más baja.', scope: 'Se suma a mano', unit: 'm³', qty: 1, include: false, code: 'OF-CON-203', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '11 PISOS · Reparación', tasks: [
      { name: 'Reparación de piso con reposición de piezas', includes: 'Cambiar las piezas rotas de un piso que queda. No incluye las piezas.', scope: 'Se suma a mano', unit: 'm²', qty: 1, include: false, code: 'OF-PIS-210', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '13 CIELORRASOS · Reparación', tasks: [
      { name: 'Reparación de cielorraso de placa de yeso', includes: 'Cortar la parte dañada, reponer la placa y masillar.', scope: 'Se suma a mano', unit: 'm²', qty: 1, include: false, code: 'OF-CIE-203', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Cielorraso a la cal bajo losa', includes: 'Azotado, grueso y fino a la cal bajo losa.', scope: 'Se suma a mano', unit: 'm²', qty: 1, include: false, code: 'OF-CIE-204', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '14 REVESTIMIENTOS · Provistos por el cliente', tasks: [
      { name: 'Colocación de revestimiento provisto por el cliente', includes: 'Colocar en la pared las piezas que comprás vos, con adhesivo y pastina.', scope: 'Paredes de baño', unit: 'm²', qty: v => v.rvp, include: v => v.rvp > 0, code: 'OF-RVE-201' },
    ] },
    { rubro: '17 CARPINTERÍA METÁLICA Y DE PVC · Provistas por el cliente', tasks: [
      { name: 'Colocación de aberturas provistas por el cliente', includes: 'Presentar, nivelar, fijar y sellar cada ventana que comprás vos.', scope: 'Hasta 3 m² cada una', unit: 'u', qty: v => v.vcl, include: v => v.vcl > 0, code: 'OF-ABE-207' },
      { name: 'Puerta de aluminio para baño', includes: 'Puerta ciega de aluminio de 0,70 m con marco y cerradura.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-ABE-206', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '18 CARPINTERÍA DE MADERA · Alternativas', tasks: [
      { name: 'Puerta corrediza tipo granero', includes: 'Puerta colgada de un riel a la vista, con herrajes.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-CMA-202', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Puerta plegadiza', includes: 'Puerta plegadiza de PVC, cortada a medida.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-CMA-203', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Restauración de abertura de madera', includes: 'Reparar, lijar y pintar una puerta o ventana de madera que queda.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-CMA-204', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '23 INSTALACIÓN SANITARIA · Reparación', tasks: [
      { name: 'Reparación de pérdida de agua', includes: 'Picar, cambiar un tramo corto de caño, probar y cerrar.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-SAN-213', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '25 INSTALACIÓN DE GAS · Reparación', tasks: [
      { name: 'Reemplazo de cañería de gas', includes: 'Abrir la canaleta, colocar cañería nueva con prueba de hermeticidad y cerrar. La hace un gasista matriculado.', scope: 'Se suma a mano', unit: 'ml', qty: 1, include: false, code: 'OF-GAS-204', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '26 INSTALACIÓN ELÉCTRICA · Aprovechar lo existente', tasks: [
      { name: 'Recableado de instalación existente', includes: 'Sacar los cables viejos, pasar nuevos por los caños que ya están y cambiar el módulo.', scope: 'Por boca', unit: 'u', qty: v => v.rec, include: v => v.rec > 0, code: 'OF-ELE-207' },
      { name: 'Adecuación de tablero con disyuntor', includes: 'Agregar disyuntor y dos térmicas en el tablero que queda, ordenar y rotular.', scope: 'Un tablero', unit: 'u', qty: v => v.tab, include: v => v.tab > 0, code: 'OF-ELE-208', note: 'Requiere que el tablero tenga lugar y esté en buen estado.' },
      { name: 'Cable canal a la vista', includes: 'Cable canal fijado a la pared, sin romper. No incluye los cables.', scope: 'Se suma a mano', unit: 'ml', qty: 1, include: false, code: 'OF-ELE-205', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
    { rubro: '29 AIRE ACONDICIONADO · Provisto por el cliente', tasks: [
      { name: 'Colocación de split provisto por el cliente', includes: 'Colocar el equipo que comprás vos, con 3 m de cañería, vacío y puesta en marcha.', scope: 'Por equipo', unit: 'u', qty: v => v.spl, include: v => v.spl > 0, code: 'OF-AAC-201' },
    ] },
    { rubro: '34 PINTURA · Reparación', tasks: [
      { name: 'Tratamiento de humedad con pintura bloqueadora', includes: 'Fungicida y dos manos de pintura bloqueadora de humedad.', scope: 'Se suma a mano', unit: 'm²', qty: 1, include: false, code: 'OF-PIN-205', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Pintura de machimbre y vigas de madera', includes: 'Lijar y dar dos manos de impregnante o barniz en techos y vigas a la vista.', scope: 'Se suma a mano', unit: 'm²', qty: 1, include: false, code: 'OF-PIN-204', note: 'Si la necesitás, tildala y poné la cantidad.' },
      { name: 'Pintura de radiadores', includes: 'Limpiar, lijar y pintar un radiador sin desmontarlo.', scope: 'Se suma a mano', unit: 'u', qty: 1, include: false, code: 'OF-PIN-203', note: 'Si la necesitás, tildala y poné la cantidad.' },
    ] },
  ],
};
