import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProjectDependency, ProjectPlan } from '../types';
import { planFromBudget, PlanSourceItem, validatePlan } from '../services/taskPlan';
import { reconcileWithBudget } from '../services/taskPlanEdit';
import { PlanConflictError, projectPlanService } from '../services/projectPlanService';

// ─── Plan de tareas de la obra ────────────────────────────────────────────────
// Carga el plan guardado o, si la obra todavía no tiene, arma el 1:1 desde el
// presupuesto (sin guardarlo). Las ediciones quedan en un borrador local hasta
// «Guardar», que manda el plan entero a save_project_plan con su revisión.
// Si la base no tiene la migración de la capa de tareas, status = 'unavailable'
// y la planificación sigue por ítem.

export type PlanStatus = 'loading' | 'unavailable' | 'ready' | 'error';

export interface UseProjectPlan {
  status: PlanStatus;
  plan: ProjectPlan | null;
  /** Plan armado automáticamente que todavía no se guardó. */
  generated: boolean;
  dirty: boolean;
  saving: boolean;
  /** Error del último guardado o de la carga. */
  error: string | null;
  /** Otra persona guardó el plan después de que se cargó. */
  conflict: boolean;
  /** Aviso de cambios hechos solos al cargar (ítems borrados del presupuesto). */
  notice: string | null;
  /** Aplica una edición; devuelve el mensaje de error si la operación no se pudo hacer. */
  apply: (op: (plan: ProjectPlan) => ProjectPlan) => string | null;
  /** Guarda el plan; `prepare` ajusta el plan justo antes (por ejemplo, estirar los gastos generales). */
  /** `keepBaseline`: el cambio es una reprogramación; el Plan Base no se vuelve a fijar (lo usa Planificación). */
  save: (prepare?: (plan: ProjectPlan) => ProjectPlan, options?: { keepBaseline?: boolean }) => Promise<boolean>;
  /** Rearma el borrador 1:1 desde el presupuesto y su orden actual (pierde desdoblados, esperas e hitos). */
  rebuildFromBudget: () => void;
  discard: () => void;
  reload: () => void;
}

export const newPlanId = () => crypto.randomUUID();

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'No se pudo completar la operación';
}

export function useProjectPlan(
  projectId: string | undefined,
  sources: PlanSourceItem[],
  itemIds: string[],
  dependencies: ProjectDependency[],
): UseProjectPlan {
  const [status, setStatus] = useState<PlanStatus>('loading');
  const [plan, setPlan] = useState<ProjectPlan | null>(null);
  const [saved, setSaved] = useState<ProjectPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadCount, setLoadCount] = useState(0);

  // Lo que el plan automático necesita, leído al momento de armarlo.
  const latest = useRef({ sources, dependencies, itemIds });
  latest.current = { sources, dependencies, itemIds };
  const itemKey = useMemo(() => [...itemIds].sort().join('|'), [itemIds]);
  // Cambia cuando cambian el orden, las fechas o las duraciones del cronograma por ítem
  // (por ejemplo, al aplicar «Generar plan»).
  const inputKey = useMemo(() => JSON.stringify([sources, dependencies]), [sources, dependencies]);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setStatus('loading');
    setError(null);
    setConflict(false);
    setNotice(null);
    projectPlanService.fetch(projectId).then(result => {
      if (cancelled) return;
      if (result.status === 'unavailable') {
        setStatus('unavailable');
        setPlan(null);
        setSaved(null);
        return;
      }
      const { sources: src, dependencies: deps, itemIds: ids } = latest.current;
      if (result.status === 'empty') {
        const generated = planFromBudget(src, deps, newPlanId);
        setPlan(generated);
        setSaved(generated);
      } else {
        const { plan: reconciled, removedItems } = reconcileWithBudget(result.plan, ids);
        setSaved(result.plan);
        setPlan(reconciled);
        if (removedItems > 0) {
          setNotice(removedItems === 1
            ? 'Se quitó del plan un ítem que ya no está en el presupuesto. Guardá para confirmarlo.'
            : `Se quitaron del plan ${removedItems} ítems que ya no están en el presupuesto. Guardá para confirmarlo.`);
        }
      }
      setStatus('ready');
    }).catch(e => {
      if (cancelled) return;
      setError(messageOf(e));
      setStatus('error');
    });
    return () => { cancelled = true; };
  }, [projectId, loadCount]);

  // Cambios del presupuesto o del cronograma por ítem con el plan abierto: un plan
  // automático sin tocar se vuelve a armar; uno guardado o editado no se regenera,
  // solo se limpian los ítems borrados.
  const planRef = useRef(plan);
  planRef.current = plan;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const loadedKey = useRef<string | null>(null);
  const loadedInputs = useRef<string | null>(null);
  useEffect(() => {
    if (status !== 'ready') { loadedKey.current = null; loadedInputs.current = null; return; }
    if (loadedKey.current === null) { loadedKey.current = itemKey; loadedInputs.current = inputKey; return; }
    const itemsChanged = loadedKey.current !== itemKey;
    if (!itemsChanged && loadedInputs.current === inputKey) return;
    loadedKey.current = itemKey;
    loadedInputs.current = inputKey;
    const current = planRef.current;
    if (!current) return;
    const { sources: src, dependencies: deps, itemIds: ids } = latest.current;
    if (current.revision === null && current === savedRef.current) {
      const regenerated = planFromBudget(src, deps, newPlanId);
      setPlan(regenerated);
      setSaved(regenerated);
      return;
    }
    if (!itemsChanged) return;
    const { plan: reconciled, removedItems } = reconcileWithBudget(current, ids);
    if (removedItems > 0) setPlan(reconciled);
  }, [itemKey, inputKey, status]);

  const dirty = !!plan && plan !== saved;
  const generated = !!plan && plan.revision === null;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const apply = useCallback((op: (plan: ProjectPlan) => ProjectPlan): string | null => {
    if (!plan) return 'El plan todavía no se cargó';
    try {
      setPlan(op(plan));
      setError(null);
      return null;
    } catch (e) {
      return messageOf(e);
    }
  }, [plan]);

  const save = useCallback(async (prepare?: (plan: ProjectPlan) => ProjectPlan): Promise<boolean> => {
    if (!projectId || !plan) return false;
    const toSave = prepare ? prepare(plan) : plan;
    const issues = validatePlan(toSave, latest.current.itemIds);
    if (issues.length > 0) {
      setError(issues[0].message);
      return false;
    }
    setSaving(true);
    setError(null);
    try {
      const revision = await projectPlanService.save(projectId, toSave);
      const next = { ...toSave, revision };
      setPlan(next);
      setSaved(next);
      setNotice(null);
      return true;
    } catch (e) {
      if (e instanceof PlanConflictError) setConflict(true);
      setError(messageOf(e));
      return false;
    } finally {
      setSaving(false);
    }
  }, [projectId, plan]);

  const rebuildFromBudget = useCallback(() => {
    if (!plan) return;
    const { sources: src, dependencies: deps } = latest.current;
    setPlan({ ...planFromBudget(src, deps, newPlanId), revision: plan.revision });
    setError(null);
    setNotice(null);
  }, [plan]);

  const discard = useCallback(() => {
    setPlan(saved);
    setError(null);
    setNotice(null);
  }, [saved]);

  const reload = useCallback(() => setLoadCount(n => n + 1), []);

  return { status, plan, generated, dirty, saving, error, conflict, notice, apply, save, rebuildFromBudget, discard, reload };
}
