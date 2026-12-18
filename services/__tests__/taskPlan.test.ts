import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabaseClient', () => ({ supabase: {} }));
import {
  itemDatesFromTasks,
  itemPlanStatus,
  itemProgressFromTasks,
  planCostTotals,
  planFromBudget,
  PlanSourceItem,
  schedulePlan,
  taskCosts,
  criticalTasks,
  currentTaskProgress,
  validatePlan,
  stretchOverheadTasks,
} from '../taskPlan';
import { computeSchedule } from '../scheduleEngine';
import { buildAutoPlan } from '../autoPlan';
import { planFromRows, planToRpcArgs } from '../projectPlanService';
import { Holiday, LinkType, PlanTask, ProjectDependency, ProjectPlan } from '../../types';
import { RUBRO_TEMPLATES } from '../../src/features/quickBudget/rubroTemplates';
import { buildDemoRows } from '../../src/features/demo/demoHouse';

const WORKING = [1, 2, 3, 4, 5];
const HOLIDAYS: Holiday[] = [{ date: '2026-02-16', description: 'Carnaval' }, { date: '2026-02-17', description: 'Carnaval' }];

let seq = 0;
const newId = () => `t${++seq}`;

/** El cronograma actual, por ítem, tal como lo calcula useProjectSchedule. */
function scheduleByItem(items: PlanSourceItem[], deps: ProjectDependency[], start: string) {
  return computeSchedule(
    items.map(i => ({
      id: i.id,
      quantity: i.quantity,
      manualDuration: i.manualDuration,
      startDate: i.startDate,
      dailyYield: i.dailyYield ?? 0,
      crewSize: i.crewsAssigned || 1,
    })),
    deps,
    start,
    WORKING,
    HOLIDAYS,
  );
}

function expectSameSchedule(items: PlanSourceItem[], deps: ProjectDependency[], start: string) {
  const before = scheduleByItem(items, deps, start);
  const plan = planFromBudget(items, deps, newId);
  const after = schedulePlan(plan, start, WORKING, HOLIDAYS);
  const taskOf = new Map(plan.allocations.map(a => [a.budgetItemId, a.taskId]));
  items.forEach(item => {
    const b = before.get(item.id)!;
    const a = after.get(taskOf.get(item.id)!)!;
    expect({ id: item.id, start: a.start, end: a.end, duration: a.duration })
      .toEqual({ id: item.id, start: b.start, end: b.end, duration: b.duration });
  });
  return plan;
}

