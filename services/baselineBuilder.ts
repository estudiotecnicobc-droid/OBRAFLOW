// ---------------------------------------------------------------------------
// baselineBuilder — arma la foto de la línea base que se manda a
// create_project_baseline: un renglón por ítem del presupuesto, con las fechas
// del motor (services/scheduleEngine.ts) y el costo unitario vigente.
// El servidor exige el mismo conjunto de ítems y cantidades que la base.
// ---------------------------------------------------------------------------

export const SCHEDULE_ENGINE_VERSION = 'scheduleEngine@2026-12';

export interface BaselineSourceItem {
  id: string;
  taskId: string;
  quantity: number;
  crewsAssigned?: number;
}

export interface BaselineScheduleInfo {
  id: string;
  start: string;
  end: string;
  duration: number;
}

export interface BaselineCostInfo {
  id: string;
  taskName: string;
  category: string;
  unit: string;
  unitCost: number;
}

export interface BaselineTaskInfo {
  id: string;
  name: string;
  category?: string;
  unit?: string;
  dailyYield?: number;
}

export interface BaselineItemPayload {
  budget_item_id: string;
  task_id: string;
  rubro: string | null;
  description: string;
  unit: string | null;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  start_date: string;
  end_date: string;
  duration_days: number;
  daily_yield: number | null;
  crews: number;
}

const round = (n: number, d: number) => {
  const f = 10 ** d;
  return Math.round((Number.isFinite(n) ? n : 0) * f) / f;
};

export function buildBaselineItems(params: {
  items: BaselineSourceItem[];
  schedule: BaselineScheduleInfo[];
  costs: BaselineCostInfo[];
  tasks: BaselineTaskInfo[];
  projectStart: string;
}): BaselineItemPayload[] {
  const sched = new Map(params.schedule.map(s => [s.id, s]));
  const cost = new Map(params.costs.map(c => [c.id, c]));
  const task = new Map(params.tasks.map(t => [t.id, t]));
  const start = params.projectStart.slice(0, 10);

  return params.items.map(item => {
    const s = sched.get(item.id);
    const c = cost.get(item.id);
    const t = task.get(item.taskId);
    const quantity = round(item.quantity || 0, 4);
    const unitCost = Math.max(0, round(c?.unitCost ?? 0, 4));
    const startDate = (s?.start || start).slice(0, 10);
    const endDate = (s?.end || startDate).slice(0, 10);
    return {
      budget_item_id: item.id,
      task_id: item.taskId,
      rubro: c?.category ?? t?.category ?? null,
      description: c?.taskName || t?.name || 'Ítem sin tarea',
      unit: c?.unit ?? t?.unit ?? null,
      quantity,
      unit_cost: unitCost,
      total_cost: round(quantity * unitCost, 2),
      start_date: startDate,
      end_date: endDate < startDate ? startDate : endDate,
      duration_days: Math.max(0, Math.round(s?.duration ?? 0)),
      daily_yield: t?.dailyYield ?? null,
      crews: item.crewsAssigned || 1,
    };
  });
}

export interface PlanBaselineTaskPayload {
  task_id: string;
  start_date: string;
  end_date: string;
  duration_days: number;
}

/**
 * Fechas de cada tarea para create_project_baseline_from_plan. Un hito dura 0
 * días y termina el día que empieza.
 */
export function buildPlanBaselineTasks(
  tasks: { id: string; kind: 'work' | 'wait' | 'milestone' }[],
  schedule: Map<string, BaselineScheduleInfo>,
): PlanBaselineTaskPayload[] {
  return tasks.map(t => {
    const s = schedule.get(t.id);
    if (!s) throw new Error('Hay tareas sin fecha calculada; volvé a calcular el plan');
    const milestone = t.kind === 'milestone';
    return {
      task_id: t.id,
      start_date: s.start.slice(0, 10),
      end_date: (milestone ? s.start : s.end).slice(0, 10),
      duration_days: milestone ? 0 : Math.max(0, Math.round(s.duration)),
    };
  });
}

/** Ítems para create_project_baseline_from_plan: los mismos de la línea base por ítem, sin fechas. */
export const planBaselineItems = (items: BaselineItemPayload[]) =>
  items.map(({ start_date, end_date, duration_days, ...rest }) => rest);
