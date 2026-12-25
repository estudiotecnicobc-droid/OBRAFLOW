import type { LaborCategory, MasterTask } from '../../../types';
import { calculateHourlyLaborCost } from '../../../services/calculationService';
import { MASTER_WORKDAY_HOURS } from '../../../services/masterTaskCostService';
import type { QuickSource } from './resolveSource';

/** Costo por unidad de una tarea del catálogo general, con la mano de obra aparte para valorizarla con los oficios de la empresa. */
export interface GlobalUnitCost {
  /** Materiales, equipos y subcontratos. */
  other: number;
  labor: { role: string; quantity: number; hourlyRate: number; socialChargesPct?: number }[];
}

export type HourlyCost = (role: string, hourlyRate: number, socialChargesPct?: number) => number;

/**
 * Valor hora con el que la tarea va a entrar al presupuesto: el del oficio de la empresa o, si no lo
 * tiene, el que se le crea con el valor de referencia (mismo criterio que `useQuickBudgetApply`).
 */
export function makeHourlyCost(categories: readonly LaborCategory[]): HourlyCost {
  const key = (s: string) => s.trim().toLowerCase();
  const byRole = new Map(categories.map(c => [key(c.role), c]));
  return (role, hourlyRate, socialChargesPct) => {
    const own = byRole.get(key(role));
    if (own) return calculateHourlyLaborCost(own.basicHourlyRate ? own : { ...own, basicHourlyRate: hourlyRate });
    return hourlyRate * (1 + ((socialChargesPct ?? 95) + (socialChargesPct === 0 ? 0 : 5)) / 100);
  };
}

const laborCost = (quantity: number, dailyYield: number, hourly: number) =>
  quantity * MASTER_WORKDAY_HOURS / Math.max(0.01, dailyYield) * hourly;

/** Costo directo por unidad de una tarea de la empresa, o undefined si le falta algún precio. */
export function orgUnitCost(t: MasterTask, hourly: HourlyCost): number | undefined {
  if (t.materials.length + t.labor.length + t.equipment.length === 0) return t.fixedCost || undefined;
  let total = t.fixedCost ?? 0;
  for (const m of t.materials) {
    if (m.lastKnownUnitPrice == null) return undefined;
    total += m.quantity * (1 + (m.wastePercent ?? 0) / 100) * m.lastKnownUnitPrice;
  }
  for (const l of t.labor) {
    if (l.snapshotHourlyRate == null) return undefined;
    total += laborCost(l.quantity, t.dailyYield, hourly(l.laborCategoryName, l.snapshotHourlyRate, l.socialChargesPct));
  }
  for (const e of t.equipment) {
    if (e.snapshotCostPerHour == null) return undefined;
    total += e.hoursPerUnit * e.snapshotCostPerHour;
  }
  return total;
}

/**
 * Costo directo de referencia de una fila: el análisis de la empresa si está completo y, si no, el
 * del Catálogo ObraFlow con el mismo código. Sirve para estimar; el presupuesto calcula el definitivo.
 */
export function makeUnitCost(globalTasks: MasterTask[], globalCosts: Record<string, GlobalUnitCost>, categories: readonly LaborCategory[]) {
  const hourly = makeHourlyCost(categories);
  const costById = new Map(globalTasks.flatMap(t => {
    const c = globalCosts[t.id];
    return c ? [[t.id, c.labor.reduce((a, l) => a + laborCost(l.quantity, t.dailyYield, hourly(l.role, l.hourlyRate, l.socialChargesPct)), c.other)] as const] : [];
  }));
  const byCode = new Map(globalTasks.filter(t => t.code).map(t => [t.code!.trim().toUpperCase(), costById.get(t.id)]));
  return (source: QuickSource): number | undefined => {
    if (source.kind === 'none') return undefined;
    const ref = costById.get(source.task.id) ?? byCode.get((source.task.code ?? '').trim().toUpperCase());
    const cost = source.kind === 'org' ? orgUnitCost(source.task, hourly) ?? ref : ref;
    return cost && cost > 0 ? cost : undefined;
  };
}