describe('planFromBudget: plan 1:1 que reproduce el cronograma actual', () => {
  it('obra de ejemplo de 162 ítems con el plan automático: mismas fechas ítem por ítem', () => {
    const rows = buildDemoRows(RUBRO_TEMPLATES);
    const items: PlanSourceItem[] = rows.map((r, i) => ({
      id: `i${i}`,
      name: r.task.name,
      rubro: r.rubro,
      unit: r.task.unit,
      quantity: r.quantity,
      // Variedad de casos: con rendimiento, sin rendimiento, con duración manual, con cuadrillas.
      dailyYield: i % 7 === 0 ? 0 : 3 + (i % 5) * 4,
      manualDuration: i % 11 === 0 ? 2 + (i % 4) : undefined,
      crewsAssigned: i % 3 === 0 ? 2 : undefined,
      startDate: i === 40 ? '2026-03-02' : undefined,
    }));
    const deps = buildAutoPlan(items.map(i => ({ id: i.id, rubro: i.rubro!, name: i.name })), () => `d${++seq}`);
    expect(deps.length).toBeGreaterThan(100);
    const plan = expectSameSchedule(items, deps, '2026-02-07'); // sábado
    expect(plan.tasks).toHaveLength(162);
    expect(plan.dependencies).toHaveLength(deps.length);
    expect(validatePlan(plan, items.map(i => i.id))).toEqual([]);
  });

  it('los cuatro tipos de vínculo con desfasaje, feriados e inicio forzado', () => {
    const items: PlanSourceItem[] = [
      { id: 'a', name: 'A', quantity: 30, dailyYield: 10 },
      { id: 'b', name: 'B', quantity: 12, dailyYield: 4, crewsAssigned: 2 },
      { id: 'c', name: 'C', quantity: 1, manualDuration: 5 },
      { id: 'd', name: 'D', quantity: 8 },
      { id: 'e', name: 'E', quantity: 50, dailyYield: 5, startDate: '2026-02-20' },
    ];
    const deps: ProjectDependency[] = [
      { id: '1', fromTaskId: 'a', toTaskId: 'b', type: LinkType.FS, lag: 2 },
      { id: '2', fromTaskId: 'a', toTaskId: 'c', type: LinkType.SS, lag: 1 },
      { id: '3', fromTaskId: 'b', toTaskId: 'd', type: LinkType.FF, lag: 0 },
      { id: '4', fromTaskId: 'c', toTaskId: 'e', type: LinkType.SF, lag: 3 },
      { id: '5', fromTaskId: 'c', toTaskId: 'e', type: LinkType.FS, lag: 0 }, // repetido: se conserva el primero
    ];
    const before = scheduleByItem(items, deps.slice(0, 4), '2026-02-11');
    const plan = planFromBudget(items, deps, newId);
    expect(plan.dependencies).toHaveLength(4);
    const after = schedulePlan(plan, '2026-02-11', WORKING, HOLIDAYS);
    plan.allocations.forEach(a => {
      expect(after.get(a.taskId)!.start).toBe(before.get(a.budgetItemId)!.start);
      expect(after.get(a.taskId)!.end).toBe(before.get(a.budgetItemId)!.end);
    });
  });

  it('un ítem sin rendimiento queda en 1 día manual, como hoy', () => {
    const plan = planFromBudget([{ id: 'x', name: 'Sin rendimiento', quantity: 40 }], [], newId);
    expect(plan.tasks[0]).toMatchObject({ durationMode: 'manual', durationDays: 1, workQuantity: 40 });
  });

  it('descarta los vínculos que entran a un ciclo y conserva las fechas', () => {
    const items: PlanSourceItem[] = [
      { id: 'a', name: 'A', quantity: 10, dailyYield: 5 },
      { id: 'b', name: 'B', quantity: 10, dailyYield: 5 },
      { id: 'c', name: 'C', quantity: 10, dailyYield: 5 },
    ];
    const deps: ProjectDependency[] = [
      { id: '1', fromTaskId: 'a', toTaskId: 'b', type: LinkType.FS, lag: 0 },
      { id: '2', fromTaskId: 'b', toTaskId: 'c', type: LinkType.FS, lag: 0 },
      { id: '3', fromTaskId: 'c', toTaskId: 'b', type: LinkType.FS, lag: 0 },
    ];
    const plan = expectSameSchedule(items, deps, '2026-03-02');
    expect(validatePlan(plan, ['a', 'b', 'c']).some(i => i.code === 'cycle')).toBe(false);
  });

  it('cada ítem queda asignado al 100 % a su tarea', () => {
    const plan = planFromBudget([{ id: 'a', name: 'A', quantity: 1 }, { id: 'b', name: 'B', quantity: 1 }], [], newId);
    expect(plan.allocations.map(a => a.costWeight)).toEqual([100, 100]);
    expect(itemPlanStatus(plan, ['a', 'b'])).toEqual({ planned: ['a', 'b'], excluded: [], pending: [] });
  });
});

