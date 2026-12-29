// Reprogramar el plan de tareas con lo que pasó en obra, y correr tareas a mano.
// Todo es un cambio del plan vigente (save_project_plan): la línea base no se toca.
import { Holiday, LinkType, PlanTask, ProjectPlan } from '../types';
import { ScheduleResult, resolveConstraintStart } from './scheduleEngine';
import { planDependencyToProject, planFinish, schedulePlan, stretchOverheadTasks } from './taskPlan';
import { OVERHEAD_NODE, planNode } from './autoPlan';
import { addDays, addWorkingDays, subtractWorkingDays, toLocalDate } from './calculationService';

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface Calendar { workingDays: number[]; holidays: Holiday[] }

const taskCalendar = (task: PlanTask, cal: Calendar): Calendar =>
  task.calendar === 'calendar' ? { workingDays: ALL_DAYS, holidays: [] } : cal;

/** Días hábiles del calendario entre `from` y `to`, los dos incluidos (0 si `to` es anterior). */
export function countWorkingDays(from: string, to: string, cal: Calendar): number {
  if (to < from) return 0;
  const hol = new Set(cal.holidays.map(h => h.date));
  let n = 0;
  const d = toLocalDate(from);
  for (let i = 0; i < 3700; i++) {
    const s = iso(d);
    if (s > to) break;
    if (cal.workingDays.includes(d.getDay()) && !hol.has(s)) n++;
    d.setDate(d.getDate() + 1);
  }
  return n;
}

/** Días hábiles que se corre `b` respecto de `a` (negativo si es antes). */
export function workingDayShift(a: string, b: string, cal: Calendar): number {
  if (a === b) return 0;
  return b > a ? countWorkingDays(addDays(a, 1), b, cal) : -countWorkingDays(addDays(b, 1), a, cal);
}

// ── Lo que pasó en obra ──────────────────────────────────────────────────────

export interface TaskActual {
  /** Fecha de la primera medición con avance. */
  firstMeasuredOn: string;
  firstPercent: number;
  /** Fecha en que llegó al 100 % (null si sigue en curso). */
  doneOn: string | null;
  /** % vigente y fecha de la última medición. */
  percent: number;
  lastMeasuredOn: string;
}

type EntryLike = {
  id: string; taskId: string; measuredOn: string; recordedAt: string; cumulativePercent: number; supersedesEntryId?: string | null;
};

/**
 * Avance real de cada tarea. Usa las mediciones vigentes: sin las reemplazadas por una corrección
 * y, si hay dos del mismo día, la última cargada (la misma regla que `currentTaskProgress`).
 * Las tareas sin avance mayor a 0 no aparecen. Con `today`, las mediciones posteriores no cuentan.
 */
export function taskActuals(entries: EntryLike[], today?: string): Map<string, TaskActual> {
  const superseded = new Set(entries.map(e => e.supersedesEntryId).filter(Boolean));
  const byDay = new Map<string, EntryLike>();
  entries.forEach(e => {
    if (superseded.has(e.id)) return;
    if (today && e.measuredOn > today) return; // una medición con fecha futura no cuenta todavía
    const key = `${e.taskId}|${e.measuredOn}`;
    const prev = byDay.get(key);
    if (!prev || e.recordedAt > prev.recordedAt) byDay.set(key, e);
  });
  const byTask = new Map<string, EntryLike[]>();
  byDay.forEach(e => byTask.set(e.taskId, [...(byTask.get(e.taskId) ?? []), e]));
  const result = new Map<string, TaskActual>();
  byTask.forEach((list, taskId) => {
    list.sort((a, b) => a.measuredOn.localeCompare(b.measuredOn));
    const first = list.find(e => e.cumulativePercent > 0);
    if (!first) return;
    const last = list[list.length - 1];
    const done = last.cumulativePercent >= 100 ? list.find(e => e.cumulativePercent >= 100)! : null;
    result.set(taskId, {
      firstMeasuredOn: first.measuredOn,
      firstPercent: first.cumulativePercent,
      doneOn: done ? done.measuredOn : null,
      percent: last.cumulativePercent,
      lastMeasuredOn: last.measuredOn,
    });
  });
  return result;
}

