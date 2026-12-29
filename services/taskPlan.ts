// ---------------------------------------------------------------------------
// taskPlan — lógica pura del plan de tareas (capa separada de los ítems del
// presupuesto). Spec: docs/specs/planificacion-capa-de-tareas.md.
//
// La tarea es la unidad del cronograma; el ítem sigue siendo la unidad del
// contrato y del certificado. Cada ítem está planificado (sus pesos suman 100),
// excluido del plan o pendiente de planificar. Las reglas de validación son
// las mismas que aplica save_project_plan en la base.
// ---------------------------------------------------------------------------
import {
  Holiday,
  PlanDependency,
  PlanTask,
  ProjectDependency,
  ProjectPlan,
} from '../types';
import { computeSchedule, resolveConstraintStart, ScheduleInputItem, ScheduleResult, topologicalOrder } from './scheduleEngine';
import { addWorkingDays } from './calculationService';
import { planNode, OVERHEAD_NODE } from './autoPlan';

/** Ítem del presupuesto con lo que el plan 1:1 necesita para reproducir el cronograma actual. */
export interface PlanSourceItem {
  id: string;
  name: string;
  rubro?: string;
  quantity: number;
  unit?: string;
  /** Rendimiento diario de la tarea del APU (0 o undefined: sin rendimiento). */
  dailyYield?: number;
  crewsAssigned?: number;
  manualDuration?: number;
  startDate?: string;
}

const WEIGHT_TOLERANCE = 0.01;

/** Tarea 1:1 de un ítem: su duración, cuadrillas, rendimiento e inicio. */
export function taskFromSourceItem(item: PlanSourceItem, id: string, sortOrder: number): PlanTask {
  const hasYield = !!item.dailyYield && item.dailyYield > 0;
  const manual = !!item.manualDuration && item.manualDuration > 0;
  return {
    id,
    name: item.name,
    kind: 'work',
    rubro: item.rubro,
    sortOrder,
    durationMode: manual || !hasYield ? 'manual' : 'yield',
    durationDays: manual ? Math.round(item.manualDuration!) : hasYield ? undefined : 1,
    calendar: 'working',
    workQuantity: item.quantity,
    workUnit: item.unit,
    dailyYield: hasYield ? item.dailyYield : undefined,
    crews: Math.max(1, Math.round(item.crewsAssigned || 1)),
    startNotBefore: item.startDate,
  };
}

/**
 * Plan inicial: una tarea por ítem, con la duración, las cuadrillas, el inicio
 * y los vínculos que el ítem ya tiene. Reproduce el cronograma actual.
 * Los vínculos que entran a un ítem en ciclo se descartan, igual que los ignora
 * hoy el motor, para que el plan se pueda guardar.
 */
export function planFromBudget(
  items: PlanSourceItem[],
  dependencies: ProjectDependency[],
  newId: () => string,
): ProjectPlan {
  // Los ítems de un mismo rubro van juntos, en el orden en que aparece cada rubro: un ítem que se
  // agregó después (por ejemplo, con otro presupuesto rápido) no arma un segundo grupo al final.
  const firstOf = new Map<string, number>();
  items.forEach((it, i) => { const r = it.rubro ?? ''; if (!firstOf.has(r)) firstOf.set(r, i); });
  items = items.map((it, i) => ({ it, i }))
    .sort((a, b) => firstOf.get(a.it.rubro ?? '')! - firstOf.get(b.it.rubro ?? '')! || a.i - b.i)
    .map(x => x.it);
  const taskIdByItem = new Map<string, string>();
  const tasks: PlanTask[] = items.map((item, index) => {
    const task = taskFromSourceItem(item, newId(), index + 1);
    taskIdByItem.set(item.id, task.id);
    return task;
  });

  const seen = new Set<string>();
  const mapped: PlanDependency[] = [];
  dependencies.forEach(dep => {
    const predecessorId = taskIdByItem.get(dep.fromTaskId);
    const successorId = taskIdByItem.get(dep.toTaskId);
    if (!predecessorId || !successorId || predecessorId === successorId) return;
    const key = `${predecessorId}>${successorId}`;
    if (seen.has(key)) return;
    seen.add(key);
    mapped.push({ predecessorId, successorId, linkType: dep.type, lagDays: Math.round(dep.lag || 0) });
  });
  const { cyclic } = topologicalOrder(
    tasks.map(t => t.id),
    mapped.map(d => planDependencyToProject(d)),
  );
  const cyclicSet = new Set(cyclic);

  return {
    revision: null,
    tasks,
    allocations: items.map(item => ({ taskId: taskIdByItem.get(item.id)!, budgetItemId: item.id, costWeight: 100 })),
    dependencies: mapped.filter(d => !cyclicSet.has(d.successorId)),
    exclusions: [],
  };
}

