// ---------------------------------------------------------------------------
// taskPlanEdit — operaciones puras de edición del plan de tareas.
// Cada operación recibe el plan y devuelve uno nuevo, sin modificar el original.
// Los pesos se redondean a 4 decimales (numeric(7,4) en la base) y el residuo
// queda en la última parte, para que cada ítem siga sumando 100 %.
// ---------------------------------------------------------------------------
import { LinkType, PlanAllocation, PlanDependency, PlanTask, PlanTaskKind, ProjectPlan } from '../types';
import { PlanSourceItem, taskFromSourceItem } from './taskPlan';

export type NewId = () => string;

const round4 = (n: number) => Math.round(n * 10000) / 10000;

function renumber(tasks: PlanTask[]): PlanTask[] {
  return tasks.map((t, i) => (t.sortOrder === i + 1 ? t : { ...t, sortOrder: i + 1 }));
}

function dedupeDeps(deps: PlanDependency[]): PlanDependency[] {
  const seen = new Set<string>();
  return deps.filter(d => {
    if (d.predecessorId === d.successorId) return false;
    const key = `${d.predecessorId}>${d.successorId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getTask(plan: ProjectPlan, taskId: string): PlanTask {
  const task = plan.tasks.find(t => t.id === taskId);
  if (!task) throw new Error('La tarea no está en el plan');
  return task;
}

/** Reparte `total` según `shares` (que suman 100); el residuo del redondeo va a la última parte con peso. */
function distribute(total: number, shares: number[]): number[] {
  const result = shares.map(s => (s > 0 ? round4(total * s / 100) : 0));
  const last = shares.map(s => s > 0).lastIndexOf(true);
  if (last >= 0) {
    const others = result.reduce((acc, v, i) => (i === last ? acc : acc + v), 0);
    result[last] = round4(total - others);
  }
  return result;
}

const fs = (predecessorId: string, successorId: string): PlanDependency =>
  ({ predecessorId, successorId, linkType: LinkType.FS, lagDays: 0 });

/** Tareas que dependen, directa o indirectamente, de `taskId` (no pueden ser su predecesora). */
export function successorsOf(plan: ProjectPlan, taskId: string): Set<string> {
  const out = new Map<string, string[]>();
  plan.dependencies.forEach(d => out.set(d.predecessorId, [...(out.get(d.predecessorId) ?? []), d.successorId]));
  const seen = new Set<string>();
  const stack = [taskId];
  while (stack.length) {
    (out.get(stack.pop()!) ?? []).forEach(s => {
      if (!seen.has(s)) { seen.add(s); stack.push(s); }
    });
  }
  return seen;
}

/** Quita tareas y une sus predecesoras con sus sucesoras (FC), para no cortar la secuencia. */
function removeTasksWithBridge(plan: ProjectPlan, ids: Set<string>): ProjectPlan {
  if (ids.size === 0) return plan;
  const preds = (id: string, visited = new Set<string>()): string[] => {
    if (visited.has(id)) return [];
    visited.add(id);
    return plan.dependencies.filter(d => d.successorId === id)
      .flatMap(d => (ids.has(d.predecessorId) ? preds(d.predecessorId, visited) : [d.predecessorId]));
  };
  const bridges: PlanDependency[] = [];
  plan.dependencies.forEach(d => {
    if (ids.has(d.predecessorId) && !ids.has(d.successorId)) {
      preds(d.predecessorId).forEach(p => bridges.push(fs(p, d.successorId)));
    }
  });
  const kept = plan.dependencies.filter(d => !ids.has(d.predecessorId) && !ids.has(d.successorId));
  const existing = new Set(kept.map(d => `${d.predecessorId}>${d.successorId}`));
  return {
    ...plan,
    tasks: renumber(plan.tasks.filter(t => !ids.has(t.id))),
    allocations: plan.allocations.filter(a => !ids.has(a.taskId)),
    dependencies: dedupeDeps([...kept, ...bridges.filter(b => !existing.has(`${b.predecessorId}>${b.successorId}`))]),
  };
}

/** Reemplaza un grupo de tareas por una sola, redirigiendo los vínculos de afuera hacia ella. */
function mergeInto(plan: ProjectPlan, ids: Set<string>, merged: PlanTask, allocations: PlanAllocation[]): ProjectPlan {
  const firstIndex = plan.tasks.findIndex(t => ids.has(t.id));
  const remaining = plan.tasks.filter(t => !ids.has(t.id));
  const before = plan.tasks.slice(0, firstIndex).filter(t => !ids.has(t.id)).length;
  remaining.splice(before, 0, merged);
  const deps = plan.dependencies
    .filter(d => !(ids.has(d.predecessorId) && ids.has(d.successorId)))
    .map(d => ({
      ...d,
      predecessorId: ids.has(d.predecessorId) ? merged.id : d.predecessorId,
      successorId: ids.has(d.successorId) ? merged.id : d.successorId,
    }));
  return {
    ...plan,
    tasks: renumber(remaining),
    allocations: [...plan.allocations.filter(a => !ids.has(a.taskId)), ...allocations],
    dependencies: dedupeDeps(deps),
  };
}

// ─── Desdoblar ────────────────────────────────────────────────────────────────

export interface SplitPart {
  name: string;
  kind: PlanTaskKind;
  /** % del costo de la tarea original. Las esperas y los hitos van en 0. */
  costShare: number;
  /** Duración en días (manual). Se ignora en las partes que reparten la cantidad con rendimiento. */
  durationDays?: number;
  calendar?: 'working' | 'calendar';
  /** Toma `costShare` % de la cantidad de la tarea y conserva su rendimiento (desdoble por sectores). */
  shareQuantity?: boolean;
}

/** Problemas de un desdoble antes de aplicarlo (vacío si está bien). */
export function splitProblems(parts: SplitPart[], hasCost: boolean): string[] {
  const problems: string[] = [];
  const work = parts.filter(p => p.kind === 'work');
  if (parts.length < 2) problems.push('Hacen falta al menos dos partes');
  if (work.length === 0) problems.push('Tiene que quedar al menos una tarea de ejecución');
  if (parts.some(p => !p.name.trim())) problems.push('Todas las partes necesitan nombre');
  if (parts.some(p => p.kind !== 'work' && p.costShare > 0)) problems.push('Las esperas y los hitos no llevan costo');
  if (parts.some(p => p.costShare < 0)) problems.push('Los porcentajes no pueden ser negativos');
  const total = work.reduce((acc, p) => acc + p.costShare, 0);
  if (hasCost && Math.abs(total - 100) > 0.01) problems.push(`Los porcentajes suman ${round4(total)} % y tienen que sumar 100 %`);
  if (parts.some(p => p.kind !== 'milestone' && !p.shareQuantity && !((p.durationDays ?? 0) >= 1))) {
    problems.push('Cada parte necesita una duración de al menos 1 día');
  }
  return problems;
}

/**
 * Desdobla una tarea de ejecución en partes encadenadas (FC). Los vínculos que
 * entraban a la tarea pasan a la primera parte y los que salían, a la última.
 * El peso de cada ítem se reparte según el % de costo de cada parte.
 */
export function splitTask(
  plan: ProjectPlan,
  taskId: string,
  parts: SplitPart[],
  newId: NewId,
  templateKey?: string,
): ProjectPlan {
  const original = getTask(plan, taskId);
  if (original.kind !== 'work') throw new Error('Solo se desdoblan tareas de ejecución');
  const ownAllocations = plan.allocations.filter(a => a.taskId === taskId);
  const problems = splitProblems(parts, ownAllocations.length > 0);
  if (problems.length) throw new Error(problems[0]);

  const newTasks: PlanTask[] = parts.map((part, index) => {
    const base = {
      id: newId(),
      name: part.name.trim(),
      kind: part.kind,
      rubro: original.rubro,
      sector: original.sector,
      sortOrder: 0,
      calendar: part.calendar ?? (part.kind === 'wait' ? 'calendar' : 'working'),
      crews: original.crews,
      startNotBefore: index === 0 ? original.startNotBefore : undefined,
      templateKey,
    } as const;
    if (part.kind === 'milestone') return { ...base, durationMode: 'manual', durationDays: 0 };
    if (part.kind === 'work' && part.shareQuantity && original.durationMode === 'yield') {
      return {
        ...base,
        durationMode: 'yield',
        workQuantity: round4((original.workQuantity ?? 0) * part.costShare / 100),
        workUnit: original.workUnit,
        dailyYield: original.dailyYield,
      };
    }
    return {
      ...base,
      durationMode: 'manual',
      durationDays: Math.max(1, Math.round(part.durationDays ?? 1)),
      workQuantity: part.kind === 'work' && part.shareQuantity && original.workQuantity !== undefined
        ? round4(original.workQuantity * part.costShare / 100) : undefined,
      workUnit: part.kind === 'work' && part.shareQuantity ? original.workUnit : undefined,
    };
  });

  const shares = parts.map(p => (p.kind === 'work' ? p.costShare : 0));
  const allocations: PlanAllocation[] = ownAllocations.flatMap(a => {
    const weights = distribute(a.costWeight, shares);
    const quantity = ownAllocations.length === 1 ? (a.allocatedQuantity ?? original.workQuantity) : a.allocatedQuantity;
    return newTasks.flatMap((t, i) => weights[i] > 0 ? [{
      taskId: t.id,
      budgetItemId: a.budgetItemId,
      costWeight: weights[i],
      allocatedQuantity: parts[i].shareQuantity && quantity !== undefined ? round4(quantity * shares[i] / 100) : undefined,
    }] : []);
  });

  const first = newTasks[0].id;
  const last = newTasks[newTasks.length - 1].id;
  const deps = plan.dependencies.map(d => ({
    ...d,
    successorId: d.successorId === taskId ? first : d.successorId,
    predecessorId: d.predecessorId === taskId ? last : d.predecessorId,
  }));
  newTasks.slice(1).forEach((t, i) => deps.push(fs(newTasks[i].id, t.id)));

  const index = plan.tasks.findIndex(t => t.id === taskId);
  const tasks = [...plan.tasks.slice(0, index), ...newTasks, ...plan.tasks.slice(index + 1)];
  return {
    ...plan,
    tasks: renumber(tasks),
    allocations: [...plan.allocations.filter(a => a.taskId !== taskId), ...allocations],
    dependencies: dedupeDeps(deps),
  };
}

// ─── Juntar ───────────────────────────────────────────────────────────────────

/**
 * Junta varias tareas de ejecución en una sola, con todos sus ítems (los pesos
 * de un mismo ítem se suman) y los vínculos que tenían con el resto del plan.
 */
export function joinTasks(
  plan: ProjectPlan,
  taskIds: string[],
  name: string,
  durationDays: number,
  newId: NewId,
): ProjectPlan {
  const ids = new Set(taskIds);
  const selected = plan.tasks.filter(t => ids.has(t.id));
  if (selected.length < 2) throw new Error('Elegí al menos dos tareas para juntar');
  if (selected.some(t => t.kind !== 'work')) throw new Error('Solo se juntan tareas de ejecución');
  if (!name.trim()) throw new Error('La tarea necesita nombre');

  const merged: PlanTask = {
    id: newId(),
    name: name.trim(),
    kind: 'work',
    rubro: selected[0].rubro,
    sector: selected[0].sector,
    sortOrder: 0,
    durationMode: 'manual',
    durationDays: Math.max(1, Math.round(durationDays)),
    calendar: 'working',
    crews: 1,
    startNotBefore: selected.map(t => t.startNotBefore).filter(Boolean).sort()[0],
  };
  const byItem = new Map<string, { weight: number; quantity?: number; allQuantities: boolean }>();
  plan.allocations.filter(a => ids.has(a.taskId)).forEach(a => {
    const prev = byItem.get(a.budgetItemId) ?? { weight: 0, quantity: 0, allQuantities: true };
    byItem.set(a.budgetItemId, {
      weight: round4(prev.weight + a.costWeight),
      quantity: (prev.quantity ?? 0) + (a.allocatedQuantity ?? 0),
      allQuantities: prev.allQuantities && a.allocatedQuantity !== undefined,
    });
  });
  const allocations = [...byItem.entries()].map(([budgetItemId, v]) => ({
    taskId: merged.id,
    budgetItemId,
    costWeight: v.weight,
    allocatedQuantity: v.allQuantities ? round4(v.quantity!) : undefined,
  }));
  return mergeInto(plan, ids, merged, allocations);
}

/**
 * Deshace el desdoble de un ítem: sus tareas propias (y las esperas o hitos que
 * quedan entre ellas) vuelven a ser una sola tarea, armada como la 1:1.
 */
export function rejoinItem(plan: ProjectPlan, source: PlanSourceItem, newId: NewId): ProjectPlan {
  const itemsByTask = new Map<string, Set<string>>();
  plan.allocations.forEach(a => itemsByTask.set(a.taskId, (itemsByTask.get(a.taskId) ?? new Set()).add(a.budgetItemId)));
  const ids = new Set(plan.tasks
    .filter(t => { const items = itemsByTask.get(t.id); return !!items && items.size === 1 && items.has(source.id); })
    .map(t => t.id));
  if (ids.size === 0) throw new Error('El ítem no tiene tareas propias');
  let grew = true;
  while (grew) {
    grew = false;
    plan.tasks.forEach(t => {
      if (ids.has(t.id) || t.kind === 'work') return;
      const touching = plan.dependencies.filter(d => d.predecessorId === t.id || d.successorId === t.id);
      const inside = touching.length > 0 && touching.every(d => ids.has(d.predecessorId === t.id ? d.successorId : d.predecessorId));
      if (inside && touching.some(d => d.successorId === t.id) && touching.some(d => d.predecessorId === t.id)) {
        ids.add(t.id);
        grew = true;
      }
    });
  }
  const weight = plan.allocations.filter(a => ids.has(a.taskId) && a.budgetItemId === source.id)
    .reduce((acc, a) => acc + a.costWeight, 0);
  const merged = taskFromSourceItem(source, newId(), 0);
  return mergeInto(plan, ids, merged, [{ taskId: merged.id, budgetItemId: source.id, costWeight: round4(weight) }]);
}

// ─── Esperas, hitos y vínculos ────────────────────────────────────────────────

export interface LooseTaskInput {
  kind: PlanTaskKind;
  name: string;
  durationDays: number;
  calendar: 'working' | 'calendar';
  afterTaskId?: string;
  beforeTaskId?: string;
}

/**
 * Agrega una tarea sin ítems (espera, hito o trabajo sin costo). Si se indica
 * entre qué tareas va, se intercala: el vínculo directo entre ellas se reemplaza.
 */
export function addLooseTask(plan: ProjectPlan, input: LooseTaskInput, newId: NewId): ProjectPlan {
  if (!input.name.trim()) throw new Error('La tarea necesita nombre');
  if (input.afterTaskId && input.afterTaskId === input.beforeTaskId) throw new Error('Elegí dos tareas distintas');
  const task: PlanTask = {
    id: newId(),
    name: input.name.trim(),
    kind: input.kind,
    sortOrder: 0,
    durationMode: 'manual',
    durationDays: input.kind === 'milestone' ? 0 : Math.max(1, Math.round(input.durationDays)),
    calendar: input.kind === 'milestone' ? 'working' : input.calendar,
    crews: 1,
  };
  const anchor = input.afterTaskId ?? input.beforeTaskId;
  if (anchor) {
    const anchorTask = getTask(plan, anchor);
    task.rubro = anchorTask.rubro;
    task.sector = anchorTask.sector;
  }
  if (input.beforeTaskId) getTask(plan, input.beforeTaskId);

  const tasks = [...plan.tasks];
  const at = input.afterTaskId
    ? tasks.findIndex(t => t.id === input.afterTaskId) + 1
    : input.beforeTaskId ? tasks.findIndex(t => t.id === input.beforeTaskId) : tasks.length;
  tasks.splice(at, 0, task);

  let deps = plan.dependencies;
  if (input.afterTaskId && input.beforeTaskId) {
    deps = deps.filter(d => !(d.predecessorId === input.afterTaskId && d.successorId === input.beforeTaskId));
  }
  if (input.afterTaskId) deps = [...deps, fs(input.afterTaskId, task.id)];
  if (input.beforeTaskId) deps = [...deps, fs(task.id, input.beforeTaskId)];
  return { ...plan, tasks: renumber(tasks), dependencies: dedupeDeps(deps) };
}

/** Quita una tarea sin ítems; sus predecesoras quedan unidas con sus sucesoras. */
export function removeTask(plan: ProjectPlan, taskId: string): ProjectPlan {
  getTask(plan, taskId);
  if (plan.allocations.some(a => a.taskId === taskId)) {
    throw new Error('La tarea tiene ítems del presupuesto: sacalos del plan o juntala con otra');
  }
  return removeTasksWithBridge(plan, new Set([taskId]));
}

/** Deja una sola predecesora (FC con desfasaje) o ninguna. */
export function setPredecessor(plan: ProjectPlan, taskId: string, predecessorId: string | null, lagDays = 0): ProjectPlan {
  getTask(plan, taskId);
  if (predecessorId) {
    getTask(plan, predecessorId);
    if (predecessorId === taskId || successorsOf(plan, taskId).has(predecessorId)) {
      throw new Error('Ese vínculo formaría un ciclo');
    }
  }
  const deps = plan.dependencies.filter(d => d.successorId !== taskId);
  if (predecessorId) deps.push({ predecessorId, successorId: taskId, linkType: LinkType.FS, lagDays: Math.round(lagDays) });
  return { ...plan, dependencies: deps };
}

/** Cambia datos de una tarea; un hito queda siempre en 0 días. */
export function updateTask(plan: ProjectPlan, taskId: string, patch: Partial<Omit<PlanTask, 'id' | 'sortOrder'>>): ProjectPlan {
  getTask(plan, taskId);
  return {
    ...plan,
    tasks: plan.tasks.map(t => {
      if (t.id !== taskId) return t;
      const next = { ...t, ...patch };
      if (next.kind === 'milestone') return { ...next, durationMode: 'manual', durationDays: 0, calendar: 'working' };
      return next;
    }),
  };
}

/** Pesos del ítem en cada una de sus tareas (tienen que sumar 100). */
export function setItemWeights(plan: ProjectPlan, budgetItemId: string, weights: Record<string, number>): ProjectPlan {
  const own = plan.allocations.filter(a => a.budgetItemId === budgetItemId);
  if (own.some(a => !(weights[a.taskId] > 0))) throw new Error('Cada tarea del ítem necesita un porcentaje mayor que 0');
  const total = own.reduce((acc, a) => acc + weights[a.taskId], 0);
  if (Math.abs(total - 100) > 0.01) throw new Error(`Los porcentajes suman ${round4(total)} % y tienen que sumar 100 %`);
  return {
    ...plan,
    allocations: plan.allocations.map(a => a.budgetItemId === budgetItemId ? { ...a, costWeight: round4(weights[a.taskId]) } : a),
  };
}

// ─── Ítems dentro y fuera del plan ────────────────────────────────────────────

/** Tareas de ejecución que solo llevaban ítems de `itemIds` y quedarían sin ítems. */
function orphanedBy(plan: ProjectPlan, itemIds: Set<string>): Set<string> {
  const touched = new Set(plan.allocations.filter(a => itemIds.has(a.budgetItemId)).map(a => a.taskId));
  const keeps = new Set(plan.allocations.filter(a => !itemIds.has(a.budgetItemId)).map(a => a.taskId));
  return new Set([...touched].filter(id => !keeps.has(id)));
}

/**
 * Saca un ítem del plan (gastos generales, seguros, honorarios: costo sin
 * tiempo). Sus tareas propias se quitan; las compartidas siguen con los demás ítems.
 */
export function excludeItem(plan: ProjectPlan, budgetItemId: string, reason?: string): ProjectPlan {
  const ids = new Set([budgetItemId]);
  const orphans = orphanedBy(plan, ids);
  const next = removeTasksWithBridge({ ...plan, allocations: plan.allocations.filter(a => a.budgetItemId !== budgetItemId) }, orphans);
  return {
    ...next,
    exclusions: [
      ...plan.exclusions.filter(e => e.budgetItemId !== budgetItemId),
      { budgetItemId, reason: reason?.trim() || undefined },
    ],
  };
}

/**
 * Planifica un ítem pendiente (o que estaba fuera del plan) con una tarea 1:1,
 * ubicada después de la última tarea de su rubro.
 */
export function planItem(plan: ProjectPlan, source: PlanSourceItem, newId: NewId): ProjectPlan {
  if (plan.allocations.some(a => a.budgetItemId === source.id)) throw new Error('El ítem ya está en el plan');
  const task = taskFromSourceItem(source, newId(), 0);
  const tasks = [...plan.tasks];
  const lastOfRubro = source.rubro ? tasks.map(t => t.rubro).lastIndexOf(source.rubro) : -1;
  tasks.splice(lastOfRubro >= 0 ? lastOfRubro + 1 : tasks.length, 0, task);
  return {
    ...plan,
    tasks: renumber(tasks),
    allocations: [...plan.allocations, { taskId: task.id, budgetItemId: source.id, costWeight: 100 }],
    exclusions: plan.exclusions.filter(e => e.budgetItemId !== source.id),
  };
}

/**
 * Ajusta el plan a los ítems que hoy tiene el presupuesto: quita asignaciones y
 * exclusiones de ítems borrados, y las tareas que quedaron sin ningún ítem.
 * Los ítems nuevos quedan pendientes (el plan no se regenera).
 */
export function reconcileWithBudget(plan: ProjectPlan, itemIds: string[]): { plan: ProjectPlan; removedItems: number } {
  const current = new Set(itemIds);
  const gone = new Set([
    ...plan.allocations.map(a => a.budgetItemId),
    ...plan.exclusions.map(e => e.budgetItemId),
  ].filter(id => !current.has(id)));
  if (gone.size === 0) return { plan, removedItems: 0 };
  const orphans = orphanedBy(plan, gone);
  const next = removeTasksWithBridge({ ...plan, allocations: plan.allocations.filter(a => !gone.has(a.budgetItemId)) }, orphans);
  return {
    plan: { ...next, exclusions: plan.exclusions.filter(e => !gone.has(e.budgetItemId)) },
    removedItems: gone.size,
  };
}
