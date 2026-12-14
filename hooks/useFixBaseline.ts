import { useCallback } from 'react';
import { useERP } from '../context/ERPContext';
import { useProjectSchedule } from './useProjectSchedule';
import { buildBaselineItems, SCHEDULE_ENGINE_VERSION } from '../services/baselineBuilder';
import { planningHistoryService } from '../services/planningHistoryService';
import { notifyPlanningHistoryChanged } from './usePlanningHistory';

/** Fija una línea base en Supabase con el cronograma y los costos actuales. */
export function useFixBaseline() {
  const { project, tasks } = useERP();
  const { scheduledItems, itemCosts } = useProjectSchedule();

  return useCallback(async (name: string) => {
    const items = buildBaselineItems({
      items: project.items,
      schedule: scheduledItems,
      costs: itemCosts,
      tasks,
      projectStart: project.startDate,
    });
    const id = await planningHistoryService.createBaseline({
      projectId: project.id,
      name,
      engineVersion: SCHEDULE_ENGINE_VERSION,
      scheduleParams: {
        startDate: project.startDate,
        workingDays: project.workingDays ?? [1, 2, 3, 4, 5],
        nonWorkingDates: project.nonWorkingDates ?? [],
      },
      dependencies: project.dependencies ?? [],
      items,
    });
    notifyPlanningHistoryChanged(project.id);
    return id;
  }, [project, tasks, scheduledItems, itemCosts]);
}
