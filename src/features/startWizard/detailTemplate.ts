import type { QuickTemplate, V } from '../quickBudget/types';

/**
 * Tareas que piden los detalles constructivos y que las plantillas por rubro no traen.
 * `saz` y `atl`: superficie del techo plano y si lleva aislación. `vzc`, `slz` y `zar`: volumen y
 * superficie de apoyo de la zapata corrida y si va armada. `seps`: losa de viguetas con telgopor.
 */
export const DETAIL_TEMPLATE: QuickTemplate = {
  id: 'detalles-constructivos',
  name: 'Detalles constructivos',
  description: '',
  inputs: [],
  calcs: [],
  rubros: [
    { rubro: '04 FUNDACIONES · Otras soluciones', tasks: [
      { name: 'Hormigón de limpieza', includes: 'Capa fina de hormigón pobre en el fondo de la excavación para apoyar el cimiento limpio.', scope: 'e = 5 cm', unit: 'm²', qty: (v: V) => v.slz, include: (v: V) => v.zar === 1, code: 'OF-FUN-001' },
      { name: 'Zapata corrida de hormigón armado', includes: 'Cimiento continuo de hormigón con hierros a lo largo del muro.', scope: 'Medidas y armadura según cálculo', unit: 'm³', qty: (v: V) => v.vzc, include: (v: V) => v.zar === 1, code: 'OF-FUN-104' },
    ] },
    { rubro: '05 ESTRUCTURAS RESISTENTES · Losas', tasks: [
      { name: 'Losa de viguetas y bloques de poliestireno', includes: 'Viguetas pretensadas con ladrillos de telgopor y su apuntalamiento. La capa de compresión con malla va aparte.', scope: 'Vigueta según tabla del fabricante', unit: 'm²', qty: (v: V) => v.seps, include: (v: V) => v.seps > 0, code: 'OF-EST-208' },
    ] },
    { rubro: '16 CUBIERTAS · AZOTEA (losa)', tasks: [
      { name: 'Barrera de vapor en techos', includes: 'Film de polietileno sobre la losa: frena la humedad del interior antes de que llegue a la aislación.', scope: 'Bajo la aislación térmica', unit: 'm²', qty: (v: V) => v.saz, include: (v: V) => v.atl === 1, code: 'OF-CUB-213' },
      { name: 'Aislación térmica sobre losa', includes: 'Placas de telgopor sobre la losa para que el ambiente no se caliente ni se enfríe tanto.', scope: 'Poliestireno expandido 3 cm', unit: 'm²', qty: (v: V) => v.saz, include: (v: V) => v.atl === 1, code: 'OF-CUB-020' },
    ] },
  ],
};