export function planDependencyToProject(dep: PlanDependency): ProjectDependency {
  return {
    id: `${dep.predecessorId}-${dep.successorId}`,
    fromTaskId: dep.predecessorId,
    toTaskId: dep.successorId,
    type: dep.linkType,
    lag: dep.lagDays,
  };
}

/** Fin del plan: la última fecha de fin entre sus tareas (null si no tiene tareas). */
export function planFinish(schedule: Map<string, ScheduleResult>): string | null {
  let max: string | null = null;
  schedule.forEach(r => { if (r.end && (max === null || r.end > max)) max = r.end; });
  return max;
}

/**
 * Los gastos generales (seguro, baño químico, obrador…) acompañan toda la obra: si una tarea de gastos
 * no tiene vínculos, se estira del inicio al fin del resto del plan. Así no queda corta cuando se
 * agregan tareas o el plan se alarga. Devuelve el mismo plan si no hay nada que ajustar.
 */
export function stretchOverheadTasks(
  plan: ProjectPlan,
  projectStartDate: string,
  workingDays: number[],
  nonWorkingDates: Holiday[],
): ProjectPlan {
  const linked = new Set(plan.dependencies.flatMap(d => [d.predecessorId, d.successorId]));
  const overhead = new Set(plan.tasks
    .filter(t => t.kind === 'work' && !linked.has(t.id) && !t.startNotBefore
      && planNode({ id: t.id, rubro: t.rubro ?? '', name: t.name }) === OVERHEAD_NODE)
    .map(t => t.id));
  if (overhead.size === 0 || overhead.size === plan.tasks.length) return plan;
  const rest = { ...plan, tasks: plan.tasks.filter(t => !overhead.has(t.id)) };
  const end = planFinish(schedulePlan(rest, projectStartDate, workingDays, nonWorkingDates));
  if (!end) return plan;
  const holidays = new Set(nonWorkingDates.map(h => h.date));
  const countDays = (calendar: PlanTask['calendar']) => {
    let n = 0;
    const [y, m, d0] = projectStartDate.slice(0, 10).split('-').map(Number);
    for (let d = new Date(y, m - 1, d0); ; d.setDate(d.getDate() + 1)) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (iso > end) break;
      if (calendar === 'calendar' || (workingDays.includes(d.getDay()) && !holidays.has(iso))) n++;
    }
    return Math.max(1, n);
  };
  let changed = false;
  const tasks = plan.tasks.map(t => {
    if (!overhead.has(t.id)) return t;
    const days = countDays(t.calendar);
    if (t.durationMode === 'manual' && t.durationDays === days) return t;
    changed = true;
    return { ...t, durationMode: 'manual' as const, durationDays: days };
  });
  return changed ? { ...plan, tasks } : plan;
}

/** Calcula las fechas de cada tarea con el motor del Gantt. */
export function schedulePlan(
  plan: ProjectPlan,
  projectStartDate: string,
  workingDays: number[],
  nonWorkingDates: Holiday[],
): Map<string, ScheduleResult> {
  const input: ScheduleInputItem[] = plan.tasks.map(task => ({
    id: task.id,
    quantity: task.workQuantity ?? 0,
    manualDuration: task.durationMode === 'manual' ? task.durationDays : undefined,
    startDate: task.startNotBefore,
    dailyYield: task.durationMode === 'yield' ? task.dailyYield ?? 0 : 0,
    crewSize: task.crews,
    isMilestone: task.kind === 'milestone',
    calendarDays: task.calendar === 'calendar',
  }));
  return computeSchedule(
    input,
    plan.dependencies.map(planDependencyToProject),
    projectStartDate,
    workingDays,
    nonWorkingDates,
  );
}

