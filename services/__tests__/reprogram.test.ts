import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabaseClient', () => ({ supabase: {} }));
import { countWorkingDays, reprogramWithActuals, shiftTasks, taskActuals, workingDayShift } from '../reprogram';
import { schedulePlan } from '../taskPlan';
import { LinkType, PlanTask, ProjectPlan } from '../../types';

const CAL = { workingDays: [1, 2, 3, 4, 5], holidays: [] };
const START = '2026-11-02'; // lunes

const task = (id: string, days: number, extra: Partial<PlanTask> = {}): PlanTask => ({
  id, name: id, kind: 'work', sortOrder: 0, durationMode: 'manual', durationDays: days, calendar: 'working', crews: 1, ...extra,
});
const fs = (predecessorId: string, successorId: string, lagDays = 0) => ({ predecessorId, successorId, linkType: LinkType.FS, lagDays });

// A (5 d) → B (10 d) → C espera 7 días corridos → D (5 d); E suelta desde el 16-nov.
const plan: ProjectPlan = {
  revision: 3,
  tasks: [
    task('A', 5),
    task('B', 10),
    task('C', 7, { kind: 'wait', calendar: 'calendar' }),
    task('D', 5),
    task('E', 3, { startNotBefore: '2026-11-16' }),
  ],
  allocations: [],
  dependencies: [fs('A', 'B'), fs('B', 'C'), fs('C', 'D')],
  exclusions: [],
};

let n = 0;
const entry = (taskId: string, measuredOn: string, cumulativePercent: number, extra: { recordedAt?: string; supersedesEntryId?: string; id?: string } = {}) => ({
  id: extra.id ?? `e${++n}`, taskId, measuredOn, cumulativePercent,
  recordedAt: extra.recordedAt ?? `${measuredOn}T12:00:00Z`, supersedesEntryId: extra.supersedesEntryId ?? null,
});

describe('días hábiles', () => {
  it('cuenta los dos extremos y el corrimiento con signo', () => {
    expect(countWorkingDays('2026-11-02', '2026-11-06', CAL)).toBe(5);
    expect(countWorkingDays('2026-11-06', '2026-11-09', CAL)).toBe(2);
    expect(workingDayShift('2026-12-04', '2026-12-18', CAL)).toBe(10);
    expect(workingDayShift('2026-12-18', '2026-12-04', CAL)).toBe(-10);
  });
});

describe('taskActuals', () => {
  it('usa las mediciones vigentes: sin reemplazadas y la última cargada del mismo día', () => {
    const a = taskActuals([
      entry('X', '2026-11-10', 30, { id: 'x1' }),
      entry('X', '2026-11-10', 20, { recordedAt: '2026-11-10T18:00:00Z' }),
      entry('X', '2026-11-12', 100, { id: 'x3' }),
      entry('X', '2026-11-12', 80, { supersedesEntryId: 'x3', recordedAt: '2026-11-13T09:00:00Z' }),
      entry('Y', '2026-11-05', 0),
    ]);
    expect(a.get('X')).toEqual({ firstMeasuredOn: '2026-11-10', firstPercent: 20, doneOn: null, percent: 80, lastMeasuredOn: '2026-11-12' });
    expect(a.has('Y')).toBe(false);
  });
});

