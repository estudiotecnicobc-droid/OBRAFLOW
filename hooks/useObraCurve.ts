import { useMemo } from 'react';
import { useERP } from '../context/ERPContext';
import { useProjectSchedule } from './useProjectSchedule';
import { usePlanningHistory } from './usePlanningHistory';
import { useProjectTaskPlan } from './useProjectTaskPlan';
import { buildEvmCurve, todayInBuenosAires, CurveBaselineItem, CurveProgressEntry, pvSpansFromPlan } from '../services/evmCurve';
import { schedulePlan } from '../services/taskPlan';
import { avanceSinFecha, ItemParaAvance } from '../services/avanceRows';

/**
 * Curva planificado vs hecho de la obra activa, la misma en Inicio y en Avance y control.
 * Con la base de datos nueva usa el historial con fecha; lo cargado sin fecha cuenta como medido hoy.
 */
export function useObraCurve() {
  const { project } = useERP();
  const { itemCosts, scheduledItems } = useProjectSchedule();
  const { planState } = useProjectTaskPlan();
  const savedPlan = planState.status === 'ready' && planState.plan && planState.plan.revision !== null && !planState.dirty ? planState.plan : null;
  const history = usePlanningHistory(project.id);
  // Hasta saber si la base tiene las tablas nuevas se muestra el modo anterior.
  const useDb = history.available && !history.loading;
  const today = todayInBuenosAires();

  // Carga de avance: por tarea si hay plan guardado; si no, por ítem del presupuesto.
  const itemsParaAvance: ItemParaAvance[] = useMemo(() => itemCosts.map(ic => ({
    id: ic.id, taskName: ic.taskName, category: ic.category, unit: ic.unit, quantity: ic.quantity, progress: ic.progress, totalCost: ic.totalCost,
  })), [itemCosts]);
  const planGuardado = planState.status === 'ready' && planState.plan && planState.plan.revision !== null ? planState.plan : null;
  const sinFecha = useMemo(
    () => (useDb ? avanceSinFecha(itemsParaAvance, history.entries) : []),
    [useDb, itemsParaAvance, history.entries],
  );
  // Avance que entra en la curva: el historial con fecha y, lo cargado sin fecha, como medido hoy
  // (el aviso pide registrarlo con su fecha real).
  const curveEntries: CurveProgressEntry[] = useMemo(() => {
    if (!useDb) {
      return itemCosts.filter(ic => ic.progress > 0).map(ic => ({
        id: ic.id, budgetItemId: ic.id, measuredOn: today, recordedAt: today, cumulativePercent: ic.progress,
      }));
    }
    return [
      ...history.entries,
      ...sinFecha.map(i => ({ id: `sin-fecha-${i.id}`, budgetItemId: i.id, measuredOn: today, recordedAt: `${today}T23:59:59Z`, cumulativePercent: i.progress })),
    ];
  }, [useDb, itemCosts, history.entries, sinFecha, today]);

  // Curva PV/EV: con línea base fija y avance con fecha si están en Supabase; si no, contra el
  // cronograma actual y con el avance vigente a hoy (sin historia).
  const curve = useMemo(() => {
    const workingDays = project.workingDays ?? [1, 2, 3, 4, 5];
    const holidays = (project.nonWorkingDates ?? []).map(h => h.date);
    if (useDb && history.activeBaseline) {
      const items: CurveBaselineItem[] = history.activeItems.map(i => ({
        sourceBudgetItemId: i.sourceBudgetItemId, totalCost: i.totalCost, startDate: i.startDate ?? '', endDate: i.endDate ?? '',
      }));
      const entries = curveEntries;
      // Línea base fijada desde el plan de tareas: el PV sale de las fechas de cada tarea.
      const pvSpans = history.activeBaseline.planRevision != null && history.activeTasks.length > 0
        ? pvSpansFromPlan({ items: history.activeItems, tasks: history.activeTasks, allocations: history.activeAllocations })
        : undefined;
      return { ...buildEvmCurve({ items, entries, workingDays, holidays, today, pvSpans }), source: 'baseline' as const };
    }
    const entries = curveEntries;
    if (savedPlan) {
      // Sin línea base pero con plan de tareas guardado: PV contra el plan actual.
      const schedule = schedulePlan(savedPlan, project.startDate, project.workingDays ?? [1, 2, 3, 4, 5], project.nonWorkingDates ?? []);
      const excluded = new Set(savedPlan.exclusions.map(e => e.budgetItemId));
      const items: CurveBaselineItem[] = itemCosts.map(ic => ({ sourceBudgetItemId: ic.id, totalCost: ic.totalCost, startDate: '', endDate: '' }));
      const pvSpans = pvSpansFromPlan({
        items: itemCosts.map(ic => ({ sourceBudgetItemId: ic.id, totalCost: ic.totalCost, scheduleStatus: excluded.has(ic.id) ? 'excluded' as const : 'planned' as const })),
        tasks: savedPlan.tasks.flatMap(t => { const s = schedule.get(t.id); return s ? [{ sourceTaskId: t.id, startDate: s.start, endDate: s.end }] : []; }),
        allocations: savedPlan.allocations.map(a => ({ sourceTaskId: a.taskId, sourceBudgetItemId: a.budgetItemId, costWeight: a.costWeight })),
      });
      return { ...buildEvmCurve({ items, entries, workingDays, holidays, today, pvSpans }), source: 'current' as const };
    }
    const items: CurveBaselineItem[] = scheduledItems.map(si => ({
      sourceBudgetItemId: si.id, totalCost: itemCosts.find(c => c.id === si.id)?.totalCost || 0, startDate: si.start, endDate: si.end,
    }));
    return { ...buildEvmCurve({ items, entries, workingDays, holidays, today }), source: 'current' as const };
  }, [useDb, history.activeBaseline, history.activeItems, history.activeTasks, history.activeAllocations, curveEntries, savedPlan, scheduledItems, itemCosts, project.startDate, project.workingDays, project.nonWorkingDates, today]);


  return { curve, today, useDb, history, planState, planGuardado, itemsParaAvance, sinFecha };
}