/** Fechas de cada ítem planificado: desde el inicio de su primera tarea hasta el fin de la última. */
export function itemDatesFromTasks(
  plan: ProjectPlan,
  schedule: Map<string, ScheduleResult>,
): Map<string, { start: string; end: string }> {
  const result = new Map<string, { start: string; end: string }>();
  plan.allocations.forEach(a => {
    const s = schedule.get(a.taskId);
    if (!s) return;
    const prev = result.get(a.budgetItemId);
    result.set(a.budgetItemId, prev
      ? { start: s.start < prev.start ? s.start : prev.start, end: s.end > prev.end ? s.end : prev.end }
      : { start: s.start, end: s.end });
  });
  return result;
}

/**
 * Vínculos entre ítems según las tareas del plan. Las esperas, los hitos y las tareas sin ítem se
 * saltean: si A → curado → B, el vínculo que se ve entre ítems es A → B.
 */
export function itemDependenciesFromPlan(plan: ProjectPlan): ProjectDependency[] {
  const itemsOf = new Map<string, string[]>();
  plan.allocations.forEach(a => itemsOf.set(a.taskId, [...(itemsOf.get(a.taskId) ?? []), a.budgetItemId]));
  const incoming = new Map<string, PlanDependency[]>();
  plan.dependencies.forEach(d => incoming.set(d.successorId, [...(incoming.get(d.successorId) ?? []), d]));
  const result = new Map<string, ProjectDependency>();
  itemsOf.forEach((items, taskId) => {
    const seen = new Set<string>([taskId]);
    const stack = [...(incoming.get(taskId) ?? [])];
    while (stack.length) {
      const d = stack.pop()!;
      if (seen.has(d.predecessorId)) continue;
      seen.add(d.predecessorId);
      const from = itemsOf.get(d.predecessorId);
      if (!from) { stack.push(...(incoming.get(d.predecessorId) ?? [])); continue; }
      from.forEach(f => items.forEach(to => {
        const id = `${f}-${to}`;
        if (f !== to && !result.has(id)) result.set(id, { id, fromTaskId: f, toTaskId: to, type: d.linkType, lag: d.lagDays });
      }));
    }
  });
  return [...result.values()];
}

export interface ItemPlanStatus {
  planned: string[];
  excluded: string[];
  pending: string[];
}

/** Clasifica los ítems del presupuesto: planificados, excluidos del plan o pendientes de planificar. */
export function itemPlanStatus(plan: ProjectPlan, itemIds: string[]): ItemPlanStatus {
  const allocated = new Set(plan.allocations.map(a => a.budgetItemId));
  const excluded = new Set(plan.exclusions.map(e => e.budgetItemId));
  const status: ItemPlanStatus = { planned: [], excluded: [], pending: [] };
  itemIds.forEach(id => {
    if (excluded.has(id)) status.excluded.push(id);
    else if (allocated.has(id)) status.planned.push(id);
    else status.pending.push(id);
  });
  return status;
}

export type PlanIssueCode =
  | 'duplicate-task'
  | 'unknown-task'
  | 'unknown-item'
  | 'duplicate-allocation'
  | 'weights'
  | 'cost-on-wait-or-milestone'
  | 'excluded-and-allocated'
  | 'cycle'
  | 'milestone-duration'
  | 'missing-duration';

export interface PlanIssue {
  code: PlanIssueCode;
  message: string;
  taskId?: string;
  budgetItemId?: string;
}

/**
 * Valida el plan con las mismas reglas que save_project_plan, para avisar en
 * pantalla antes de guardar. Una lista vacía significa que se puede guardar.
 */
