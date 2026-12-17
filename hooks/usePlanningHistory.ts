import { useCallback, useEffect, useState } from 'react';
import {
  Baseline, BaselineAllocation, BaselineItem, BaselineTask, Certificate, PlanningHistoryUnavailable, ProgressEntry,
  TaskProgressEntry, planningHistoryService,
} from '../services/planningHistoryService';

const CHANGED = 'obraflow:planning-history-changed';

/** Avisa a todas las pantallas abiertas que cambió la línea base, el avance o los certificados. */
export const notifyPlanningHistoryChanged = (projectId: string) =>
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: projectId }));

export interface PlanningHistory {
  /** false si la base todavía no tiene las tablas (migración sin aplicar): se usa el modo anterior. */
  available: boolean;
  loading: boolean;
  error: string | null;
  baselines: Baseline[];
  /** Línea base vigente (la de mayor número). */
  activeBaseline: Baseline | null;
  activeItems: BaselineItem[];
  entries: ProgressEntry[];
  certificates: Certificate[];
  /** Avance por tarea (vacío si la base no tiene la capa de tareas). */
  taskEntries: TaskProgressEntry[];
  /** Tareas y asignaciones de la línea base vigente, si se fijó desde el plan de tareas. */
  activeTasks: BaselineTask[];
  activeAllocations: BaselineAllocation[];
  reload: () => Promise<void>;
}

export function usePlanningHistory(projectId: string | undefined): PlanningHistory {
  const [state, setState] = useState<Omit<PlanningHistory, 'reload'>>({
    available: true, loading: true, error: null, baselines: [], activeBaseline: null, activeItems: [], entries: [], certificates: [],
    taskEntries: [], activeTasks: [], activeAllocations: [],
  });

  const reload = useCallback(async () => {
    if (!projectId) return;
    try {
      const [baselines, entries, certificates] = await Promise.all([
        planningHistoryService.listBaselines(projectId),
        planningHistoryService.listProgressEntries(projectId),
        planningHistoryService.listCertificates(projectId),
      ]);
      const activeBaseline = baselines[0] ?? null;
      const fromPlan = activeBaseline?.planRevision != null;
      const [activeItems, activeTasks, activeAllocations, taskEntries] = await Promise.all([
        activeBaseline ? planningHistoryService.listBaselineItems(activeBaseline.id) : Promise.resolve([]),
        fromPlan ? planningHistoryService.listBaselineTasks(activeBaseline!.id) : Promise.resolve([]),
        fromPlan ? planningHistoryService.listBaselineAllocations(activeBaseline!.id) : Promise.resolve([]),
        // La capa de tareas (migración 20261215100000) puede faltar aunque estén la línea base y el avance.
        planningHistoryService.listTaskProgressEntries(projectId).catch(e => {
          if (e instanceof PlanningHistoryUnavailable) return [] as TaskProgressEntry[];
          throw e;
        }),
      ]);
      setState({
        available: true, loading: false, error: null, baselines, activeBaseline, activeItems, entries, certificates,
        taskEntries, activeTasks, activeAllocations,
      });
    } catch (e) {
      if (e instanceof PlanningHistoryUnavailable) {
        setState(s => ({ ...s, available: false, loading: false, error: null }));
      } else {
        setState(s => ({ ...s, loading: false, error: e instanceof Error ? e.message : String(e) }));
      }
    }
  }, [projectId]);

  useEffect(() => {
    setState(s => ({ ...s, loading: true }));
    reload();
    const onChange = (e: Event) => { if ((e as CustomEvent).detail === projectId) reload(); };
    window.addEventListener(CHANGED, onChange);
    return () => window.removeEventListener(CHANGED, onChange);
  }, [projectId, reload]);

  return { ...state, reload };
}