// ── Comparar dos planes ─────────────────────────────────────────────────────

export type ChangeReason = 'done' | 'in-progress' | 'late-start' | 'shifted' | 'follows';

export interface PlanChange {
  taskId: string;
  name: string;
  before: { start: string; end: string };
  after: { start: string; end: string };
  /** Días hábiles que se corre el fin (negativo: termina antes). */
  days: number;
  reason: ChangeReason;
  percent?: number;
}

export interface LinkAdjustment {
  predecessorId: string;
  successorId: string;
  predecessorName: string;
  successorName: string;
  lagBefore: number;
  lagAfter: number;
}

export interface PlanUpdate {
  plan: ProjectPlan;
  changes: PlanChange[];
  endBefore: string | null;
  endAfter: string | null;
  /** Días hábiles que se corre el fin de obra. */
  endShift: number;
  counts: { done: number; inProgress: number; lateStart: number; follows: number };
  adjustedLinks: LinkAdjustment[];
  /** Tareas sin avance cargado que quedan como estaban porque otras que van después ya empezaron. */
  unmeasured: string[];
  /**
   * Tareas empezadas que un vínculo corre más tarde de cuando empezaron de verdad (en obra se solaparon).
   * Sin `adjustLinks` quedan así y se avisa; con `adjustLinks` se ajusta el desfasaje (ver adjustedLinks).
   */
  conflicts: { taskId: string; name: string; actualStart: string; scheduledStart: string }[];
  /** Tareas ya empezadas que este cambio movería (Correr no lo permite). */
  movesStarted: string[];
}

function comparePlans(
  before: Map<string, ScheduleResult>,
  after: Map<string, ScheduleResult>,
  plan: ProjectPlan,
  reasons: Map<string, ChangeReason>,
  percents: Map<string, number>,
  cal: Calendar,
): PlanChange[] {
  const changes: PlanChange[] = [];
  plan.tasks.forEach(t => {
    const b = before.get(t.id); const a = after.get(t.id);
    if (!b || !a || (b.start === a.start && b.end === a.end)) return;
    changes.push({
      taskId: t.id, name: t.name,
      before: { start: b.start, end: b.end }, after: { start: a.start, end: a.end },
      days: workingDayShift(b.end, a.end, cal),
      reason: reasons.get(t.id) ?? 'follows',
      percent: percents.get(t.id),
    });
  });
  return changes;
}

function summarize(
  oldPlan: ProjectPlan, newPlan: ProjectPlan, startDate: string, cal: Calendar,
  reasons: Map<string, ChangeReason>, percents: Map<string, number>, adjustedLinks: LinkAdjustment[],
  before = schedulePlan(oldPlan, startDate, cal.workingDays, cal.holidays),
): PlanUpdate {
  // Al guardar se estiran los gastos generales: la vista previa ya los muestra así.
  newPlan = stretchOverheadTasks(newPlan, startDate, cal.workingDays, cal.holidays);
  const after = schedulePlan(newPlan, startDate, cal.workingDays, cal.holidays);
  const changes = comparePlans(before, after, newPlan, reasons, percents, cal);
  const endBefore = planFinish(before);
  const endAfter = planFinish(after);
  const count = (r: ChangeReason) => [...reasons.values()].filter(x => x === r).length;
  return {
    plan: newPlan,
    changes,
    endBefore,
    endAfter,
    endShift: endBefore && endAfter ? workingDayShift(endBefore, endAfter, cal) : 0,
    counts: {
      done: count('done'), inProgress: count('in-progress'), lateStart: count('late-start'),
      follows: changes.filter(c => c.reason === 'follows').length,
    },
    adjustedLinks,
    unmeasured: [],
    conflicts: [],
    movesStarted: [],
  };
}