export function validatePlan(plan: ProjectPlan, itemIds: string[]): PlanIssue[] {
  const issues: PlanIssue[] = [];
  const itemSet = new Set(itemIds);
  const tasksById = new Map<string, PlanTask>();

  plan.tasks.forEach(task => {
    if (tasksById.has(task.id)) {
      issues.push({ code: 'duplicate-task', message: `La tarea «${task.name}» está repetida`, taskId: task.id });
    }
    tasksById.set(task.id, task);
    if (task.kind === 'milestone' && (task.durationMode !== 'manual' || task.durationDays !== 0)) {
      issues.push({ code: 'milestone-duration', message: `El hito «${task.name}» tiene que durar 0 días`, taskId: task.id });
    }
    const needsManual = task.kind !== 'work' || task.durationMode === 'manual';
    if (needsManual && (task.durationDays === undefined || task.durationDays < 0)) {
      issues.push({ code: 'missing-duration', message: `Falta la duración de «${task.name}»`, taskId: task.id });
    }
    if (!needsManual && !(task.workQuantity !== undefined && task.workQuantity >= 0 && task.dailyYield && task.dailyYield > 0)) {
      issues.push({ code: 'missing-duration', message: `«${task.name}» necesita cantidad y rendimiento, o una duración manual`, taskId: task.id });
    }
  });

  const pairs = new Set<string>();
  const weightByItem = new Map<string, number>();
  plan.allocations.forEach(a => {
    const task = tasksById.get(a.taskId);
    if (!task) {
      issues.push({ code: 'unknown-task', message: 'Hay una asignación a una tarea que no está en el plan', taskId: a.taskId });
      return;
    }
    if (!itemSet.has(a.budgetItemId)) {
      issues.push({ code: 'unknown-item', message: 'Hay una asignación a un ítem que no está en el presupuesto', budgetItemId: a.budgetItemId });
    }
    const key = `${a.taskId}|${a.budgetItemId}`;
    if (pairs.has(key)) {
      issues.push({ code: 'duplicate-allocation', message: `«${task.name}» tiene el mismo ítem dos veces`, taskId: a.taskId, budgetItemId: a.budgetItemId });
    }
    pairs.add(key);
    if (task.kind !== 'work') {
      issues.push({ code: 'cost-on-wait-or-milestone', message: `«${task.name}» es una espera o un hito: no lleva ítems`, taskId: a.taskId });
    }
    weightByItem.set(a.budgetItemId, (weightByItem.get(a.budgetItemId) ?? 0) + a.costWeight);
  });
  weightByItem.forEach((total, budgetItemId) => {
    if (Math.abs(total - 100) > WEIGHT_TOLERANCE) {
      issues.push({ code: 'weights', message: `Los pesos del ítem suman ${round2(total)} % y tienen que sumar 100 %`, budgetItemId });
    }
  });

  plan.exclusions.forEach(e => {
    if (!itemSet.has(e.budgetItemId)) {
      issues.push({ code: 'unknown-item', message: 'Hay un ítem excluido que no está en el presupuesto', budgetItemId: e.budgetItemId });
    }
    if (weightByItem.has(e.budgetItemId)) {
      issues.push({ code: 'excluded-and-allocated', message: 'Un ítem fuera del plan no puede estar asignado a tareas', budgetItemId: e.budgetItemId });
    }
  });

  plan.dependencies.forEach(d => {
    if (!tasksById.has(d.predecessorId) || !tasksById.has(d.successorId)) {
      issues.push({ code: 'unknown-task', message: 'Hay un vínculo con una tarea que no está en el plan' });
    }
  });
  const { cyclic } = topologicalOrder(plan.tasks.map(t => t.id), plan.dependencies.map(planDependencyToProject));
  if (cyclic.length > 0) {
    issues.push({ code: 'cycle', message: 'Los vínculos forman un ciclo', taskId: cyclic[0] });
  }
  return issues;
}

/** Costo de cada tarea: suma del costo de sus ítems por su peso. */
export function taskCosts(plan: ProjectPlan, itemCosts: Map<string, number>): Map<string, number> {
  const result = new Map<string, number>(plan.tasks.map(t => [t.id, 0]));
  plan.allocations.forEach(a => {
    const cost = (itemCosts.get(a.budgetItemId) ?? 0) * a.costWeight / 100;
    result.set(a.taskId, (result.get(a.taskId) ?? 0) + cost);
  });
  return result;
}

export interface PlanCostTotals {
  /** Costo total del presupuesto. */
  budgeted: number;
  /** Costo repartido entre las tareas del cronograma. */
  inPlan: number;
  /** Costo de los ítems excluidos del plan (sin tiempo: seguros, gastos generales). */
  notDistributed: number;
  /** Costo de los ítems todavía sin planificar. */
  pending: number;
}

