import type { MasterTask } from '../../../types';
import type { QuickSource } from './resolveSource';

/** Costo directo por unidad de una tarea de la empresa, o undefined si le falta algún precio. */
export function orgUnitCost(t: MasterTask): number | undefined {
  if (t.materials.length + t.labor.length + t.equipment.length === 0) return t.fixedCost || undefined;
  let total = t.fixedCost ?? 0;
  for (const m of t.materials) {
    if (m.lastKnownUnitPrice == null) return undefined;
    total += m.quantity * (1 + (m.wastePercent ?? 0) / 100) * m.lastKnownUnitPrice;
  }
  for (const l of t.labor) {
    if (l.snapshotHourlyRate == null) return undefined;
    total += l.quantity * 8 / Math.max(0.01, t.dailyYield) * l.snapshotHourlyRate * (1 + (l.socialChargesPct ?? 0) / 100);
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
export function makeUnitCost(globalTasks: MasterTask[], globalCosts: Record<string, number>) {
  const byCode = new Map(globalTasks.filter(t => t.code).map(t => [t.code!.trim().toUpperCase(), globalCosts[t.id]]));
  return (source: QuickSource): number | undefined => {
    if (source.kind === 'none') return undefined;
    const ref = globalCosts[source.task.id] ?? byCode.get((source.task.code ?? '').trim().toUpperCase());
    const cost = source.kind === 'org' ? orgUnitCost(source.task) ?? ref : ref;
    return cost && cost > 0 ? cost : undefined;
  };
}
