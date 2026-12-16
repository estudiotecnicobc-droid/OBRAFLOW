import { useCallback } from 'react';
import { useERP } from '../context/ERPContext';
import { useProjectSchedule } from './useProjectSchedule';
import { buildBaselineItems, SCHEDULE_ENGINE_VERSION } from '../services/baselineBuilder';
import { planningHistoryService } from '../services/planningHistoryService';
import { projectPlanService } from '../services/projectPlanService';
import { schedulePlan } from '../services/taskPlan';
import { notifyPlanningHistoryChanged } from './usePlanningHistory';

/**
 * Fija una línea base en Supabase con el cronograma y los costos actuales.
 * Si la obra tiene plan de tareas guardado, la foto se toma de las tareas
 * (create_project_baseline_from_plan, con la revisión del plan); si no, por ítem.
 */
export function useFixBaseline() {
  const { project, tasks } = useERP();
  const { scheduledItems, itemCosts } = useProjectSchedule();

  return useCallback(async (name: string) => {
    const workingDays = project.workingDays ?? [1, 2, 3, 4, 5];
    const nonWorkingDates = project.nonWorkingDates ?? [];
    const scheduleParams = { startDate: project.startDate, workingDays, nonWorkingDates };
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
        items: items.map(({ start_date, end_date, duration_days, ...rest }) => rest),
        tasks: plan.plan.tasks.map(t => {
          const s = schedule.get(t.id)!;
          return {
            task_id: t.id,
            start_date: s.start,
            end_date: t.kind === 'milestone' ? s.start : s.end,
            duration_days: t.kind === 'milestone' ? 0 : s.duration,
          };
        }),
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
  }, [project, tasks, scheduledItems, itemCosts]);
}