/** Los tres totales del plan, más lo pendiente. inPlan + notDistributed + pending = budgeted. */
export function planCostTotals(plan: ProjectPlan, itemCosts: Map<string, number>): PlanCostTotals {
  const status = itemPlanStatus(plan, [...itemCosts.keys()]);
  const sum = (ids: string[]) => ids.reduce((acc, id) => acc + (itemCosts.get(id) ?? 0), 0);
  return {
    budgeted: sum([...itemCosts.keys()]),
    inPlan: sum(status.planned),
    notDistributed: sum(status.excluded),
    pending: sum(status.pending),
  };
}

/** Avance de cada ítem derivado del avance de sus tareas (Σ peso × % / 100), como item_progress_from_tasks. */
export function itemProgressFromTasks(plan: ProjectPlan, taskProgress: Map<string, number>): Map<string, number> {
  const result = new Map<string, number>();
  plan.allocations.forEach(a => {
    const pct = taskProgress.get(a.taskId) ?? 0;
    result.set(a.budgetItemId, (result.get(a.budgetItemId) ?? 0) + a.costWeight * pct / 100);
  });
  result.forEach((v, k) => result.set(k, Math.round(v * 10000) / 10000));
  return result;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Ruta crítica del plan: tareas que fijan la fecha de fin. Se recorre hacia
 * atrás desde las tareas que terminan último, y una predecesora es crítica si
 * su vínculo, solo, explica la fecha de la sucesora (y sin vínculos la sucesora
 * terminaría antes). Usa el mismo motor que el cronograma, así respeta días
 * corridos, hitos, desfasajes y los cuatro tipos de vínculo.
 */
export function criticalTasks(
  plan: ProjectPlan,
  projectStartDate: string,
  workingDays: number[],
  nonWorkingDates: Holiday[],
  schedule = schedulePlan(plan, projectStartDate, workingDays, nonWorkingDates),
): Set<string> {
  const critical = new Set<string>();
  if (plan.tasks.length === 0) return critical;
  const lastEnd = [...schedule.values()].reduce((max, s) => (s.end > max ? s.end : max), '');
  const queue = plan.tasks.filter(t => schedule.get(t.id)?.end === lastEnd).map(t => t.id);
  const taskById = new Map(plan.tasks.map(t => [t.id, t]));
  const incomingOf = new Map<string, PlanDependency[]>();
  plan.dependencies.forEach(d => incomingOf.set(d.successorId, [...(incomingOf.get(d.successorId) ?? []), d]));

  while (queue.length) {
    const id = queue.shift()!;
    if (critical.has(id)) continue;
    critical.add(id);
    const task = taskById.get(id)!;
    const own = schedule.get(id)!;
    if (own.hasCycleError) continue;
    const days = task.calendar === 'calendar' ? [0, 1, 2, 3, 4, 5, 6] : workingDays;
    const holidays = task.calendar === 'calendar' ? [] : nonWorkingDates;
    // Las predecesoras no dependen de esta tarea: alcanza con mover su inicio, sin recalcular todo el plan.
    const startWith = (candidate: string) => addWorkingDays(candidate, 1, days, holidays);
    const base = task.startNotBefore || projectStartDate;
    if (startWith(base) === own.start) continue; // la fija su propio inicio, no una predecesora
    (incomingOf.get(id) ?? []).forEach(d => {
      const pred = schedule.get(d.predecessorId);
      if (!pred) return;
      const candidate = resolveConstraintStart(planDependencyToProject(d), pred, own.duration, days, holidays);
      if (candidate > base && startWith(candidate) === own.start) queue.push(d.predecessorId);
    });
  }
  return critical;
}

/**
 * % vigente de cada tarea: la última medición por fecha (y por carga, si hay
 * dos el mismo día) que no fue reemplazada por una corrección.
 */
export function currentTaskProgress(entries: {
  id: string; taskId: string; measuredOn: string; recordedAt: string; cumulativePercent: number; supersedesEntryId?: string | null;
}[]): Map<string, number> {
  const superseded = new Set(entries.map(e => e.supersedesEntryId).filter(Boolean));
  const latest = new Map<string, { key: string; pct: number }>();
  entries.forEach(e => {
    if (superseded.has(e.id)) return;
    const key = `${e.measuredOn}|${e.recordedAt}`;
    const prev = latest.get(e.taskId);
    if (!prev || key > prev.key) latest.set(e.taskId, { key, pct: e.cumulativePercent });
  });
  return new Map([...latest].map(([id, v]) => [id, v.pct]));
}