// Losa desdoblada en encofrado, armadura, hormigonado, curado (espera) y desencofrado;
// revoque por planta; inspección como hito; seguro fuera del plan.
function splitPlan(): ProjectPlan {
  const t = (id: string, name: string, extra: Partial<PlanTask>): PlanTask => ({
    id, name, kind: 'work', sortOrder: 0, durationMode: 'manual', durationDays: 1, calendar: 'working', crews: 1, ...extra,
  });
  return {
    revision: 3,
    tasks: [
      t('E', 'Encofrado', { durationMode: 'yield', durationDays: undefined, workQuantity: 40, dailyYield: 10 }),
      t('A', 'Armadura', { durationMode: 'yield', durationDays: undefined, workQuantity: 800, dailyYield: 200 }),
      t('H', 'Hormigonado', { durationDays: 1 }),
      t('W', 'Curado', { kind: 'wait', durationDays: 7, calendar: 'calendar' }),
      t('D', 'Desencofrado', { durationDays: 2 }),
      t('M', 'Inspección', { kind: 'milestone', durationDays: 0 }),
      t('PB', 'Revoque PB', { durationMode: 'yield', durationDays: undefined, workQuantity: 120, dailyYield: 20 }),
      t('PA', 'Revoque PA', { durationMode: 'yield', durationDays: undefined, workQuantity: 180, dailyYield: 20 }),
    ],
    allocations: [
      { taskId: 'E', budgetItemId: 'losa', costWeight: 25 },
      { taskId: 'A', budgetItemId: 'losa', costWeight: 25 },
      { taskId: 'H', budgetItemId: 'losa', costWeight: 45 },
      { taskId: 'D', budgetItemId: 'losa', costWeight: 5 },
      { taskId: 'PB', budgetItemId: 'revoque', costWeight: 40, allocatedQuantity: 120 },
      { taskId: 'PA', budgetItemId: 'revoque', costWeight: 60, allocatedQuantity: 180 },
    ],
    dependencies: ['E>A', 'A>H', 'H>W', 'W>D', 'D>M', 'M>PB'].map(p => {
      const [predecessorId, successorId] = p.split('>');
      return { predecessorId, successorId, linkType: LinkType.FS, lagDays: 0 };
    }).concat([{ predecessorId: 'PB', successorId: 'PA', linkType: LinkType.SS, lagDays: 3 }]),
    exclusions: [{ budgetItemId: 'seguro', reason: 'Seguro de obra' }],
  };
}
const ITEMS = ['losa', 'revoque', 'seguro'];

describe('schedulePlan: esperas en días corridos e hitos', () => {
  const schedule = schedulePlan(splitPlan(), '2026-03-02', WORKING, []); // lunes

  it('el curado cuenta días corridos, fin de semana incluido', () => {
    expect(schedule.get('H')).toMatchObject({ start: '2026-03-12', end: '2026-03-12' });
    expect(schedule.get('W')).toMatchObject({ start: '2026-03-13', end: '2026-03-19', duration: 7 });
  });

  it('el desencofrado vuelve a días hábiles y el hito dura 0 días', () => {
    expect(schedule.get('D')).toMatchObject({ start: '2026-03-20', end: '2026-03-23' });
    expect(schedule.get('M')).toMatchObject({ start: '2026-03-24', end: '2026-03-24', duration: 0 });
    expect(schedule.get('PB')!.start).toBe('2026-03-25');
  });

  it('las fechas del ítem van de su primera a su última tarea', () => {
    const dates = itemDatesFromTasks(splitPlan(), schedule);
    expect(dates.get('losa')).toEqual({ start: '2026-03-02', end: '2026-03-23' });
    expect(dates.get('revoque')!.start).toBe('2026-03-25');
    expect(dates.has('seguro')).toBe(false);
  });
});

describe('validatePlan: mismas reglas que save_project_plan', () => {
  const codes = (plan: ProjectPlan) => validatePlan(plan, ITEMS).map(i => i.code);

  it('acepta el plan desdoblado', () => {
    expect(validatePlan(splitPlan(), ITEMS)).toEqual([]);
  });

  it('pesos que no suman 100', () => {
    const plan = splitPlan();
    plan.allocations[2].costWeight = 40;
    expect(codes(plan)).toEqual(['weights']);
  });

  it('esperas e hitos sin ítems', () => {
    const plan = splitPlan();
    plan.allocations.push({ taskId: 'W', budgetItemId: 'seguro', costWeight: 100 });
    expect(codes(plan)).toEqual(expect.arrayContaining(['cost-on-wait-or-milestone', 'excluded-and-allocated']));
  });

  it('hito con duración, ciclo, ítem ajeno y tarea desconocida', () => {
    const plan = splitPlan();
    plan.tasks[5].durationDays = 2;
    plan.dependencies.push({ predecessorId: 'PA', successorId: 'E', linkType: LinkType.FS, lagDays: 0 });
    plan.allocations.push({ taskId: 'X', budgetItemId: 'losa', costWeight: 1 });
    plan.exclusions.push({ budgetItemId: 'otro' });
    expect(codes(plan)).toEqual(expect.arrayContaining(['milestone-duration', 'cycle', 'unknown-task', 'unknown-item']));
  });

  it('tarea por rendimiento sin rendimiento', () => {
    const plan = splitPlan();
    plan.tasks[0].dailyYield = undefined;
    expect(codes(plan)).toEqual(['missing-duration']);
  });
});

