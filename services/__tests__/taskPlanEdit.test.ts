import { describe, it, expect } from 'vitest';
import { LinkType, ProjectPlan } from '../../types';
import { planCostTotals, planFromBudget, PlanSourceItem, schedulePlan, taskCosts, validatePlan } from '../taskPlan';
import {
  addLooseTask, excludeItem, joinTasks, planItem, reconcileWithBudget, rejoinItem, removeTask,
  setItemWeights, setPredecessor, splitProblems, splitTask, successorsOf, updateTask,
} from '../taskPlanEdit';
import { equalShares, SPLIT_TEMPLATES, suggestTemplates } from '../planTemplates';

const WORKING = [1, 2, 3, 4, 5];
const START = '2026-03-02'; // lunes

const ITEMS: PlanSourceItem[] = [
  { id: 'exc', name: 'Excavación', rubro: '02', quantity: 20, unit: 'm3', dailyYield: 10 },
  { id: 'losa', name: 'Losa de H°A°', rubro: '05', quantity: 12, unit: 'm3', manualDuration: 10 },
  { id: 'rev', name: 'Revoque grueso', rubro: '08', quantity: 300, unit: 'm2', dailyYield: 30 },
  { id: 'san', name: 'Instalación sanitaria', rubro: '10', quantity: 1, unit: 'gl' },
  { id: 'gg', name: 'Gastos generales', rubro: '01', quantity: 1, unit: 'gl', manualDuration: 60 },
];
const IDS = ITEMS.map(i => i.id);
const COSTS = new Map([['exc', 1_000_000], ['losa', 4_000_000], ['rev', 2_000_000], ['san', 1_500_000], ['gg', 900_000]]);

function makeId() {
  let n = 0;
  return () => `n${++n}`;
}

/** exc → losa → rev → san, y los gastos generales sueltos. */
function basePlan(newId = makeId()): ProjectPlan {
  const deps = [['exc', 'losa'], ['losa', 'rev'], ['rev', 'san']].map(([a, b], i) => ({
    id: `d${i}`, fromTaskId: a, toTaskId: b, type: LinkType.FS, lag: 0,
  }));
  return planFromBudget(ITEMS, deps, newId);
}
const taskOf = (plan: ProjectPlan, itemId: string) => plan.allocations.find(a => a.budgetItemId === itemId)!.taskId;
const nameOf = (plan: ProjectPlan, id: string) => plan.tasks.find(t => t.id === id)!.name;
const links = (plan: ProjectPlan) => plan.dependencies.map(d => `${nameOf(plan, d.predecessorId)} > ${nameOf(plan, d.successorId)}`).sort();
const totalCost = (plan: ProjectPlan) => [...taskCosts(plan, COSTS).values()].reduce((a, b) => a + b, 0);

