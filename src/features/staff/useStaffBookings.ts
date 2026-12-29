import { useEffect, useMemo, useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { projectPlanService } from '../../../services/projectPlanService';
import { schedulePlan } from '../../../services/taskPlan';
import { useStaff } from './useStaffStore';
import { StaffBooking } from './staffTypes';

type TaskDates = Map<string, { name: string; start: string; end: string }>;

/**
 * Tareas asignadas con sus fechas, en todas las obras de la empresa. Las fechas no están en la base:
 * se calculan con el plan y el calendario de cada obra que tiene personal asignado.
 */
export function useStaffBookings(): { bookings: StaffBooking[]; loading: boolean; failed: boolean } {
  const { projects } = useERP();
  const { taskStaff } = useStaff();
  const [plans, setPlans] = useState<Map<string, TaskDates> | null>(null);
  const [failed, setFailed] = useState(false);

  // Una obra terminada o suspendida no ocupa a nadie.
  const open = useMemo(() => new Map(projects
    .filter(p => p.status !== 'completed' && p.status !== 'suspended').map(p => [p.id, p])), [projects]);
  const key = useMemo(() => [...new Set(taskStaff.map(t => t.projectId))].filter(id => open.has(id)).sort().join('|'), [taskStaff, open]);

  useEffect(() => {
    let cancelled = false;
    const ids = key ? key.split('|') : [];
    Promise.all(ids.map(async id => {
      const project = open.get(id)!;
      const result = await projectPlanService.fetch(id);
      const dates: TaskDates = new Map();
      if (result.status === 'ok') {
        const schedule = schedulePlan(result.plan, project.startDate, project.workingDays ?? [1, 2, 3, 4, 5], project.nonWorkingDates ?? []);
        result.plan.tasks.forEach(t => {
          const s = schedule.get(t.id);
          if (s) dates.set(t.id, { name: t.name, start: s.start, end: s.end });
        });
      }
      return [id, dates] as const;
    })).then(entries => {
      if (cancelled) return;
      setPlans(new Map(entries));
      setFailed(false);
    }).catch(e => {
      if (cancelled) return;
      console.error('[useStaffBookings]', e);
      setPlans(new Map());
      setFailed(true);
    });
    return () => { cancelled = true; };
    // Las obras se leen al momento de calcular: alcanza con volver a hacerlo si cambia cuáles tienen personal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const bookings = useMemo(() => taskStaff.flatMap(link => {
    const project = open.get(link.projectId);
    const task = plans?.get(link.projectId)?.get(link.taskId);
    return project && task
      ? [{ ...link, projectName: project.name, taskName: task.name, start: task.start, end: task.end }] : [];
  }), [taskStaff, open, plans]);

  return { bookings, loading: plans === null, failed };
}

export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
