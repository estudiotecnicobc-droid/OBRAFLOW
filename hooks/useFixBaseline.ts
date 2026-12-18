import { useCallback } from 'react';
import { useERP } from '../context/ERPContext';
import { useProjectSchedule } from './useProjectSchedule';
import { buildBaselineItems, buildPlanBaselineTasks, planBaselineItems, SCHEDULE_ENGINE_VERSION } from '../services/baselineBuilder';
import { planningHistoryService } from '../services/planningHistoryService';
import { projectPlanService } from '../services/projectPlanService';
import { schedulePlan } from '../services/taskPlan';
import { notifyPlanningHistoryChanged } from './usePlanningHistory';
import { useBudgetKStore, computeBudgetKSummary, DEFAULT_BUSINESS_CONFIG } from '../store/useBudgetKStore';

/**
 * Fija una línea base en Supabase con el cronograma y los costos actuales.
 * Si la obra tiene plan de tareas guardado, la foto se toma de las tareas
 * (create_project_baseline_from_plan, con la revisión del plan); si no, por ítem.
 * Guarda también el coeficiente de pase K del presupuesto (price_factor): los certificados
 * se emiten a precio de venta con ese K.
 */
export function useFixBaseline() {
  const { project, tasks } = useERP();
  const { scheduledItems, itemCosts } = useProjectSchedule();
  // El mismo cuadro empresario que muestra el presupuesto; si este navegador no lo tiene, el guardado en la obra.
  const storeConfig = useBudgetKStore(s => s.configs[project.id]);
  const businessConfig = storeConfig ?? project.businessConfig ?? DEFAULT_BUSINESS_CONFIG;

  return useCallback(async (name: string) => {
    const workingDays = project.workingDays ?? [1, 2, 3, 4, 5];
    const nonWorkingDates = project.nonWorkingDates ?? [];
    // Sin redondear: un K recortado a 6 decimales mueve pesos en obras grandes.
    const priceFactor = computeBudgetKSummary(1, businessConfig).kFactor;
    const scheduleParams = { startDate: project.startDate, workingDays, nonWorkingDates, price_factor: priceFactor };
    const items = buildBaselineItems({
      items: project.items,
      schedule: scheduledItems,
      costs: itemCosts,
      tasks,
      projectStart: project.startDate,
    });

    const plan = await projectPlanService.fetch(project.id);
    let id: string;
    if (plan.status === 'ok' && plan.plan.revision !== null) {
      const schedule = schedulePlan(plan.plan, project.startDate, workingDays, nonWorkingDates);
      id = await planningHistoryService.createBaselineFromPlan({
        projectId: project.id,
        name,
        engineVersion: `${SCHEDULE_ENGINE_VERSION}+tareas`,
        expectedRevision: plan.plan.revision,
        scheduleParams,
        items: planBaselineItems(items),
        tasks: buildPlanBaselineTasks(plan.plan.tasks, schedule),
      });
    } else {
      id = await planningHistoryService.createBaseline({
        projectId: project.id,
        name,
        engineVersion: SCHEDULE_ENGINE_VERSION,
        scheduleParams,
        dependencies: project.dependencies ?? [],
        items,
      });
    }
    notifyPlanningHistoryChanged(project.id);
    return id;
  }, [project, tasks, scheduledItems, itemCosts, businessConfig]);
}