// ── Actualizar el plan con lo real ──────────────────────────────────────────

export type RemainingMode = 'pace' | 'planned';

export interface ReprogramOptions {
  mode?: RemainingMode;
  /** Ajustar el desfasaje de los vínculos que correrían una tarea empezada. Solo con confirmación expresa. */
  adjustLinks?: boolean;
}

/**
 * Pasa al plan lo que pasó en obra:
 * - terminadas: inicio y fin reales (duración a mano);
 * - en curso: inicio real y fin proyectado; con `pace`, al ritmo medido (si el 60 % llevó
 *   14 días, el total son 24); con `planned`, con la duración que tenía. Nunca termina antes de mañana;
 * - tareas de ejecución sin avance que debían haber empezado: no antes de hoy;
 * - las que dependen de ellas se corren con el motor.
 * El inicio real se estima con la primera medición: si el 20 % de una tarea de 10 días se midió
 * el 5-dic, empezó 2 días hábiles antes. Si la tarea ya tiene «no antes de» anterior a esa medición
 * (por ejemplo, de una actualización anterior), se usa esa fecha: así el inicio no se corre de una
 * actualización a la otra. Si un vínculo empujaría una tarea empezada más tarde de lo que empezó de
 * verdad (se solapó en obra), se informa en `conflicts`; el desfasaje se ajusta solo con `adjustLinks`.
 */
