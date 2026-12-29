import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Hammer, Hourglass, Flag, Scissors, Combine, Undo2, Ban, Trash2, Plus, Save, RotateCcw,
  AlertTriangle, Info, CheckCircle2, Loader2, Pencil, ChevronDown, List, GanttChartSquare, TrendingUp,
  RefreshCw, MoveRight, UserPlus,
} from 'lucide-react';
import { Holiday, PlanTask, PlanTaskKind, ProjectPlan } from '../types';
import {
  criticalTasks, currentTaskProgress, itemPlanStatus, planCostTotals, schedulePlan, taskCosts, validatePlan,
} from '../services/taskPlan';
import {
  addLooseTask, excludeItem, joinTasks, planItem, rejoinItem, removeTask, setPredecessor,
  splitTask, successorsOf, updateTask,
} from '../services/taskPlanEdit';
import { toLocalDate } from '../services/calculationService';
import { newPlanId, UseProjectPlan } from '../hooks/useProjectPlan';
import { PlanSplitDialog } from './PlanSplitDialog';
import { PlanLooseTaskDialog } from './PlanLooseTaskDialog';
import { PlanJoinDialog } from './PlanJoinDialog';
import { PlanTasksGantt } from './PlanTasksGantt';
import { PlanItemInfo } from '../services/planItems';
import { TaskProgressEntry, planningHistoryService } from '../services/planningHistoryService';
import { ProgressDialog } from './planning/ProgressDialog';
import { ReprogramDialog, ShiftDialog, longDay } from './planning/ReprogramDialogs';
import { PlanUpdate, ReprogramOptions, ShiftBy, reprogramWithActuals, shiftTasks, taskActuals } from '../services/reprogram';
import { useStaff } from '../src/features/staff/useStaffStore';
import { useStaffBookings } from '../src/features/staff/useStaffBookings';
import { TaskStaffChips, TaskStaffPicker } from '../src/features/staff/TaskStaff';
import { StaffBooking } from '../src/features/staff/staffTypes';
export type { PlanItemInfo } from '../services/planItems';

interface Props {
  planState: UseProjectPlan;
  items: PlanItemInfo[];
  projectId: string;
  startDate: string;
  workingDays: number[];
  holidays: Holiday[];
  canEdit: boolean;
  /** Avance por tarea (línea base y registro de avance en la base). */
  progress?: {
    projectId: string;
    available: boolean;
    entries: TaskProgressEntry[];
    /** Fechas por tarea de la línea base vigente, si se fijó desde el plan. */
    baseline?: Map<string, { start: string; end: string }>;
    /** Se registró avance en la tarea: el servidor ya derivó el de sus ítems. */
    onSaved: (taskId: string, itemIds: string[]) => void;
    /** Si está, el avance se carga en otra pantalla (Avance y control) y el botón lleva ahí. */
    recordIn?: () => void;
  };
}

const money = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`;
const shortDate = (s: string) => toLocalDate(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
const pct = (n: number) => `${Math.round(n * 100) / 100} %`;
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const habiles = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'día hábil' : 'días hábiles'}`;
const KIND_ICON: Record<PlanTaskKind, React.ReactNode> = {
  work: <Hammer size={14} className="text-blue-600" />,
  wait: <Hourglass size={14} className="text-amber-600" />,
  milestone: <Flag size={14} className="text-violet-600" />,
};
const smallBtn = 'flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md border border-slate-200 text-slate-600 bg-white hover:bg-slate-50';

