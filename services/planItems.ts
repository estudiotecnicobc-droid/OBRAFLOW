import { PlanSourceItem } from './taskPlan';

/** Ítem del presupuesto como lo necesita la vista de tareas. */
export interface PlanItemInfo {
  id: string;
  name: string;
  unit?: string;
  cost: number;
  /** Tiene tarea del APU: entra al plan automático, igual que hoy entra al cronograma. */
  scheduled: boolean;
  source: PlanSourceItem;
}

/** Ítems del presupuesto con su costo y lo que necesita el plan 1:1 (mismo criterio que el cronograma por ítem). */
export function buildPlanItems(
  projectItems: { id: string; taskId: string; name?: string; quantity: number; manualDuration?: number; startDate?: string; crewsAssigned?: number }[],
  apuById: Map<string, { name: string; unit?: string; category?: string; dailyYield?: number }>,
  costById: Map<string, number>,
  rubroOf: (category?: string, name?: string) => string,
): PlanItemInfo[] {
  return projectItems.map(item => {
    const apu = apuById.get(item.taskId);
    const name = item.name || apu?.name || 'Ítem sin tarea';
    return {
      id: item.id,
      name,
      unit: apu?.unit,
      cost: costById.get(item.id) ?? 0,
      scheduled: !!apu,
      source: {
        id: item.id,
        name,
        rubro: apu ? rubroOf(apu.category, apu.name) : undefined,
        quantity: item.quantity || 0,
        unit: apu?.unit,
        dailyYield: apu?.dailyYield,
        crewsAssigned: item.crewsAssigned,
        manualDuration: item.manualDuration,
        startDate: item.startDate,
      },
    };
  });
}