export function reprogramWithActuals(
  plan: ProjectPlan,
  entries: EntryLike[],
  today: string,
  startDate: string,
  cal: Calendar,
  options: ReprogramOptions = {},
): PlanUpdate {
  const mode = options.mode ?? 'pace';
  const before = schedulePlan(plan, startDate, cal.workingDays, cal.holidays);
  const actuals = taskActuals(entries, today);
  const reasons = new Map<string, ChangeReason>();
  const percents = new Map<string, number>();
  const anchors = new Map<string, string>();
  // Los gastos generales sin vínculos acompañan toda la obra (stretchOverheadTasks): no se corren.
  const linked = new Set(plan.dependencies.flatMap(d => [d.predecessorId, d.successorId]));
  const isOverhead = (t: PlanTask) => !linked.has(t.id) && !t.startNotBefore
    && planNode({ id: t.id, rubro: t.rubro ?? '', name: t.name }) === OVERHEAD_NODE;

  const tasks = plan.tasks.map(task => {
    const a = actuals.get(task.id);
    if (!a || task.kind === 'milestone' || isOverhead(task)) return task;
    const c = taskCalendar(task, cal);
    const planned = Math.max(1, before.get(task.id)?.duration ?? task.durationDays ?? 1);
    const doneBefore = Math.round(planned * Math.min(100, a.firstPercent) / 100);
    let start = task.startNotBefore && task.startNotBefore <= a.firstMeasuredOn
      ? task.startNotBefore
      : doneBefore > 1 ? subtractWorkingDays(a.firstMeasuredOn, doneBefore, c.workingDays, c.holidays) : a.firstMeasuredOn;
    if (start < startDate) start = startDate;
    start = addWorkingDays(start, 1, c.workingDays, c.holidays);
    let days: number;
    if (a.doneOn) {
      days = Math.max(1, countWorkingDays(start, a.doneOn, c));
      reasons.set(task.id, 'done');
    } else {
      const elapsed = Math.max(1, countWorkingDays(start, a.lastMeasuredOn, c));
      days = mode === 'pace'
        ? Math.max(elapsed + 1, Math.ceil(elapsed * 100 / a.percent))
        : Math.max(elapsed + 1, planned);
      // En curso: no puede terminar antes de mañana.
      const tomorrow = addWorkingDays(addDays(today, 1), 1, c.workingDays, c.holidays);
      days = Math.max(days, countWorkingDays(start, tomorrow, c));
      reasons.set(task.id, 'in-progress');
      percents.set(task.id, a.percent);
    }
    anchors.set(task.id, start);
    return { ...task, durationMode: 'manual' as const, durationDays: days, startNotBefore: start };
  });

  let next: ProjectPlan = { ...plan, tasks };

  // Lo que no empezó y ya tendría que haber empezado: no antes de hoy. Si alguna tarea que va
  // después ya empezó, esta seguramente se hizo sin que se cargue el avance: se deja como está.
  const ancestors = new Set<string>();
  const stack = [...anchors.keys()];
  while (stack.length) {
    const id = stack.pop()!;
    plan.dependencies.forEach(d => {
      if (d.successorId === id && !ancestors.has(d.predecessorId)) { ancestors.add(d.predecessorId); stack.push(d.predecessorId); }
    });
  }
  const unmeasured: string[] = [];
  const planned = schedulePlan(next, startDate, cal.workingDays, cal.holidays);
  next = {
    ...next,
    tasks: next.tasks.map(task => {
      if (task.kind !== 'work' || anchors.has(task.id) || isOverhead(task)) return task;
      const s = planned.get(task.id);
      if (!s || s.start >= today) return task;
      if (ancestors.has(task.id)) { unmeasured.push(task.name); return task; }
      reasons.set(task.id, 'late-start');
      return { ...task, startNotBefore: today };
    }),
  };
  const adjustedLinks: LinkAdjustment[] = [];
  const nameOf = new Map(plan.tasks.map(t => [t.id, t.name]));

  // Con confirmación expresa, las empezadas quedan donde empezaron: si un vínculo las corre, se
  // achica su desfasaje. Sin ella, los vínculos no se tocan y se informa el conflicto.
  for (let round = 0; options.adjustLinks && round < 8; round++) {
    const sched = schedulePlan(next, startDate, cal.workingDays, cal.holidays);
    let changed = false;
    const deps = next.dependencies.map(dep => {
      const target = anchors.get(dep.successorId);
      const pred = sched.get(dep.predecessorId);
      const succ = sched.get(dep.successorId);
      const task = next.tasks.find(t => t.id === dep.successorId);
      if (!target || !pred || !succ || !task || succ.start <= target) return dep;
      const c = taskCalendar(task, cal);
      const cand = resolveConstraintStart(planDependencyToProject(dep), pred, succ.duration, c.workingDays, c.holidays);
      if (cand <= target) return dep;
      const over = Math.round((toLocalDate(cand).getTime() - toLocalDate(target).getTime()) / 86400000);
      changed = true;
      return { ...dep, lagDays: dep.lagDays - over };
    });
    if (!changed) break;
    next = { ...next, dependencies: deps };
  }
  plan.dependencies.forEach((d, i) => {
    const n = next.dependencies[i];
    if (n.lagDays !== d.lagDays) adjustedLinks.push({
      predecessorId: d.predecessorId, successorId: d.successorId,
      predecessorName: nameOf.get(d.predecessorId) ?? '', successorName: nameOf.get(d.successorId) ?? '',
      lagBefore: d.lagDays, lagAfter: n.lagDays,
    });
  });

  const finalSchedule = schedulePlan(next, startDate, cal.workingDays, cal.holidays);
  const conflicts: PlanUpdate['conflicts'] = [];
  anchors.forEach((actualStart, taskId) => {
    const s = finalSchedule.get(taskId);
    if (s && s.start > actualStart) conflicts.push({ taskId, name: nameOf.get(taskId) ?? '', actualStart, scheduledStart: s.start });
  });
  return { ...summarize(plan, next, startDate, cal, reasons, percents, adjustedLinks, before), unmeasured, conflicts };
}

// ── Correr tareas a mano ────────────────────────────────────────────────────

export type ShiftBy = { days: number } | { date: string };

/**
 * Corre tareas: N días hábiles más tarde de donde están hoy en el plan, o «no empezar antes de»
 * una fecha. Las que dependen de ellas se corren con el motor.
 */
