import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabaseClient', () => ({ supabase: {} }));
import { editTaskDates } from '../reprogram';
import { itemDependenciesFromPlan, schedulePlan, validatePlan } from '../taskPlan';
import { LinkType, PlanTask, ProjectPlan } from '../../types';

const CAL = { workingDays: [1, 2, 3, 4, 5], holidays: [] };
const START = '2026-11-02'; // lunes

const task = (id: string, days: number, extra: Partial<PlanTask> = {}): PlanTask => ({
  id, name: id, kind: 'work', sortOrder: 0, durationMode: 'manual', durationDays: days, calendar: 'working', crews: 1, ...extra,
});
const fs = (predecessorId: string, successorId: string, lagDays = 0) => ({ predecessorId, successorId, linkType: LinkType.FS, lagDays });

// A 2→6 nov · B 9→20 nov · C (7 corridos) 21→27 nov · D 30 nov→4 dic
const plan: ProjectPlan = {
  revision: 3,
  tasks: [task('A', 5), task('B', 10), task('C', 7, { kind: 'wait', calendar: 'calendar' }), task('D', 5)],
  allocations: [], dependencies: [fs('A', 'B'), fs('B', 'C'), fs('C', 'D')], exclusions: [],
};
const dates = (p: ProjectPlan, id: string) => {
  const s = schedulePlan(p, START, CAL.workingDays, CAL.holidays).get(id)!;
  return [s.start, s.end];
};
const edit = (id: string, e: Parameters<typeof editTaskDates>[2], p = plan, started?: Set<string>) => editTaskDates(p, id, e, START, CAL, started);

describe('editTaskDates', () => {
  it('un inicio más tarde corre la tarea y lo que sigue', () => {
    const u = edit('B', { start: '2026-11-11' });
    expect(dates(u.plan, 'B')).toEqual(['2026-11-11', '2026-11-24']);
    expect(dates(u.plan, 'D')).toEqual(['2026-12-02', '2026-12-08']);
    expect(u.endShift).toBe(2);
    expect(u.overlaps).toEqual([]);
  });

  it('un día no laborable pasa al siguiente hábil', () => {
    expect(dates(edit('B', { start: '2026-11-14' }).plan, 'B')[0]).toBe('2026-11-16');
  });

  it('la duración queda a mano y corre lo que sigue', () => {
    const u = edit('A', { durationDays: 7 });
    expect(dates(u.plan, 'A')).toEqual(['2026-11-02', '2026-11-10']);
    expect(dates(u.plan, 'B')[0]).toBe('2026-11-11');
  });

  it('antes de lo que admite el vínculo: avisa y, sin permiso, respeta el vínculo', () => {
    const u = edit('B', { start: '2026-11-04' });
    expect(u.overlaps).toEqual([{ predecessorId: 'A', name: 'A', isWait: false, days: 3, earliest: '2026-11-09' }]);
    expect(u.changes).toEqual([]);
    expect(u.plan.dependencies).toEqual(plan.dependencies);
    expect(u.plan.tasks.find(t => t.id === 'B')!.startNotBefore).toBeUndefined();
  });

  it('con el solape permitido empieza ese día, y se corre si se corre la anterior', () => {
    const u = edit('B', { start: '2026-11-04', allowOverlap: true });
    expect(dates(u.plan, 'B')).toEqual(['2026-11-04', '2026-11-17']);
    expect(u.adjustedLinks).toHaveLength(1);
    expect(u.plan.dependencies.filter(d => d.successorId !== 'B')).toEqual(plan.dependencies.filter(d => d.successorId !== 'B'));
    const later = edit('A', { durationDays: 10 }, u.plan);
    expect(dates(later.plan, 'B')[0]).toBe('2026-11-11');
  });

  it('quitar el solape vuelve a esperar a la anterior', () => {
    const overlapped = edit('B', { start: '2026-11-04', allowOverlap: true }).plan;
    expect(dates(edit('B', { clearOverlap: true }, overlapped).plan, 'B')[0]).toBe('2026-11-09');
  });

  it('avisa si lo que se solapa es una espera', () => {
    expect(edit('D', { start: '2026-11-25' }).overlaps[0]).toMatchObject({ name: 'C', isWait: true, days: 3 });
  });

  it.each([LinkType.SS, LinkType.FF, LinkType.SF])('permite el solape en vínculos %s', linkType => {
    const p = { ...plan, tasks: [task('A', 5), task('B', 3)], dependencies: [{ ...fs('A', 'B', 10), linkType }] };
    const u = edit('B', { start: '2026-11-03', allowOverlap: true }, p);
    expect(dates(u.plan, 'B')[0]).toBe('2026-11-03');
  });

  it('informa si movería una tarea que ya empezó', () => {
    expect(edit('A', { durationDays: 7 }, plan, new Set(['A', 'B'])).movesStarted).toEqual(['B']);
  });

  it('cambiar los frentes recalcula con el rendimiento', () => {
    const p = { ...plan, tasks: plan.tasks.map(t => (t.id === 'A' ? { ...t, workQuantity: 100, dailyYield: 10 } : t)) };
    const u = edit('A', { crews: 2 }, p);
    expect(u.plan.tasks[0]).toMatchObject({ durationMode: 'yield', crews: 2 });
    expect(dates(u.plan, 'A')).toEqual(['2026-11-02', '2026-11-06']);
  });

  it('frentes y duración a mano juntos: se guardan los dos', () => {
    expect(edit('A', { crews: 3, durationDays: 4 }).plan.tasks[0]).toMatchObject({ durationMode: 'manual', durationDays: 4, crews: 3 });
  });

  it('el plan que queda se puede guardar', () => {
    const u = edit('B', { start: '2026-11-04', durationDays: 4, allowOverlap: true });
    expect(validatePlan(u.plan, [])).toEqual([]);
  });
});

describe('itemDependenciesFromPlan', () => {
  it('saltea esperas y no vincula un ítem consigo mismo', () => {
    const alloc = (taskId: string, budgetItemId: string, costWeight = 100) => ({ taskId, budgetItemId, costWeight });
    const deps = itemDependenciesFromPlan({ ...plan, allocations: [alloc('A', 'i1', 50), alloc('B', 'i1', 50), alloc('D', 'i2')] });
    expect(deps.map(d => [d.fromTaskId, d.toTaskId])).toEqual([['i1', 'i2']]);
  });
});