describe('desdoblar', () => {
  it('losa en cinco partes con la plantilla de hormigón: el costo no se multiplica y los vínculos pasan a la primera y la última', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const losa = taskOf(plan, 'losa');
    const parts = SPLIT_TEMPLATES.find(t => t.key === 'hormigon')!.build({ name: 'Losa', durationDays: 10 });
    const split = splitTask(plan, losa, parts, newId, 'hormigon');

    expect(validatePlan(split, IDS)).toEqual([]);
    expect(split.tasks).toHaveLength(9);
    expect(totalCost(split)).toBe(totalCost(plan));
    expect(split.allocations.filter(a => a.budgetItemId === 'losa').map(a => a.costWeight)).toEqual([25, 25, 45, 5]);
    expect(links(split)).toEqual([
      'Excavación > Losa — encofrado',
      'Losa — armadura > Losa — hormigonado',
      'Losa — curado > Losa — desencofrado',
      'Losa — desencofrado > Revoque grueso',
      'Losa — encofrado > Losa — armadura',
      'Losa — hormigonado > Losa — curado',
      'Revoque grueso > Instalación sanitaria',
    ]);
    const curado = split.tasks.find(t => t.name === 'Losa — curado')!;
    expect(curado).toMatchObject({ kind: 'wait', calendar: 'calendar', durationDays: 7, templateKey: 'hormigon' });
    expect(split.allocations.some(a => a.taskId === curado.id)).toBe(false);
    // Orden: las partes ocupan el lugar de la tarea original.
    expect(split.tasks.map(t => t.sortOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(split.tasks[1].name).toBe('Losa — encofrado');
  });

  it('una espera sin costo alarga la obra: está en la ruta crítica', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const parts = SPLIT_TEMPLATES.find(t => t.key === 'hormigon')!.build({ name: 'Losa', durationDays: 10 });
    const split = splitTask(plan, taskOf(plan, 'losa'), parts, newId);
    const end = (p: ProjectPlan) => schedulePlan(p, START, WORKING, []).get(taskOf(p, 'san'))!.end;
    expect(end(split) > end(plan)).toBe(true);
  });

  it('revoque por sectores: reparte la cantidad, conserva el rendimiento y respeta el total', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const parts = SPLIT_TEMPLATES.find(t => t.key === 'sectores')!.build({ name: 'Revoque', durationDays: 10, sectors: 3 });
    const split = splitTask(plan, taskOf(plan, 'rev'), parts, newId);
    const own = split.allocations.filter(a => a.budgetItemId === 'rev');
    expect(own.map(a => a.costWeight)).toEqual([33.33, 33.33, 33.34]);
    expect(own.map(a => a.allocatedQuantity)).toEqual([99.99, 99.99, 100.02]);
    const tasks = split.tasks.filter(t => t.name.startsWith('Revoque — sector'));
    expect(tasks.map(t => [t.durationMode, t.workQuantity, t.dailyYield])).toEqual([
      ['yield', 99.99, 30], ['yield', 99.99, 30], ['yield', 100.02, 30],
    ]);
    expect(validatePlan(split, IDS)).toEqual([]);
  });

  it('el peso del ítem se reparte también cuando la tarea ya tenía una parte', () => {
    const newId = makeId();
    let plan = basePlan(newId);
    const exc = taskOf(plan, 'exc');
    plan = splitTask(plan, exc, [
      { name: 'A', kind: 'work', costShare: 25, durationDays: 1 },
      { name: 'B', kind: 'work', costShare: 75, durationDays: 1 },
    ], newId);
    const b = plan.tasks.find(t => t.name === 'B')!.id;
    plan = splitTask(plan, b, equalShares(3).map((s, i) => ({ name: `B${i}`, kind: 'work' as const, costShare: s, durationDays: 1 })), newId);
    const weights = plan.allocations.filter(a => a.budgetItemId === 'exc').map(a => a.costWeight);
    expect(weights).toEqual([25, 24.9975, 24.9975, 25.005]);
    expect(validatePlan(plan, IDS)).toEqual([]);
  });

  it('rechaza desdobles inválidos', () => {
    expect(splitProblems([{ name: 'A', kind: 'work', costShare: 100, durationDays: 1 }], true)).toContain('Hacen falta al menos dos partes');
    expect(splitProblems([
      { name: 'A', kind: 'work', costShare: 60, durationDays: 1 },
      { name: 'B', kind: 'work', costShare: 30, durationDays: 1 },
    ], true)).toEqual(['Los porcentajes suman 90 % y tienen que sumar 100 %']);
    expect(splitProblems([
      { name: 'A', kind: 'work', costShare: 100, durationDays: 1 },
      { name: 'Curado', kind: 'wait', costShare: 10, durationDays: 7 },
    ], true)).toContain('Las esperas y los hitos no llevan costo');
    const plan = basePlan();
    expect(() => splitTask(plan, taskOf(plan, 'exc'), [{ name: 'A', kind: 'work', costShare: 100, durationDays: 1 }], makeId()))
      .toThrow('al menos dos partes');
  });
});