describe('costos y avance', () => {
  const costs = new Map([['losa', 500_000], ['revoque', 600_000], ['seguro', 80_000], ['nuevo', 20_000]]);

  it('el costo de cada ítem se reparte una sola vez entre sus tareas', () => {
    const byTask = taskCosts(splitPlan(), costs);
    expect(byTask.get('H')).toBe(225_000);
    expect(byTask.get('W')).toBe(0);
    const total = [...byTask.values()].reduce((a, b) => a + b, 0);
    expect(total).toBe(1_100_000);
  });

  it('tres totales: en el plan, no distribuido y pendiente', () => {
    expect(planCostTotals(splitPlan(), costs)).toEqual({
      budgeted: 1_200_000, inPlan: 1_100_000, notDistributed: 80_000, pending: 20_000,
    });
  });

  it('avance del ítem ponderado por el peso de sus tareas', () => {
    const progress = itemProgressFromTasks(splitPlan(), new Map([['E', 100], ['A', 80], ['H', 20], ['PB', 50]]));
    expect(progress.get('losa')).toBe(54);
    expect(progress.get('revoque')).toBe(20);
  });
});

describe('projectPlanService: conversión con la base', () => {
  it('ida y vuelta entre el plan y las filas de la base', () => {
    const plan = splitPlan();
    const args = planToRpcArgs('obra-1', plan);
    expect(args.p_expected_revision).toBe(3);
    expect(args.p_tasks[3]).toMatchObject({ id: 'W', kind: 'wait', calendar: 'calendar', duration_days: 7, work_quantity: null });
    const back = planFromRows(
      3,
      args.p_tasks.map(t => ({ ...t, work_quantity: t.work_quantity == null ? null : String(t.work_quantity) })),
      args.p_allocations.map(a => ({ ...a, cost_weight: String(a.cost_weight) })),
      args.p_dependencies,
      args.p_exclusions,
    );
    expect(back.tasks.map(t => t.id)).toEqual(plan.tasks.map(t => t.id));
    expect(back.tasks[0].workQuantity).toBe(40);
    expect(back.allocations).toEqual(plan.allocations);
    expect(back.dependencies).toEqual(plan.dependencies);
    expect(back.exclusions).toEqual(plan.exclusions);
  });
});

