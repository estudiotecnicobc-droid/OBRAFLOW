import type { QuickTemplate } from '../quickBudget/types';

/** Código que solo existe si el Catálogo ObraFlow ya tiene los APU de steel frame. */
export const STEEL_MARKER_CODE = 'OF-STF-101';

/**
 * Obra gruesa en steel frame: reemplaza a la estructura de H°A°, la mampostería exterior y los
 * revoques. Las medidas llegan calculadas desde `obraModel`.
 */
export const STEEL_TEMPLATE: QuickTemplate = {
  id: 'steel-frame',
  name: 'Steel frame',
  description: 'Paneles portantes de perfiles galvanizados con sus placas y aislaciones.',
  inputs: [
    { key: 'sext', label: 'Muro exterior neto', kind: 'number', default: 0, unit: 'm²' },
    { key: 'spor', label: 'Muros portantes interiores', kind: 'number', default: 0, unit: 'm²' },
    { key: 'sent', label: 'Entrepiso', kind: 'number', default: 0, unit: 'm²' },
    { key: 'shum', label: 'Emplacado en locales húmedos', kind: 'number', default: 0, unit: 'm²' },
    { key: 'pl', label: 'Plantas', kind: 'number', default: 1, unit: 'u' },
    { key: 'ter', label: 'Terminación exterior', kind: 'option', default: 1, unit: '' },
  ],
  calcs: [
    { key: 'semp', label: 'Emplacado interior', unit: 'm²', fn: v => Math.max(0, v.sext + 2 * v.spor - v.shum) },
  ],
  rubros: [
    { rubro: '05 ESTRUCTURAS RESISTENTES · Steel frame', tasks: [
      { name: 'Estructura de muros portantes en steel frame', includes: 'Paneles de perfiles galvanizados PGC y PGU de 100 mm con montantes cada 40 cm, dinteles, flejes y anclajes a la fundación.', scope: 'Superficie de muro descontando aberturas', unit: 'm²', qty: v => v.sext + v.spor, include: v => v.sext + v.spor > 0, code: 'OF-STF-101', note: 'La separación y el espesor de los perfiles los define el cálculo estructural.' },
      { name: 'Entrepiso seco en steel frame', includes: 'Vigas PGC de 200 mm cada 40 cm, cenefas PGU y placa OSB de 18 mm atornillada.', scope: 'Superficie de entrepiso', unit: 'm²', qty: v => v.sent, include: v => v.sent > 0, code: 'OF-STF-106', note: 'Para luces de hasta unos 4 m; lo define el cálculo estructural.' },
    ] },
    { rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS · Steel frame', tasks: [
      { name: 'Placa OSB de rigidización en muros', includes: 'Placa OSB estructural de 11,1 mm atornillada a la cara exterior de los paneles.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.sext > 0, code: 'OF-STF-102' },
    ] },
    { rubro: '07 AISLACIONES EN MUROS · Steel frame', tasks: [
      { name: 'Lana de vidrio 100 mm en muros de steel frame', includes: 'Lana de vidrio de 100 mm con barrera de vapor entre los montantes de los muros exteriores.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.sext > 0, code: 'OF-STF-103' },
    ] },
    { rubro: '14 REVESTIMIENTOS · Steel frame', tasks: [
      { name: 'Barrera de agua y viento (Durlock)', includes: 'Membrana respirable sobre la placa OSB: frena el agua y el viento y deja salir el vapor.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.sext > 0, code: 'OF-DUR-903' },
      { name: 'Aislación EIFS sobre placa OSB', includes: 'Placas de EPS pegadas y fijadas sobre la barrera, con base coat y malla de fibra de vidrio.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.ter === 1 && v.sext > 0, code: 'OF-STF-107' },
      { name: 'Superboard exterior (junta vista) (Durlock)', includes: 'Placa cementicia con junta a la vista sobre perfiles omega.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.ter === 2 && v.sext > 0, code: 'OF-DUR-065' },
      { name: 'Cedral solapado horizontal (Durlock)', includes: 'Siding cementicio símil madera, solapado, sobre perfiles omega.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.ter === 3 && v.sext > 0, code: 'OF-DUR-062' },
    ] },
    { rubro: '08 REVOQUES · Steel frame', tasks: [
      { name: 'Revestimiento plástico texturado', includes: 'Terminación texturada con color sobre el EIFS. No lleva pintura.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.ter === 1 && v.sext > 0, code: 'OF-REV-106' },
      { name: 'Andamio tubular', includes: 'Alquiler, armado y desarmado de andamio para trabajar en la fachada.', scope: 'Muro exterior neto', unit: 'm²', qty: v => v.sext, include: v => v.pl >= 2, code: 'OF-AUX-001' },
    ] },
    { rubro: '15 YESERIA · Steel frame', tasks: [
      { name: 'Emplacado interior sobre steel frame', includes: 'Placa de yeso de 12,5 mm atornillada a los montantes. El masillado y la pintura van aparte.', scope: 'Cara interior de muros exteriores y ambas caras de portantes interiores', unit: 'm²', qty: v => v.semp, include: v => v.semp > 0, code: 'OF-STF-104' },
      { name: 'Emplacado interior resistente a la humedad sobre steel frame', includes: 'Placa verde de 12,5 mm en baños, cocina y lavadero.', scope: 'Locales húmedos', unit: 'm²', qty: v => v.shum, include: v => v.shum > 0, code: 'OF-STF-105' },
    ] },
  ],
};