describe('deshacer el desdoble', () => {
  it('la losa vuelve a ser una tarea, sin el curado, con los vínculos y las fechas de antes', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const parts = SPLIT_TEMPLATES.find(t => t.key === 'hormigon')!.build({ name: 'Losa', durationDays: 10 });
    const split = splitTask(plan, taskOf(plan, 'losa'), parts, newId);
    const back = rejoinItem(split, ITEMS[1], newId);

    expect(back.tasks.map(t => t.name)).toEqual(plan.tasks.map(t => t.name));
    expect(links(back)).toEqual(links(plan));
    expect(back.allocations.filter(a => a.budgetItemId === 'losa')).toHaveLength(1);
    expect(validatePlan(back, IDS)).toEqual([]);
    const dates = (p: ProjectPlan) => IDS.map(id => schedulePlan(p, START, WORKING, []).get(taskOf(p, id))!.end);
    expect(dates(back)).toEqual(dates(plan));
  });
});

describe('juntar', () => {
  it('tres tareas en una: no se pierde ninguna asignación y los vínculos internos desaparecen', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const ids = ['losa', 'rev', 'san'].map(i => taskOf(plan, i));
    const joined = joinTasks(plan, ids, 'Obra gruesa', 15, newId);

    expect(validatePlan(joined, IDS)).toEqual([]);
    expect(joined.tasks.map(t => t.name)).toEqual(['Excavación', 'Obra gruesa', 'Gastos generales']);
    const task = joined.tasks[1];
    expect(task).toMatchObject({ durationMode: 'manual', durationDays: 15, kind: 'work' });
    expect(joined.allocations.filter(a => a.taskId === task.id).map(a => [a.budgetItemId, a.costWeight]))
      .toEqual([['losa', 100], ['rev', 100], ['san', 100]]);
    expect(links(joined)).toEqual(['Excavación > Obra gruesa']);
    expect(totalCost(joined)).toBe(totalCost(plan));
  });

  it('si se juntan partes del mismo ítem, sus pesos se suman', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const split = splitTask(plan, taskOf(plan, 'rev'), SPLIT_TEMPLATES.find(t => t.key === 'sectores')!.build({ name: 'Rev', durationDays: 10, sectors: 3 }), newId);
    const sectors = split.tasks.filter(t => t.name.startsWith('Rev —')).map(t => t.id);
    const joined = joinTasks(split, sectors.slice(0, 2), 'Rev 1 y 2', 6, newId);
    expect(joined.allocations.filter(a => a.budgetItemId === 'rev').map(a => [a.costWeight, a.allocatedQuantity]))
      .toEqual([[33.34, 100.02], [66.66, 199.98]]);
    expect(validatePlan(joined, IDS)).toEqual([]);
  });

  it('no junta esperas ni una sola tarea', () => {
    const newId = makeId();
    const plan = addLooseTask(basePlan(newId), { kind: 'wait', name: 'Curado', durationDays: 7, calendar: 'calendar' }, newId);
    const wait = plan.tasks.find(t => t.kind === 'wait')!.id;
    expect(() => joinTasks(plan, [taskOf(plan, 'exc'), wait], 'X', 1, newId)).toThrow('ejecución');
    expect(() => joinTasks(plan, [taskOf(plan, 'exc')], 'X', 1, newId)).toThrow('al menos dos');
  });
});