describe('criticalTasks: ruta crítica del plan', () => {
  it('sigue la cadena que fija el fin, con el curado incluido y sin el revoque que tiene holgura', () => {
    const plan = splitPlan();
    // PB → PA arranca 3 días después y termina último: la cadena crítica llega por PB.
    const critical = criticalTasks(plan, '2026-03-02', WORKING, []);
    expect([...critical].sort()).toEqual(['A', 'D', 'E', 'H', 'M', 'PA', 'PB', 'W'].sort());
  });

  it('una tarea con holgura no es crítica y un inicio forzado corta la cadena', () => {
    const plan = splitPlan();
    plan.tasks.push({ id: 'X', name: 'Limpieza', kind: 'work', sortOrder: 9, durationMode: 'manual', durationDays: 1, calendar: 'working', crews: 1 });
    plan.dependencies.push({ predecessorId: 'E', successorId: 'X', linkType: LinkType.FS, lagDays: 0 });
    expect(criticalTasks(plan, '2026-03-02', WORKING, []).has('X')).toBe(false);

    plan.tasks.find(t => t.id === 'PB')!.startNotBefore = '2026-06-01';
    const critical = criticalTasks(plan, '2026-03-02', WORKING, []);
    expect([...critical].sort()).toEqual(['PA', 'PB']);
  });

  it('con dos predecesoras empatadas marca las dos', () => {
    const t = (id: string): PlanTask => ({ id, name: id, kind: 'work', sortOrder: 0, durationMode: 'manual', durationDays: 2, calendar: 'working', crews: 1 });
    const plan: ProjectPlan = {
      revision: null, tasks: [t('a'), t('b'), t('c')], allocations: [], exclusions: [],
      dependencies: [
        { predecessorId: 'a', successorId: 'c', linkType: LinkType.FS, lagDays: 0 },
        { predecessorId: 'b', successorId: 'c', linkType: LinkType.FS, lagDays: 0 },
      ],
    };
    expect([...criticalTasks(plan, '2026-03-02', WORKING, [])].sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('currentTaskProgress', () => {
  it('toma la última medición vigente de cada tarea y saltea las corregidas', () => {
    const e = (id: string, taskId: string, measuredOn: string, recordedAt: string, pct: number, supersedesEntryId?: string) =>
      ({ id, taskId, measuredOn, recordedAt, cumulativePercent: pct, supersedesEntryId });
    const map = currentTaskProgress([
      e('1', 'A', '2026-03-02', '2026-03-02T10:00', 20),
      e('2', 'A', '2026-03-05', '2026-03-05T10:00', 60),
      e('3', 'A', '2026-03-05', '2026-03-06T09:00', 55, '2'),
      e('4', 'B', '2026-03-03', '2026-03-03T10:00', 100),
      e('5', 'B', '2026-03-01', '2026-03-07T10:00', 30),
    ]);
    expect(map.get('A')).toBe(55);
    expect(map.get('B')).toBe(100);
  });
});

describe('stretchOverheadTasks', () => {
  const task = (p: Partial<PlanTask> & { id: string; name: string }): PlanTask => ({
    kind: 'work', sortOrder: 0, durationMode: 'manual', durationDays: 5, calendar: 'working', crews: 1, ...p,
  } as PlanTask);
  const base: ProjectPlan = {
    revision: 1,
    tasks: [
      task({ id: 'a', name: 'Picado de revoque flojo', rubro: '01 DEMOLICIONES', durationDays: 10 }),
      task({ id: 'b', name: 'Revoque grueso hidrófugo', rubro: '08 REVOQUES', durationDays: 10 }),
      task({ id: 'seg', name: 'Seguro de responsabilidad civil', rubro: '02 TRABAJOS PRELIMINARES', durationDays: 5 }),
    ],
    allocations: [],
    dependencies: [{ predecessorId: 'a', successorId: 'b', linkType: LinkType.FS, lagDays: 0 }],
    exclusions: [],
  };

  it('estira el seguro sin vínculos a todo el plazo del resto del plan', () => {
    const out = stretchOverheadTasks(base, '2026-09-21', WORKING, []);
    expect(out.tasks.find(t => t.id === 'seg')!.durationDays).toBe(20);
    const sched = schedulePlan(out, '2026-09-21', WORKING, []);
    expect(sched.get('seg')!.end).toBe(sched.get('b')!.end);
  });

  it('no toca un gasto vinculado ni devuelve otro objeto si no hay cambios', () => {
    const linked = { ...base, dependencies: [...base.dependencies, { predecessorId: 'b', successorId: 'seg', linkType: LinkType.FS, lagDays: 0 }] };
    expect(stretchOverheadTasks(linked, '2026-09-21', WORKING, [])).toBe(linked);
    const once = stretchOverheadTasks(base, '2026-09-21', WORKING, []);
    expect(stretchOverheadTasks(once, '2026-09-21', WORKING, [])).toBe(once);
  });
});

describe('planFromBudget agrupa por rubro', () => {
  it('un ítem agregado después va con los de su rubro', () => {
    let n = 0;
    const plan = planFromBudget([
      { id: 'a', name: 'Protección', rubro: '02 TRABAJOS PRELIMINARES', quantity: 1 },
      { id: 'b', name: 'Columnas', rubro: '05 ESTRUCTURAS RESISTENTES', quantity: 1 },
      { id: 'c', name: 'Pintura', rubro: '34 PINTURA', quantity: 1 },
      { id: 'd', name: 'Losa', rubro: '05 ESTRUCTURAS RESISTENTES', quantity: 1 },
    ], [], () => `t${++n}`);
    expect(plan.tasks.map(t => t.name)).toEqual(['Protección', 'Columnas', 'Losa', 'Pintura']);
    expect(plan.tasks.map(t => t.sortOrder)).toEqual([1, 2, 3, 4]);
  });
});
