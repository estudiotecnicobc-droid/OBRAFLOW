// Plazo estimado antes de tener plan de trabajos: el mismo orden que arma «Generar plan»
// (rubros en secuencia, solapes por sectores) con las duraciones del presupuesto. Antes se
// programaban todos los ítems el día de inicio y el plazo era el de la tarea más larga
// (QA obra 6: 3 días para una vereda y un muro de 27 tareas).
import { buildAutoPlan, planNode, OVERHEAD_NODE, type AutoPlanItem } from './autoPlan';
import { computeSchedule } from './scheduleEngine';
import { calculateDuration } from './calculationService';
import { officialRubro } from '../src/features/budgets/rubroMap';
import type { Holiday } from '../types';

interface EstimateItem { id: string; taskId: string; quantity: number; manualDuration?: number; crewsAssigned?: number; sortOrder?: number }
interface EstimateTask { id: string; name: string; category?: string; dailyYield: number }

/** Fin estimado (AAAA-MM-DD), o null si no hay tareas para programar. */
export function estimateFinish(
  items: EstimateItem[],
  tasks: EstimateTask[],
  startDate: string,
  workingDays: number[],
  nonWorkingDates: Holiday[],
  options: { loadBearing?: boolean } = {},
): string | null {
  const byId = new Map(tasks.map(t => [t.id, t]));
  const rows = items
    .map((item, idx) => ({ item, idx, task: byId.get(item.taskId) }))
    .filter((x): x is { item: EstimateItem; idx: number; task: EstimateTask } => !!x.task)
    .sort((a, b) => (a.item.sortOrder ?? Infinity) - (b.item.sortOrder ?? Infinity) || a.idx - b.idx)
    .map(({ item, task }) => {
      const crews = item.crewsAssigned || 1;
      const days = item.manualDuration || (task.dailyYield > 0 ? calculateDuration(item.quantity || 0, task.dailyYield, crews) : 1);
      const plan: AutoPlanItem = { id: item.id, rubro: officialRubro(task.category, task.name), name: task.name, days };
      return { plan, item, task, crews };
    })
    .filter(r => planNode(r.plan) !== OVERHEAD_NODE);
  if (rows.length === 0) return null;
  let n = 0;
  const deps = buildAutoPlan(rows.map(r => r.plan), () => `est-${n++}`, options);
  const schedule = computeSchedule(
    rows.map(({ item, task, crews }) => ({ id: item.id, quantity: item.quantity || 0, manualDuration: item.manualDuration, dailyYield: task.dailyYield, crewSize: crews })),
    deps, startDate.slice(0, 10), workingDays, nonWorkingDates,
  );
  let end: string | null = null;
  schedule.forEach(r => { if (!end || r.end > end) end = r.end; });
  return end;
}