describe('esperas, hitos y vínculos', () => {
  it('un hito intercalado entre dos tareas reemplaza el vínculo directo', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const next = addLooseTask(plan, {
      kind: 'milestone', name: 'Inspección de armaduras', durationDays: 5, calendar: 'calendar',
      afterTaskId: taskOf(plan, 'losa'), beforeTaskId: taskOf(plan, 'rev'),
    }, newId);
    const hito = next.tasks.find(t => t.kind === 'milestone')!;
    expect(hito).toMatchObject({ durationDays: 0, calendar: 'working', sortOrder: 3, rubro: '05' });
    expect(links(next)).toEqual([
      'Excavación > Losa de H°A°',
      'Inspección de armaduras > Revoque grueso',
      'Losa de H°A° > Inspección de armaduras',
      'Revoque grueso > Instalación sanitaria',
    ]);
    const s = schedulePlan(next, START, WORKING, []);
    expect(s.get(hito.id)!.duration).toBe(0);
    expect(validatePlan(next, IDS)).toEqual([]);
  });

  it('quitar una espera une sus predecesoras con sus sucesoras', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const withWait = addLooseTask(plan, {
      kind: 'wait', name: 'Curado', durationDays: 7, calendar: 'calendar',
      afterTaskId: taskOf(plan, 'losa'), beforeTaskId: taskOf(plan, 'rev'),
    }, newId);
    const removed = removeTask(withWait, withWait.tasks.find(t => t.kind === 'wait')!.id);
    expect(links(removed)).toEqual(links(plan));
    expect(() => removeTask(plan, taskOf(plan, 'exc'))).toThrow('ítems del presupuesto');
  });

  it('una sola predecesora, sin ciclos', () => {
    const plan = basePlan();
    const gg = taskOf(plan, 'gg');
    const next = setPredecessor(plan, gg, taskOf(plan, 'exc'), 2);
    expect(next.dependencies.filter(d => d.successorId === gg)).toEqual([
      { predecessorId: taskOf(plan, 'exc'), successorId: gg, linkType: LinkType.FS, lagDays: 2 },
    ]);
    expect([...successorsOf(plan, taskOf(plan, 'losa'))].map(id => nameOf(plan, id)).sort())
      .toEqual(['Instalación sanitaria', 'Revoque grueso']);
    expect(() => setPredecessor(plan, taskOf(plan, 'exc'), taskOf(plan, 'san'))).toThrow('ciclo');
    expect(setPredecessor(plan, taskOf(plan, 'losa'), null).dependencies.some(d => d.successorId === taskOf(plan, 'losa'))).toBe(false);
  });

  it('un hito queda siempre en 0 días y los pesos se pueden ajustar a mano', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const asMilestone = updateTask(plan, taskOf(plan, 'gg'), { kind: 'milestone' });
    expect(asMilestone.tasks.find(t => t.id === taskOf(plan, 'gg'))).toMatchObject({ durationDays: 0, durationMode: 'manual' });

    const split = splitTask(plan, taskOf(plan, 'san'), SPLIT_TEMPLATES.find(t => t.key === 'instalacion')!.build({ name: 'San', durationDays: 5 }), newId);
    const [a, b] = split.allocations.filter(x => x.budgetItemId === 'san').map(x => x.taskId);
    expect(setItemWeights(split, 'san', { [a]: 70, [b]: 30 }).allocations.filter(x => x.budgetItemId === 'san').map(x => x.costWeight))
      .toEqual([70, 30]);
    expect(() => setItemWeights(split, 'san', { [a]: 70, [b]: 20 })).toThrow('90');
  });
});

describe('ítems dentro y fuera del plan', () => {
  it('los gastos generales salen del plan: su tarea desaparece y su costo queda sin distribuir', () => {
    const plan = basePlan();
    const next = excludeItem(plan, 'gg', 'Costo sin tiempo');
    expect(next.tasks.map(t => t.name)).not.toContain('Gastos generales');
    expect(next.exclusions).toEqual([{ budgetItemId: 'gg', reason: 'Costo sin tiempo' }]);
    expect(planCostTotals(next, COSTS)).toMatchObject({ inPlan: 8_500_000, notDistributed: 900_000, pending: 0 });
    expect(validatePlan(next, IDS)).toEqual([]);
  });

  it('sacar del plan un ítem que comparte tarea deja la tarea con los demás y une la secuencia', () => {
    const newId = makeId();
    const plan = basePlan(newId);
    const joined = joinTasks(plan, [taskOf(plan, 'rev'), taskOf(plan, 'san')], 'Terminaciones', 8, newId);
    const next = excludeItem(joined, 'rev');
    expect(next.tasks.map(t => t.name)).toContain('Terminaciones');
    expect(next.allocations.filter(a => a.taskId === taskOf(joined, 'san')).map(a => a.budgetItemId)).toEqual(['san']);

    const noLosa = excludeItem(plan, 'losa');
    expect(links(noLosa)).toEqual(['Excavación > Revoque grueso', 'Revoque grueso > Instalación sanitaria']);
  });

  it('un ítem fuera del plan o pendiente vuelve con una tarea 1:1 después de su rubro', () => {
    const newId = makeId();
    const plan = excludeItem(basePlan(newId), 'rev');
    const back = planItem(plan, ITEMS[2], newId);
    expect(back.exclusions).toEqual([]);
    expect(back.tasks.find(t => t.name === 'Revoque grueso')).toMatchObject({ durationMode: 'yield', workQuantity: 300, dailyYield: 30 });
    expect(() => planItem(back, ITEMS[2], newId)).toThrow('ya está en el plan');
    expect(validatePlan(back, IDS)).toEqual([]);
  });

  it('cambios del presupuesto: el ítem borrado se va del plan y el nuevo queda pendiente', () => {
    const plan = excludeItem(basePlan(), 'gg');
    const { plan: next, removedItems } = reconcileWithBudget(plan, ['exc', 'rev', 'san', 'gg', 'nuevo']);
    expect(removedItems).toBe(1);
    expect(next.tasks.map(t => t.name)).toEqual(['Excavación', 'Revoque grueso', 'Instalación sanitaria']);
    expect(links(next)).toEqual(['Excavación > Revoque grueso', 'Revoque grueso > Instalación sanitaria']);
    expect(validatePlan(next, ['exc', 'rev', 'san', 'gg', 'nuevo'])).toEqual([]);
    expect(reconcileWithBudget(next, ['exc', 'rev', 'san', 'gg']).removedItems).toBe(0);
  });
});

