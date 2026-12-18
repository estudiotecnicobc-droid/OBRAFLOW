import { useMemo } from 'react';
import { useERP } from '../context/ERPContext';
import { useProjectSchedule } from './useProjectSchedule';
import { useProjectPlan } from './useProjectPlan';
import { buildPlanItems } from '../services/planItems';
import { resolveDependencies } from '../services/scheduleEngine';
import { officialRubro } from '../src/features/budgets/rubroMap';

/**
 * Plan de tareas de la obra activa, armado con los datos del presupuesto.
 * status = 'unavailable' si la base no tiene la capa de tareas.
 */
export function useProjectTaskPlan() {
  const { project, tasksMap } = useERP();
  const { itemCosts } = useProjectSchedule();

  const items = useMemo(() => buildPlanItems(
    project.items,
    new Map(Object.entries(tasksMap)),
    new Map(itemCosts.map(c => [c.id, c.totalCost])),
    officialRubro,
  ), [project.items, tasksMap, itemCosts]);
  const sources = useMemo(() => items.filter(i => i.scheduled).map(i => i.source), [items]);
  const itemIds = useMemo(() => items.map(i => i.id), [items]);
  const dependencies = useMemo(
    () => resolveDependencies(project.dependencies, project.items.map(i => ({ id: i.id, legacyDependencies: i.dependencies }))),
    [project.dependencies, project.items],
  );
  const planState = useProjectPlan(project.id, sources, itemIds, dependencies);
  return { planState, items };
}