export const PlanTasks: React.FC<Props> = ({ planState, items, projectId, startDate, workingDays, holidays, canEdit, progress }) => {
  const { plan, apply } = planState;
  const [filter, setFilter] = useState<'tasks' | 'pending' | 'excluded'>('tasks');
  const [joinMode, setJoinMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [splitting, setSplitting] = useState<PlanTask | null>(null);
  const [adding, setAdding] = useState<PlanTaskKind | null>(null);
  const [joining, setJoining] = useState(false);
  const [shiftMode, setShiftMode] = useState(false);
  const [shifting, setShifting] = useState(false);
  const [reprogramming, setReprogramming] = useState(false);
  /** Último cambio de fechas guardado desde acá, para poder deshacerlo. */
  const [lastChange, setLastChange] = useState<{ prev: ProjectPlan; text: string; revision?: number | null } | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'gantt'>('list');
  const [focus, setFocus] = useState<string | null>(null);
  const [measuring, setMeasuring] = useState<PlanTask | null>(null);
  const taskPct = useMemo(() => currentTaskProgress(progress?.entries ?? []), [progress?.entries]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [staffing, setStaffing] = useState<string | null>(null);
  const { status: staffStatus, staff, taskStaff, organizationId, load: loadStaff } = useStaff();
  const { bookings: savedBookings, loading: bookingsLoading, failed: bookingsFailed } = useStaffBookings();
  const today = useMemo(todayIso, []);
  const cal = useMemo(() => ({ workingDays, holidays }), [workingDays, holidays]);
  const entries = progress?.entries;
  const actuals = useMemo(() => taskActuals(entries ?? [], today), [entries, today]);

  const itemsById = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const itemIds = useMemo(() => items.map(i => i.id), [items]);
  const costs = useMemo(() => new Map(items.map(i => [i.id, i.cost])), [items]);

  const derived = useMemo(() => {
    if (!plan) return null;
    const schedule = schedulePlan(plan, startDate, workingDays, holidays);
    const byTask = new Map<string, { itemId: string; weight: number }[]>();
    const tasksByItem = new Map<string, string[]>();
    plan.allocations.forEach(a => {
      byTask.set(a.taskId, [...(byTask.get(a.taskId) ?? []), { itemId: a.budgetItemId, weight: a.costWeight }]);
      tasksByItem.set(a.budgetItemId, [...(tasksByItem.get(a.budgetItemId) ?? []), a.taskId]);
    });
    const predecessor = new Map<string, string>();
    plan.dependencies.forEach(d => { if (!predecessor.has(d.successorId)) predecessor.set(d.successorId, d.predecessorId); });
    const incoming = new Map<string, number>();
    plan.dependencies.forEach(d => incoming.set(d.successorId, (incoming.get(d.successorId) ?? 0) + 1));
    return {
      schedule,
      byTask,
      tasksByItem,
      predecessor,
      incoming,
      taskCost: taskCosts(plan, costs),
      totals: planCostTotals(plan, costs),
      status: itemPlanStatus(plan, itemIds),
      issues: validatePlan(plan, itemIds),
      end: [...schedule.values()].reduce((max, s) => (s.end > max ? s.end : max), startDate),
    };
  }, [plan, startDate, workingDays, holidays, costs, itemIds]);

  const critical = useMemo(
    () => (plan && derived && view === 'gantt' ? criticalTasks(plan, startDate, workingDays, holidays, derived.schedule) : new Set<string>()),
    [plan, derived, view, startDate, workingDays, holidays],
  );
  // Con avance cargado y el plan guardado: cómo quedaría el plan con lo que pasó en obra.
  const savedClean = !!plan && plan.revision !== null && !planState.dirty;
  const forecast = useMemo(
    () => (plan && savedClean && progress?.available && (entries?.length ?? 0) > 0
      ? reprogramWithActuals(plan, entries!, today, startDate, cal) : null),
    [plan, savedClean, progress?.available, entries, today, startDate, cal],
  );
  const computeReprogram = useCallback(
    (opts: ReprogramOptions) => reprogramWithActuals(plan!, entries ?? [], today, startDate, cal, opts),
    [plan, entries, today, startDate, cal],
  );
  const shiftIds = useMemo(() => [...selected], [selected]);
  const startedIds = useMemo(() => new Set(actuals.keys()), [actuals]);
  const computeShift = useCallback(
    (by: ShiftBy) => shiftTasks(plan!, shiftIds, by, startDate, cal, startedIds),
    [plan, shiftIds, startDate, cal, startedIds],
  );
  // Deshacer solo vale sobre el plan que dejó ese cambio: si se editó, se recargó o lo guardó otra
  // persona (cambió la revisión), deja de ofrecerse para no pisar nada.
  const planRevision = plan?.revision ?? null;
  useEffect(() => {
    if (!lastChange) return;
    if (planState.dirty || planState.conflict) { setLastChange(null); return; }
    if (lastChange.revision === undefined) setLastChange(c => (c ? { ...c, revision: planRevision } : c));
    else if (lastChange.revision !== planRevision) setLastChange(null);
  }, [lastChange, planRevision, planState.dirty, planState.conflict]);

  // Personal asignado: al guardar, la base borra las asignaciones de las tareas que salieron del plan.
  const savedRevision = useRef<number | null>(null);
  useEffect(() => {
    if (planRevision === null || planState.dirty) return;
    if (savedRevision.current !== null && savedRevision.current !== planRevision && staffStatus === 'ready') loadStaff(organizationId);
    savedRevision.current = planRevision;
  }, [planRevision, planState.dirty, staffStatus, organizationId, loadStaff]);
  const staffOf = useMemo(() => {
    const byId = new Map(staff.map(s => [s.id, s]));
    const m = new Map<string, typeof staff>();
    taskStaff.forEach(t => {
      const s = byId.get(t.staffId);
      if (s && t.projectId === projectId) m.set(t.taskId, [...(m.get(t.taskId) ?? []), s]);
    });
    return m;
  }, [staff, taskStaff, projectId]);
  // Las fechas de esta obra son las del plan en pantalla; las de las otras, las guardadas.
  const bookings = useMemo<StaffBooking[]>(() => {
    if (!plan || !derived) return [];
    const own = plan.tasks.flatMap(t => {
      const s = derived.schedule.get(t.id);
      return s ? (staffOf.get(t.id) ?? []).map(m => ({ staffId: m.id, projectId, projectName: '', taskId: t.id, taskName: t.name, start: s.start, end: s.end })) : [];
    });
    return [...savedBookings.filter(b => b.projectId !== projectId), ...own];
  }, [plan, derived, staffOf, savedBookings, projectId]);
  const losingStaff = useMemo(() => {
    const ids = new Set(plan?.tasks.map(t => t.id));
    return planState.dirty ? [...staffOf.keys()].filter(id => !ids.has(id)).length : 0;
  }, [plan, planState.dirty, staffOf]);

  const splitItemOf = useMemo(() => {
    const m = new Map<string, string>();
    derived?.byTask.forEach((own, taskId) => {
      if (own.length === 1 && (derived.tasksByItem.get(own[0].itemId)?.length ?? 0) > 1) m.set(taskId, own[0].itemId);
    });
    return m;
  }, [derived]);

  // Desde el Gantt, tocar una tarea la abre en la lista.
  useEffect(() => {
    if (!focus || view !== 'list') return;
    document.getElementById(`plan-task-${focus}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setFocus(null);
  }, [focus, view]);

  if (!plan || !derived) return null;

  // El avance se carga sobre tareas guardadas: con cambios sin guardar, la tarea puede no existir todavía.
  const canMeasure = !!progress?.available && plan.revision !== null && !planState.dirty;

  const run = (op: Parameters<typeof apply>[0]) => {
    const message = apply(op);
    setActionError(message);
    return message;
  };
  const taskName = (id: string) => plan.tasks.find(t => t.id === id)?.name ?? '';
  const saveUpdate = async (update: PlanUpdate, text: string) => {
    const prev = plan;
    const ok = await planState.save(() => update.plan, { keepBaseline: true });
    if (ok) setLastChange({ prev, text });
    return ok;
  };
  const undoLastChange = async () => {
    if (!lastChange || lastChange.revision !== plan.revision) return;
    setUndoing(true);
    const ok = await planState.save(p => ({ ...lastChange.prev, revision: p.revision }), { keepBaseline: true });
    setUndoing(false);
    if (ok) setLastChange(null);
  };
  const endText = (u: PlanUpdate) => (u.endAfter ? ` Fin previsto ${longDay(u.endAfter)}${u.endShift !== 0 ? ` (${u.endShift > 0 ? '+' : '−'}${habiles(u.endShift)})` : ''}.` : '');
  const exclusionReason = new Map(plan.exclusions.map(e => [e.budgetItemId, e.reason]));

  const toggleSelected = (id: string) => setSelected(s => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const selectedTasks = plan.tasks.filter(t => selected.has(t.id));

  let lastRubro: string | undefined;

  return (
    <div className="p-3 md:p-4 space-y-3 max-w-5xl mx-auto">
      {/* Estado del plan y guardado */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-bold text-slate-800">Tareas del plan</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {plan.tasks.length} tareas · fin estimado {shortDate(derived.end)}
            {' · '}
            {planState.generated && !planState.dirty ? 'armado automáticamente, sin guardar'
              : planState.dirty ? <span className="text-amber-700 font-bold">cambios sin guardar</span>
              : <span className="text-emerald-700">guardado</span>}
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            {planState.dirty && (
              <button onClick={() => { planState.discard(); setActionError(null); }} disabled={planState.saving} className={smallBtn}>
                <RotateCcw size={13} /> Descartar
              </button>
            )}
            {(planState.dirty || planState.generated) && (
              <button
                onClick={() => planState.save()}
                disabled={planState.saving || derived.issues.length > 0}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40"
              >
                {planState.saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Guardar plan
              </button>
            )}
          </div>
        )}
      </div>

      {planState.generated && !planState.dirty && (
        <div className="flex gap-2 text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded-xl p-3">
          <Info size={15} className="shrink-0 mt-0.5" />
          <p>Se armó una tarea por cada ítem, con los vínculos y duraciones que ya tenía: las fechas son las mismas de la tabla. Desdoblá, juntá o sacá ítems del plan y guardalo cuando esté listo.</p>
        </div>
      )}
      {planState.notice && (
        <div className="flex gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">
          <Info size={15} className="shrink-0 mt-0.5" /><p>{planState.notice}</p>
        </div>
      )}
      {planState.conflict && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-red-800 bg-red-50 border border-red-100 rounded-xl p-3">
          <AlertTriangle size={15} className="shrink-0" />
          <p className="flex-1">El plan se guardó en otra pestaña o lo guardó otra persona mientras lo editabas. Volvé a cargarlo para ver esa versión (tus cambios sin guardar se pierden).</p>
          <button onClick={planState.reload} className={smallBtn}>Volver a cargar</button>
        </div>
      )}
      {losingStaff > 0 && (
        <div className="flex gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">
          <Info size={15} className="shrink-0 mt-0.5" />
          <p>{losingStaff === 1 ? 'Una tarea que tenía personal asignado ya no está' : `${losingStaff} tareas que tenían personal asignado ya no están`} en el plan. Después de guardar, elegí quién hace las nuevas.</p>
        </div>
      )}
      {lastChange && !planState.dirty && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <CheckCircle2 size={15} className="shrink-0 text-emerald-700" />
          <p className="flex-1 min-w-[14rem]">{lastChange.text}</p>
          {canEdit && (
            <button onClick={undoLastChange} disabled={undoing || planState.saving} className={smallBtn}>
              {undoing ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />} Deshacer
            </button>
          )}
        </div>
      )}
      {forecast && forecast.changes.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
          <AlertTriangle size={16} className="shrink-0 text-amber-700" />
          <p className="flex-1 min-w-[16rem] leading-snug">
            <b>El plan no refleja lo que pasó en obra.</b>{' '}
            {forecast.endAfter && forecast.endShift !== 0
              ? <>Con el avance cargado, la obra termina el <b>{longDay(forecast.endAfter)}</b>: {habiles(forecast.endShift)} {forecast.endShift > 0 ? 'después' : 'antes'} de lo que dice el plan{forecast.endBefore ? ` (${longDay(forecast.endBefore)})` : ''}.</>
              : <>Con el avance cargado cambian las fechas de {forecast.changes.length === 1 ? '1 tarea' : `${forecast.changes.length} tareas`}; el fin de obra no se mueve.</>}
          </p>
          {canEdit && (
            <button onClick={() => setReprogramming(true)} disabled={planState.saving}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40">
              <RefreshCw size={13} /> Actualizar el plan con lo real
            </button>
          )}
        </div>
      )}
      {(planState.error && !planState.conflict) || actionError || derived.issues.length > 0 ? (
        <ul className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-xl p-3 space-y-0.5">
          {[...new Set([actionError, planState.conflict ? null : planState.error, ...derived.issues.map(i => i.message)].filter(Boolean))]
            .slice(0, 5).map(m => <li key={m!}>• {m}</li>)}
        </ul>
      ) : null}

      {/* Tres totales */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          { label: 'Presupuestado', value: derived.totals.budgeted, tone: 'text-slate-800' },
          { label: 'En el plan', value: derived.totals.inPlan, tone: 'text-emerald-700' },
          { label: 'Sin tiempo (fuera del plan)', value: derived.totals.notDistributed, tone: 'text-slate-600' },
          { label: 'Pendiente de planificar', value: derived.totals.pending, tone: derived.totals.pending > 0 ? 'text-amber-700' : 'text-slate-600' },
        ].map(t => (
          <div key={t.label} className="bg-white border border-slate-200 rounded-xl px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 leading-tight">{t.label}</p>
            <p className={`text-sm font-bold tabular-nums mt-0.5 ${t.tone}`}>{money(t.value)}</p>
          </div>
        ))}
      </div>

      {/* Filtro y acciones */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex bg-white border border-slate-200 rounded-lg p-0.5">
          <button onClick={() => setView('list')} className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md ${view === 'list' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}><List size={12} /> Lista</button>
          <button onClick={() => { setView('gantt'); setFilter('tasks'); setJoinMode(false); }} className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md ${view === 'gantt' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}><GanttChartSquare size={12} /> Gantt</button>
        </div>
        {view === 'list' && <div className="flex bg-white border border-slate-200 rounded-lg p-0.5">
          {([
            ['tasks', `Tareas (${plan.tasks.length})`],
            ['pending', `Pendientes (${derived.status.pending.length})`],
            ['excluded', `Fuera del plan (${derived.status.excluded.length})`],
          ] as const).map(([key, label]) => (
            <button key={key} onClick={() => setFilter(key)} className={`px-2.5 py-1 text-[11px] font-bold rounded-md ${filter === key ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}>{label}</button>
          ))}
        </div>}
        {canEdit && view === 'list' && filter === 'tasks' && !joinMode && !shiftMode && (
          <div className="flex flex-wrap gap-2 md:ml-auto">
            <button onClick={() => setAdding('wait')} className={smallBtn}><Plus size={12} /> Espera</button>
            <button onClick={() => setAdding('milestone')} className={smallBtn}><Plus size={12} /> Hito</button>
            <button onClick={() => setAdding('work')} className={smallBtn}><Plus size={12} /> Tarea sin costo</button>
            <button onClick={() => { setJoinMode(true); setSelected(new Set()); }} className={smallBtn}><Combine size={12} /> Juntar</button>
            <button
              onClick={() => { setShiftMode(true); setOpen(null); setSelected(new Set()); }}
              disabled={!savedClean}
              title={savedClean ? 'Correr tareas unos días o desde una fecha' : 'Guardá o descartá los cambios antes de correr tareas'}
              className={`${smallBtn} disabled:opacity-40`}
            ><MoveRight size={12} /> Correr</button>
          </div>
        )}
      </div>

      {joinMode && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 text-xs bg-blue-50 border border-blue-200 rounded-xl p-2.5">
          <span className="flex-1 text-blue-800 font-bold">Elegí las tareas de ejecución a juntar · {selected.size} elegidas</span>
          <button onClick={() => { setJoinMode(false); setSelected(new Set()); }} className={smallBtn}>Cancelar</button>
          <button disabled={selected.size < 2} onClick={() => setJoining(true)} className="px-2.5 py-1 text-[11px] font-bold text-white bg-blue-600 rounded-md disabled:opacity-40">Juntar</button>
        </div>
      )}

      {shiftMode && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 text-xs bg-blue-50 border border-blue-200 rounded-xl p-2.5">
          <span className="flex-1 text-blue-800 font-bold">Elegí las tareas a correr · {selected.size} elegidas <span className="font-normal">(las que ya empezaron no se pueden correr)</span></span>
          <button onClick={() => { setShiftMode(false); setSelected(new Set()); }} className={smallBtn}>Cancelar</button>
          <button disabled={selected.size < 1 || !savedClean} onClick={() => setShifting(true)} className="px-2.5 py-1 text-[11px] font-bold text-white bg-blue-600 rounded-md disabled:opacity-40">Correr</button>
        </div>
      )}

      {view === 'gantt' && (
        <>
          <PlanTasksGantt
            plan={plan}
            schedule={derived.schedule}
            critical={critical}
            progress={taskPct}
            baseline={progress?.baseline}
            startDate={startDate}
            workingDays={workingDays}
            holidays={holidays}
            splitItemOf={splitItemOf}
            onSelect={id => { setView('list'); setFilter('tasks'); if (canEdit) setOpen(id); setFocus(id); }}
          />
          <p className="text-[11px] text-slate-500 px-1">
            {critical.size} {critical.size === 1 ? 'tarea crítica' : 'tareas críticas'}: si se atrasan, se atrasa el fin de obra. Tocá una tarea para editarla en la lista.
          </p>
        </>
      )}

      {/* Lista de tareas */}
      {view === 'list' && filter === 'tasks' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {plan.tasks.length === 0 && <p className="p-4 text-xs text-slate-500">El plan no tiene tareas.</p>}
          {plan.tasks.map(task => {
            const s = derived.schedule.get(task.id);
            const own = derived.byTask.get(task.id) ?? [];
            const soleItem = own.length === 1 ? own[0].itemId : null;
            const soleItemSplit = soleItem ? (derived.tasksByItem.get(soleItem)?.length ?? 0) > 1 : false;
            const pred = derived.predecessor.get(task.id);
            const multiplePreds = (derived.incoming.get(task.id) ?? 0) > 1;
            const blocked = successorsOf(plan, task.id);
            const header = task.rubro && task.rubro !== lastRubro ? task.rubro : null;
            lastRubro = task.rubro ?? lastRubro;
            const durationLabel = task.kind === 'milestone' ? 'hito'
              : `${s?.duration ?? task.durationDays ?? 0} d${task.calendar === 'calendar' ? ' corridos' : ''}`;
            return (
              <React.Fragment key={task.id}>
                {header && <div className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 bg-slate-50/60">{header}</div>}
                <div id={`plan-task-${task.id}`} className={`px-3 py-2 ${(joinMode || shiftMode) && selected.has(task.id) ? 'bg-blue-50' : open === task.id ? 'bg-slate-50' : ''}`}>
                  <div
                    className={`flex items-start gap-2 ${canEdit ? 'cursor-pointer' : ''}`}
                    onClick={() => {
                      if (renaming === task.id) return;
                      if (joinMode) { if (task.kind === 'work') toggleSelected(task.id); return; }
                      if (shiftMode) { if (!actuals.has(task.id)) toggleSelected(task.id); return; }
                      if (canEdit) setOpen(o => (o === task.id ? null : task.id));
                    }}
                  >
                    {(joinMode || shiftMode) && (
                      <input
                        type="checkbox"
                        className="mt-1"
                        disabled={joinMode ? task.kind !== 'work' : actuals.has(task.id)}
                        checked={selected.has(task.id)}
                        onChange={() => toggleSelected(task.id)}
                        onClick={e => e.stopPropagation()}
                        aria-label={`Elegir ${task.name}`}
                      />
                    )}
                    <span className="mt-0.5 shrink-0" title={task.kind === 'work' ? 'Ejecución' : task.kind === 'wait' ? 'Espera' : 'Hito'}>{KIND_ICON[task.kind]}</span>
                    <div className="flex-1 min-w-0">
                      {renaming === task.id ? (
                        <input
                          autoFocus
                          defaultValue={task.name}
                          className="w-full px-2 py-1 text-sm border border-blue-300 rounded-md"
                          onClick={e => e.stopPropagation()}
                          onBlur={e => { const v = e.target.value.trim(); if (v && v !== task.name) run(p => updateTask(p, task.id, { name: v })); setRenaming(null); }}
                          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }}
                        />
                      ) : (
                        <p className="text-sm font-semibold text-slate-800 leading-snug">
                          <span className="text-slate-400 font-normal mr-1">{task.sortOrder}.</span>{task.name}
                          {canEdit && !joinMode && !shiftMode && (
                            <ChevronDown size={13} className={`inline ml-1 text-slate-300 align-middle transition-transform ${open === task.id ? 'rotate-180' : ''}`} />
                          )}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1 mt-1">
                        {s && <TaskStaffChips taskId={task.id} projectId={projectId} range={s} bookings={bookings} members={staffOf.get(task.id) ?? []} />}
                        {own.length === 0 && task.kind === 'work' && <span className="text-[11px] text-slate-400">Sin costo</span>}
                        {own.map(o => {
                          const item = itemsById.get(o.itemId);
                          const split = (derived.tasksByItem.get(o.itemId)?.length ?? 0) > 1;
                          if (own.length === 1 && !split && item?.name === task.name) return null;
                          return (
                            <span key={o.itemId} className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 max-w-full truncate">
                              {item?.name ?? 'Ítem'}{split || own.length > 1 ? ` · ${pct(o.weight)}` : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <div className="text-right shrink-0 md:flex md:items-baseline md:gap-4">
                      {(derived.taskCost.get(task.id) ?? 0) > 0 && <p className="hidden md:block text-[11px] text-slate-400 tabular-nums">{money(derived.taskCost.get(task.id)!)}</p>}
                      {s && <p className="text-xs font-semibold text-slate-700 tabular-nums md:hidden">{shortDate(s.start)}{task.kind !== 'milestone' && ` → ${shortDate(s.end)}`}</p>}
                      <p className="text-[11px] text-slate-500 md:w-20">
                        {durationLabel}
                        {(taskPct.get(task.id) ?? 0) > 0 && <span className="ml-1.5 font-bold text-emerald-700">{pct(taskPct.get(task.id)!)}</span>}
                      </p>
                      {s && <p className="hidden md:block text-xs font-semibold text-slate-700 tabular-nums w-24">{shortDate(s.start)}{task.kind !== 'milestone' && ` → ${shortDate(s.end)}`}</p>}
                      {(derived.taskCost.get(task.id) ?? 0) > 0 && <p className="md:hidden text-[11px] text-slate-400 tabular-nums">{money(derived.taskCost.get(task.id)!)}</p>}
                    </div>
                  </div>

                  {canEdit && !joinMode && !shiftMode && open === task.id && (
                    <div className="flex flex-wrap items-center gap-2 mt-2 pl-6">
                      <label className="flex items-center gap-1 text-[11px] text-slate-500 min-w-0">
                        Después de
                        <select
                          value={pred ?? ''}
                          onChange={e => run(p => setPredecessor(p, task.id, e.target.value || null))}
                          className="max-w-[12rem] md:max-w-[16rem] px-1.5 py-1 text-[11px] border border-slate-200 rounded-md bg-white"
                        >
                          <option value="">— inicio de obra</option>
                          {plan.tasks.filter(t => t.id !== task.id && !blocked.has(t.id)).map(t => (
                            <option key={t.id} value={t.id}>{t.sortOrder}. {t.name}</option>
                          ))}
                        </select>
                        {multiplePreds && <span className="text-slate-400" title={`También: ${plan.dependencies.filter(d => d.successorId === task.id).slice(1).map(d => taskName(d.predecessorId)).join(', ')}`}>+{(derived.incoming.get(task.id) ?? 1) - 1}</span>}
                      </label>
                      {task.kind !== 'milestone' && (
                        <label className="flex items-center gap-1 text-[11px] text-slate-500" title={task.durationMode === 'manual' ? 'Duración cargada a mano' : 'Duración calculada con el rendimiento y los frentes; si la cambiás queda a mano'}>
                          Duración
                          <input
                            type="number" min={1} step={1} inputMode="numeric" aria-label={`Duración de ${task.name}`}
                            value={task.durationMode === 'manual' ? task.durationDays ?? 1 : derived.schedule.get(task.id)?.duration ?? task.durationDays ?? 1}
                            onChange={e => { const v = Math.max(1, Math.round(Number(e.target.value) || 1)); run(p => updateTask(p, task.id, { durationMode: 'manual', durationDays: v })); }}
                            className="w-14 px-1.5 py-1 border border-slate-200 rounded-md"
                          />
                          días
                          {task.durationMode === 'manual' && (task.dailyYield ?? 0) > 0 && (
                            <button type="button" onClick={() => run(p => updateTask(p, task.id, { durationMode: 'yield' }))}
                              className="ml-1 text-[10px] text-blue-600 hover:underline" title="Volver a calcularla con el rendimiento y los frentes">
                              calcular
                            </button>
                          )}
                        </label>
                      )}
                      <label className="flex items-center gap-1 text-[11px] text-slate-500" title="Para lo que se sabe de antemano: llega un material, una inspección, un permiso. Si lo anterior termina después, manda lo anterior.">
                        No antes del
                        <input
                          type="date" aria-label={`No empezar ${task.name} antes de`}
                          value={task.startNotBefore ?? ''}
                          onChange={e => run(p => updateTask(p, task.id, { startNotBefore: e.target.value || undefined }))}
                          className="px-1.5 py-1 border border-slate-200 rounded-md bg-white"
                        />
                      </label>
                      <div className="flex flex-wrap gap-1.5 md:ml-auto">
                        {progress?.available && (
                          <button
                            onClick={() => progress.recordIn ? progress.recordIn() : setMeasuring(task)}
                            disabled={!canMeasure}
                            className={`${smallBtn} disabled:opacity-40`}
                            title={!canMeasure ? 'Guardá el plan para cargar avance' : progress.recordIn ? 'El avance se carga en Avance y control' : 'Registrar avance o ver el historial'}
                          >
                            <TrendingUp size={12} /> Avance
                          </button>
                        )}
                        {staffStatus === 'ready' && task.kind === 'work' && (
                          <button onClick={() => setStaffing(id => (id === task.id ? null : task.id))} disabled={!savedClean} aria-expanded={staffing === task.id}
                            className={`${smallBtn} disabled:opacity-40`} title={savedClean ? 'Elegir quién hace la tarea' : 'Guardá el plan para asignar personal'}>
                            <UserPlus size={12} /> Personal
                          </button>
                        )}
                        <button onClick={() => setRenaming(task.id)} className={smallBtn}><Pencil size={12} /> Nombre</button>
                        {task.kind === 'work' && (
                          <button onClick={() => setSplitting(task)} className={smallBtn}><Scissors size={12} /> Desdoblar</button>
                        )}
                        {soleItem && soleItemSplit && (
                          <button onClick={() => run(p => rejoinItem(p, itemsById.get(soleItem)!.source, newPlanId))} className={smallBtn} title="Volver a una sola tarea para este ítem">
                            <Undo2 size={12} /> Volver a una
                          </button>
                        )}
                        {soleItem && !soleItemSplit && (
                          <button onClick={() => run(p => excludeItem(p, soleItem, 'Costo sin tiempo'))} className={smallBtn} title="Gastos generales, seguros, honorarios: costo sin tiempo">
                            <Ban size={12} /> Sacar del plan
                          </button>
                        )}
                        {own.length === 0 && (
                          <button onClick={() => run(p => removeTask(p, task.id))} className={`${smallBtn} hover:text-red-600`}><Trash2 size={12} /> Quitar</button>
                        )}
                      </div>
                      {staffing === task.id && savedClean && s && (
                        <TaskStaffPicker taskId={task.id} taskName={task.name} projectId={projectId} range={s} bookings={bookings}
                          loading={bookingsLoading} failed={bookingsFailed} onClose={() => setStaffing(null)} />
                      )}
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {view === 'list' && filter === 'pending' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {derived.status.pending.length === 0 ? (
            <p className="p-4 text-xs text-slate-500 flex items-center gap-2"><CheckCircle2 size={14} className="text-emerald-600" /> Todos los ítems del presupuesto están en el plan o fuera de él.</p>
          ) : derived.status.pending.map(id => {
            const item = itemsById.get(id)!;
            return (
              <div key={id} className="px-3 py-2.5 flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-800 truncate">{item.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">{money(item.cost)} · nuevo en el presupuesto</p>
                </div>
                {canEdit && (
                  <div className="flex gap-1.5">
                    <button onClick={() => run(p => planItem(p, item.source, newPlanId))} className={smallBtn}><Plus size={12} /> Planificar</button>
                    <button onClick={() => run(p => excludeItem(p, id, 'Costo sin tiempo'))} className={smallBtn}><Ban size={12} /> Fuera del plan</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {view === 'list' && filter === 'excluded' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {derived.status.excluded.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Ningún ítem está fuera del plan. Sacá los que tienen costo pero no tiempo propio: gastos generales, seguros, honorarios.</p>
          ) : derived.status.excluded.map(id => {
            const item = itemsById.get(id)!;
            return (
              <div key={id} className="px-3 py-2.5 flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-800 truncate">{item.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">{money(item.cost)}{exclusionReason.get(id) ? ` · ${exclusionReason.get(id)}` : ''}</p>
                </div>
                {canEdit && (
                  <button onClick={() => run(p => planItem(p, item.source, newPlanId))} className={smallBtn}><Undo2 size={12} /> Volver al plan</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {measuring && progress && (
        <ProgressDialog
          projectId={progress.projectId}
          item={{
            id: measuring.id,
            name: measuring.name,
            unit: measuring.workUnit ?? '',
            quantity: measuring.kind === 'work' ? measuring.workQuantity ?? 0 : 0,
            progress: taskPct.get(measuring.id) ?? 0,
          }}
          entries={progress.entries.filter(e => e.taskId === measuring.id)}
          onRecord={params => planningHistoryService.recordTaskProgress({ taskId: measuring.id, ...params })}
          title={measuring.kind === 'milestone' ? 'Cumplimiento del hito' : 'Avance de la tarea'}
          hint={(derived.byTask.get(measuring.id)?.length ?? 0) > 0
            ? 'El avance de sus ítems del presupuesto se calcula solo, según el peso de cada tarea.'
            : 'Tarea sin costo: su avance no cambia el de los ítems.'}
          binary={measuring.kind === 'milestone'}
          canEdit={canEdit}
          onClose={() => setMeasuring(null)}
          onSaved={() => progress.onSaved(measuring.id, (derived.byTask.get(measuring.id) ?? []).map(o => o.itemId))}
        />
      )}

      {splitting && (
        <PlanSplitDialog
          task={splitting}
          durationDays={derived.schedule.get(splitting.id)?.duration ?? splitting.durationDays ?? 1}
          hasCost={(derived.byTask.get(splitting.id)?.length ?? 0) > 0}
          onApply={(parts, templateKey) => run(p => splitTask(p, splitting.id, parts, newPlanId, templateKey))}
          onClose={() => setSplitting(null)}
        />
      )}
      {adding && (
        <PlanLooseTaskDialog
          kind={adding}
          tasks={plan.tasks}
          onApply={input => run(p => {
            const next = addLooseTask(p, input, newPlanId);
            if (validatePlan(next, itemIds).some(i => i.code === 'cycle')) throw new Error('En ese orden los vínculos formarían un ciclo');
            return next;
          })}
          onClose={() => setAdding(null)}
        />
      )}
      {reprogramming && (
        <ReprogramDialog
          today={today}
          compute={computeReprogram}
          onConfirm={u => saveUpdate(u, `Plan actualizado con el avance al ${longDay(today)}.${endText(u)}`)}
          onClose={() => setReprogramming(false)}
        />
      )}
      {shifting && (
        <ShiftDialog
          tasks={selectedTasks}
          defaultDate={today}
          compute={computeShift}
          onConfirm={async u => {
            const n = u.changes.filter(c => c.reason === 'shifted').length;
            const ok = await saveUpdate(u, `Se ${n === 1 ? 'corrió 1 tarea' : `corrieron ${n} tareas`}.${endText(u)}`);
            if (ok) { setShiftMode(false); setSelected(new Set()); }
            return ok;
          }}
          onClose={() => setShifting(false)}
        />
      )}
      {joining && (
        <PlanJoinDialog
          tasks={selectedTasks}
          suggestedDays={selectedTasks.reduce((acc, t) => acc + (derived.schedule.get(t.id)?.duration ?? 1), 0)}
          onApply={(name, days) => {
            const message = run(p => joinTasks(p, [...selected], name, days, newPlanId));
            if (!message) { setJoinMode(false); setSelected(new Set()); }
            return message;
          }}
          onClose={() => setJoining(false)}
        />
      )}
    </div>
  );
};

