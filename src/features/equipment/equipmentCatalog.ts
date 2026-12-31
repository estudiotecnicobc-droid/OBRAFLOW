export type EquipmentUnit = 'dia' | 'mes' | 'm2-mes';

export interface EquipmentRental {
  /** Comienzo del nombre del insumo en el Catálogo ObraFlow, sin tildes y en minúscula. */
  material: string;
  unit: EquipmentUnit;
}

export interface EquipmentRef {
  id: string;
  name: string;
  /** Precio de compra de referencia, final. null = sin precio relevado. */
  price: number | null;
  /** Vida útil en días de uso. */
  lifeDays: number;
  daysPerYear: number;
  /** Parte del precio que se recupera al final de la vida útil. */
  residual: number;
  /** Reparaciones, como parte de la amortización. */
  repairs: number;
  rentals: EquipmentRental[];
}

/** Días de desgaste que cobra una unidad de alquiler. El catálogo cotiza el cuerpo de andamio a 10 m². */
export const UNIT_DAYS: Record<EquipmentUnit, number> = { dia: 1, mes: 30, 'm2-mes': 3 };

/** Interés anual sobre la mitad del precio (Res. Conj. 681/2002 y 199/2002). */
export const CAPITAL_RATE = 0.07;

/**
 * Máquinas que hoy usan los APU del Catálogo ObraFlow. Precios de compra relevados el 29-dic-2026;
 * vida útil y uso anual, estimados. Detalle: docs/specs/maquinas-por-obra.md.
 */
export const EQUIPMENT: EquipmentRef[] = [
  { id: 'hormigonera', name: 'Hormigonera', price: 552243, lifeDays: 600, daysPerYear: 120, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de hormigonera', unit: 'dia' }] },
  { id: 'vibrador', name: 'Vibrador de hormigón', price: 530273, lifeDays: 500, daysPerYear: 60, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de vibrador', unit: 'dia' }] },
  { id: 'regla-vibradora', name: 'Regla vibradora', price: 1139990, lifeDays: 400, daysPerYear: 40, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de regla vibradora', unit: 'dia' }] },
  { id: 'allanadora', name: 'Allanadora de pisos', price: 2355230, lifeDays: 800, daysPerYear: 60, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de llana mecanica', unit: 'dia' }] },
  { id: 'martillo', name: 'Martillo demoledor', price: 316251, lifeDays: 300, daysPerYear: 80, residual: 0, repairs: 0.6, rentals: [{ material: 'alquiler de martillo demoledor', unit: 'dia' }] },
  { id: 'rotomartillo', name: 'Taladro percutor', price: 301555, lifeDays: 400, daysPerYear: 150, residual: 0, repairs: 0.6, rentals: [{ material: 'alquiler de taladro percutor', unit: 'dia' }] },
  { id: 'amoladora', name: 'Amoladora grande', price: 300000, lifeDays: 400, daysPerYear: 120, residual: 0, repairs: 0.6, rentals: [{ material: 'alquiler de sierra o amoladora', unit: 'dia' }] },
  { id: 'placa', name: 'Placa compactadora', price: 1224679, lifeDays: 600, daysPerYear: 60, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de placa vibrante', unit: 'dia' }] },
  { id: 'bomba', name: 'Bomba para sacar agua', price: 142549, lifeDays: 300, daysPerYear: 60, residual: 0, repairs: 0.6, rentals: [{ material: 'alquiler de bomba de achique', unit: 'dia' }] },
  { id: 'hidrolavadora', name: 'Hidrolavadora', price: 157000, lifeDays: 200, daysPerYear: 60, residual: 0, repairs: 0.6, rentals: [{ material: 'alquiler de hidrolavadora', unit: 'dia' }] },
  { id: 'andamio', name: 'Andamio', price: 246737, lifeDays: 2500, daysPerYear: 250, residual: 0.1, repairs: 0.1, rentals: [{ material: 'alquiler de andamio tubular (cuerpo por mes)', unit: 'mes' }, { material: 'alquiler de andamio tubular (por mes)', unit: 'm2-mes' }] },
  { id: 'puntales', name: 'Puntales', price: 65628, lifeDays: 2000, daysPerYear: 250, residual: 0.1, repairs: 0.1, rentals: [{ material: 'puntal metalico regulable', unit: 'mes' }] },
  { id: 'guinche', name: 'Guinche', price: 900000, lifeDays: 1000, daysPerYear: 80, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de guinche', unit: 'dia' }] },
  { id: 'pulidora', name: 'Pulidora de pisos', price: null, lifeDays: 600, daysPerYear: 100, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de pulidora de pisos', unit: 'dia' }] },
  { id: 'lijadora-pisos', name: 'Lijadora de pisos', price: null, lifeDays: 600, daysPerYear: 100, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de lijadora de pisos', unit: 'dia' }] },
  { id: 'proyectora', name: 'Proyectora de revoque', price: null, lifeDays: 600, daysPerYear: 100, residual: 0.1, repairs: 0.6, rentals: [{ material: 'alquiler de maquina proyectora', unit: 'dia' }] },
];