describe('plantillas', () => {
  it('sugiere la plantilla según el nombre', () => {
    expect(suggestTemplates('Losa de H°A° e=12 cm')[0].key).toBe('hormigon');
    expect(suggestTemplates('Hormigón de limpieza')[0].key).toBe('hormigon');
    expect(suggestTemplates('Instalación sanitaria completa')[0].key).toBe('instalacion');
    expect(suggestTemplates('Revoque grueso interior').map(t => t.key)).toEqual(['sectores', 'personalizado', 'hormigon', 'instalacion', 'muros', 'revoques']);
    expect(suggestTemplates('Muro ladrillo ceramico 18x18x33 e=0.18m')[0].key).toBe('muros');
    expect(suggestTemplates('Revoque completo a la cal interior')[0].key).toBe('revoques');
    expect(suggestTemplates('Viga de fundación de H.A.')[0].key).toBe('hormigon');
  });

  it('las plantillas de muros y revoques reparten el 100 % del costo', () => {
    for (const key of ['muros', 'revoques'] as const) {
      const parts = SPLIT_TEMPLATES.find(t => t.key === key)!.build({ name: 'X', durationDays: 10 });
      expect(parts.reduce((a, p) => a + p.costShare, 0)).toBe(100);
    }
    const rev = SPLIT_TEMPLATES.find(t => t.key === 'revoques')!.build({ name: 'Revoque', durationDays: 10 });
    expect(rev.map(p => p.kind)).toEqual(['work', 'wait', 'work']);
  });

  it('los porcentajes iguales suman exactamente 100', () => {
    [2, 3, 6, 7, 9].forEach(n => expect(equalShares(n).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 10));
  });

  it('todas las plantillas dan un desdoble válido', () => {
    SPLIT_TEMPLATES.forEach(t => expect(splitProblems(t.build({ name: 'X', durationDays: 3, sectors: 4 }), true)).toEqual([]));
  });
});

describe('plantilla de desdoble para losa de viguetas', () => {
  it('se sugiere primero y no tiene hormigonado ni curado: el hormigón es la capa de compresión', () => {
    const [first] = suggestTemplates('Losa de viguetas pretensadas y ladrillo');
    expect(first.key).toBe('viguetas');
    const parts = first.build({ name: 'Losa', durationDays: 7 });
    expect(parts.reduce((s, p) => s + p.costShare, 0)).toBe(100);
    expect(parts.some(p => /hormigonado|curado/.test(p.name))).toBe(false);
    expect(suggestTemplates('Losa maciza de H°A°')[0].key).toBe('hormigon');
  });
});