export function shiftTasks(
  plan: ProjectPlan,
  taskIds: string[],
  by: ShiftBy,
  startDate: string,
  cal: Calendar,
  startedIds: Set<string> = new Set(),
): PlanUpdate {
  const before = schedulePlan(plan, startDate, cal.workingDays, cal.holidays);
  const ids = new Set(taskIds);
  const reasons = new Map<string, ChangeReason>();
  const tasks = plan.tasks.map(task => {
    if (!ids.has(task.id)) return task;
    const s = before.get(task.id);
    if (!s) return task;
    const c = taskCalendar(task, cal);
    const startNotBefore = 'days' in by
      ? (by.days > 0 ? addWorkingDays(s.start, by.days + 1, c.workingDays, c.holidays) : s.start)
      : by.date;
    reasons.set(task.id, 'shifted');
    return { ...task, startNotBefore };
  });
  const result = summarize(plan, { ...plan, tasks }, startDate, cal, reasons, new Map(), [], before);
  // Lo que ya empezó no se mueve: si el cambio corre alguna tarea empezada, se informa y no se aplica.
  const movesStarted = result.changes.filter(c => startedIds.has(c.taskId) && c.after.start !== c.before.start).map(c => c.name);
  return { ...result, movesStarted };
}

// ── Cambiar las fechas de una tarea ─────────────────────────────────────────

/** Un vínculo que no deja empezar la tarea en la fecha pedida. */
export interface LinkOverlap {
  predecessorId: string;
  name: string;
  /** La anterior es una espera (fraguado, curado): solaparla no es lo mismo que solapar cuadrillas. */
  isWait: boolean;
  /** Días hábiles en que las dos coinciden (0 si solo se pierde el desfasaje entre ellas). */
  days: number;
  /** Primera fecha que admite el vínculo. */
  earliest: string;
}

export interface TaskDatesEdit {
  /** Inicio pedido. Sin cargar, el inicio lo sigue decidiendo el plan. */
  start?: string;
  /** Duración a mano, en días del calendario de la tarea. */
  durationDays?: number;
  /** Frentes: la duración se vuelve a calcular con cantidad ÷ (rendimiento × frentes). */
  crews?: number;
  /** Achicar el desfasaje de los vínculos que no dejan empezar ese día. Solo con confirmación expresa. */
  allowOverlap?: boolean;
  /** Volver a 0 los solapes (fin-comienzo con desfasaje negativo) que ya tenía la tarea. */
  clearOverlap?: boolean;
}

export interface TaskDatesUpdate extends PlanUpdate {
  overlaps: LinkOverlap[];
}

/** Días de la tarea entre dos fechas, según su calendario (hábiles o corridos). */
export function taskDaysBetween(task: PlanTask, start: string, end: string, cal: Calendar): number {
  return countWorkingDays(start, end, taskCalendar(task, cal));
}

/** Fecha en que termina la tarea si empieza en `start` y dura `days`. */
export function taskEndFrom(task: PlanTask, start: string, days: number, cal: Calendar): string {
  const c = taskCalendar(task, cal);
  return addWorkingDays(start, Math.max(1, days), c.workingDays, c.holidays);
}

/**
 * Cambia el inicio, la duración o los frentes de una tarea y calcula qué mueve. Un inicio más tarde
 * queda como «no antes de». Uno más temprano de lo que admiten sus vínculos se informa en `overlaps`:
 * sin `allowOverlap` mandan los vínculos y la tarea arranca lo antes que ellos permiten.
 */