describe('reprogramWithActuals', () => {
  const entries = [
    entry('A', '2026-11-05', 50), entry('A', '2026-11-09', 100),
    entry('B', '2026-11-25', 30),
  ];
  const r = reprogramWithActuals(plan, entries, '2026-11-27', START, CAL);
  const s = schedulePlan(r.plan, START, CAL.workingDays, CAL.holidays);

  it('la terminada toma su inicio estimado y su fin real', () => {
    expect(s.get('A')).toMatchObject({ start: '2026-11-03', end: '2026-11-09' });
  });
  it('la en curso empieza donde empezó y termina al ritmo medido', () => {
    // 30 % en 3 días hábiles (23 al 25-nov) → 10 días en total.
    expect(s.get('B')).toMatchObject({ start: '2026-11-23', end: '2026-12-04' });
  });
  it('lo que depende se corre y lo que no empezó arranca hoy', () => {
    expect(s.get('C')).toMatchObject({ start: '2026-12-05', end: '2026-12-11' });
    expect(s.get('D')).toMatchObject({ start: '2026-12-14', end: '2026-12-18' });
    expect(s.get('E')).toMatchObject({ start: '2026-11-27', end: '2026-12-01' });
  });
  it('resume el impacto', () => {
    expect(r.endBefore).toBe('2026-12-04');
    expect(r.endAfter).toBe('2026-12-18');
    expect(r.endShift).toBe(10);
    expect(r.counts).toMatchObject({ done: 1, inProgress: 1, lateStart: 1 });
    expect(r.changes.find(c => c.taskId === 'B')).toMatchObject({ reason: 'in-progress', percent: 30 });
    expect(r.changes.find(c => c.taskId === 'D')?.reason).toBe('follows');
    expect(r.adjustedLinks).toEqual([]);
  });
  it('con la duración planeada, la en curso mantiene sus 10 días', () => {
    const p = reprogramWithActuals(plan, [entry('B', '2026-11-25', 60)], '2026-11-27', START, CAL, 'planned');
    // 60 % de 10 días → empezó 6 días hábiles antes del 25-nov.
    expect(schedulePlan(p.plan, START, CAL.workingDays, CAL.holidays).get('B')).toMatchObject({ start: '2026-11-18', end: '2026-12-01' });
    // A no tiene avance, pero B (que va después) ya empezó: A queda como estaba y se avisa.
    expect(p.unmeasured).toEqual(['A']);
    expect(p.counts.lateStart).toBe(1); // solo E
  });
  it('no termina antes de mañana si el ritmo ya venció', () => {
    const p = reprogramWithActuals(plan, [entry('A', '2026-11-03', 90)], '2026-11-27', START, CAL);
    expect(schedulePlan(p.plan, START, CAL.workingDays, CAL.holidays).get('A')?.end).toBe('2026-11-30');
  });
  it('si en obra se solapó, ajusta el desfasaje del vínculo para que quede donde empezó', () => {
    const solape: ProjectPlan = { ...plan, tasks: [...plan.tasks, task('F', 5)], dependencies: [...plan.dependencies, fs('A', 'F')] };
    const p = reprogramWithActuals(solape, [entry('A', '2026-11-09', 100), entry('F', '2026-11-06', 20)], '2026-11-27', START, CAL);
    expect(schedulePlan(p.plan, START, CAL.workingDays, CAL.holidays).get('F')?.start).toBe('2026-11-06');
    expect(p.adjustedLinks).toEqual([expect.objectContaining({ predecessorId: 'A', successorId: 'F', lagBefore: 0, lagAfter: -4 })]);
  });
  it('no cambia la revisión ni toca la línea base', () => {
    expect(r.plan.revision).toBe(3);
    expect(r.plan.tasks.find(t => t.id === 'D')).toEqual(plan.tasks.find(t => t.id === 'D'));
  });
});

describe('shiftTasks', () => {
  it('corre N días hábiles y arrastra a las que dependen', () => {
    const r = shiftTasks(plan, ['B'], { days: 3 }, START, CAL);
    const s = schedulePlan(r.plan, START, CAL.workingDays, CAL.holidays);
    expect(s.get('B')).toMatchObject({ start: '2026-11-12', end: '2026-11-25' });
    expect(r.endShift).toBe(3);
    expect(r.changes.map(c => c.taskId)).toEqual(['B', 'C', 'D']);
    expect(r.changes[0]).toMatchObject({ reason: 'shifted', days: 3 });
  });
  it('no empezar antes de una fecha', () => {
    const r = shiftTasks(plan, ['D'], { date: '2026-12-10' }, START, CAL);
    expect(schedulePlan(r.plan, START, CAL.workingDays, CAL.holidays).get('D')).toMatchObject({ start: '2026-12-10', end: '2026-12-16' });
  });
});

describe('gastos generales', () => {
  it('no se corren ni se anclan: acompañan toda la obra', () => {
    const conGastos: ProjectPlan = { ...plan, tasks: [...plan.tasks, task('G', 20, { rubro: '01 TRABAJOS PRELIMINARES', name: 'Seguro de obra' })] };
    const r = reprogramWithActuals(conGastos, [entry('G', '2026-11-20', 40)], '2026-11-27', START, CAL);
    expect(r.plan.tasks.find(t => t.id === 'G')).toEqual(conGastos.tasks.find(t => t.id === 'G'));
  });
});

describe('idempotencia', () => {
  it('actualizar dos veces el mismo día no cambia nada la segunda vez', () => {
    const entries = [entry('A', '2026-11-05', 50), entry('A', '2026-11-09', 100), entry('B', '2026-11-25', 30)];
    const first = reprogramWithActuals(plan, entries, '2026-11-27', START, CAL);
    const second = reprogramWithActuals(first.plan, entries, '2026-11-27', START, CAL);
    expect(second.changes).toEqual([]);
  });
});