export function editTaskDates(
  plan: ProjectPlan,
  taskId: string,
  edit: TaskDatesEdit,
  startDate: string,
  cal: Calendar,
  startedIds: Set<string> = new Set(),
): TaskDatesUpdate {
  const before = schedulePlan(plan, startDate, cal.workingDays, cal.holidays);
  const original = plan.tasks.find(t => t.id === taskId)!;
  const c = taskCalendar(original, cal);
  const patch: Partial<PlanTask> = {};
  if (edit.crews !== undefined) { patch.crews = Math.max(1, Math.round(edit.crews)); patch.durationMode = 'yield'; }
  if (edit.durationDays !== undefined) { patch.durationMode = 'manual'; patch.durationDays = Math.max(1, Math.round(edit.durationDays)); }
  const start = edit.start && addWorkingDays(edit.start < startDate ? startDate : edit.start, 1, c.workingDays, c.holidays);
  if (start) patch.startNotBefore = start;
  // Un gasto general suelto se estira solo con la obra; con «no antes de» respeta lo que se cargó.
  else if (!original.startNotBefore && !plan.dependencies.some(d => d.predecessorId === taskId || d.successorId === taskId)
    && planNode({ id: original.id, rubro: original.rubro ?? '', name: original.name }) === OVERHEAD_NODE) {
    patch.startNotBefore = before.get(taskId)?.start;
  }

  let dependencies = edit.clearOverlap
    ? plan.dependencies.map(d => (d.successorId === taskId && d.linkType === LinkType.FS && d.lagDays < 0 ? { ...d, lagDays: 0 } : d))
    : plan.dependencies;
  let next: ProjectPlan = { ...plan, dependencies, tasks: plan.tasks.map(t => (t.id === taskId ? { ...t, ...patch } : t)) };

  const overlaps: LinkOverlap[] = [];
  const adjustedLinks: LinkAdjustment[] = [];
  if (start) {
    const sched = schedulePlan(next, startDate, cal.workingDays, cal.holidays);
    const duration = sched.get(taskId)!.duration;
    const earliestFor = (d: ProjectPlan['dependencies'][number]) =>
      resolveConstraintStart(planDependencyToProject(d), sched.get(d.predecessorId)!, duration, c.workingDays, c.holidays);
    dependencies = dependencies.map(dep => {
      const pred = sched.get(dep.predecessorId);
      if (dep.successorId !== taskId || !pred) return dep;
      const candidate = earliestFor(dep);
      if (candidate <= start) return dep;
      const predTask = plan.tasks.find(t => t.id === dep.predecessorId)!;
      const end = sched.get(taskId)!.duration > 0 ? addWorkingDays(start, duration, c.workingDays, c.holidays) : start;
      const from = pred.start > start ? pred.start : start;
      const to = pred.end < end ? pred.end : end;
      overlaps.push({
        predecessorId: dep.predecessorId, name: predTask.name, isWait: predTask.kind === 'wait',
        days: countWorkingDays(from, to, cal),
        earliest: addWorkingDays(candidate, 1, c.workingDays, c.holidays),
      });
      if (!edit.allowOverlap) return dep;
      let adjusted = dep;
      for (let round = 0; round < 40; round++) {
        const cand = earliestFor(adjusted);
        if (cand <= start) break;
        const over = Math.round((toLocalDate(cand).getTime() - toLocalDate(start).getTime()) / 86400000);
        adjusted = { ...adjusted, lagDays: adjusted.lagDays - over };
      }
      adjustedLinks.push({
        predecessorId: dep.predecessorId, successorId: taskId, predecessorName: predTask.name, successorName: original.name,
        lagBefore: dep.lagDays, lagAfter: adjusted.lagDays,
      });
      return adjusted;
    });
    next = { ...next, dependencies };
    // Si se respetan los vínculos, «no antes de» una fecha que no se cumple no dice nada: se saca.
    if (overlaps.length > 0 && !edit.allowOverlap) {
      next = { ...next, tasks: next.tasks.map(t => (t.id === taskId ? { ...t, startNotBefore: undefined } : t)) };
    }
  }

  const result = summarize(plan, next, startDate, cal, new Map([[taskId, 'shifted' as const]]), new Map(), adjustedLinks, before);
  const movesStarted = result.changes.filter(x => startedIds.has(x.taskId) && x.after.start !== x.before.start).map(x => x.name);
  return { ...result, movesStarted, overlaps };
}
