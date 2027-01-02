import { describe, expect, it } from 'vitest';
import { calculateUnitPrice } from '../../../../services/calculationService';
import { planNode, OVERHEAD_NODE } from '../../../../services/autoPlan';
import { INITIAL_RUBROS as RUBROS } from '../../../../constants';
import type { Material, Task } from '../../../../types';
import { addedEquipment, customRental, EQUIPMENT_RUBRO, planAdd, rentalFor } from '../addedEquipment';
import { EQUIPMENT } from '../equipmentCatalog';
import { applyEquipment, equipmentOf, equipmentUse } from '../equipmentCost';

const ref = (id: string) => EQUIPMENT.find(e => e.id === id)!;
const catalog = { 'OF-E-HOR': { name: 'Alquiler de hormigonera 130 l (por día)', unit: 'u', cost: 25000 } };
const base = (over = {}) => {
  let n = 0;
  return { name: 'Hormigonera', unit: 'día' as const, quantity: 5, ...rentalFor(ref('hormigonera'), {}, catalog)!, organizationId: 'o',
    items: [], tasks: [] as Task[], yieldsIndex: {}, materials: {} as Record<string, Material>, newId: () => `n${++n}`, ...over };
};
const applied = () => {
  const plan = planAdd(base());
  if (plan.kind !== 'task') throw new Error(plan.kind);
  return { plan, tasks: [plan.task], yieldsIndex: { [plan.task.id]: [plan.taskYield] }, materials: { [plan.newMaterial!.id]: plan.newMaterial! } };
};

describe('agregar una máquina al presupuesto', () => {
  it('crea una tarea con el alquiler como único insumo, en un rubro que existe y que no se encadena', () => {
    const { plan, yieldsIndex, materials } = applied();
    expect(calculateUnitPrice(plan.task, yieldsIndex, materials, {}, {}).totalUnitCost).toBe(25000);
    expect(RUBROS).toContain(EQUIPMENT_RUBRO);
    expect(planNode({ id: 'x', rubro: EQUIPMENT_RUBRO, name: plan.task.name })).toBe(OVERHEAD_NODE);
  });

  it('lo agregado sigue la regla de quién la pone', () => {
    const a = applied();
    const items = [{ id: 'i', taskId: a.plan.task.id, quantity: 5 }] as any;
    const ctx = { company: {}, project: { choices: { hormigonera: 'contractor' as const }, chargeWear: true } };
    const [use] = equipmentUse(items, a.yieldsIndex, a.materials, ctx);
    expect(use.costs).toMatchObject({ rent: 125000, contractor: 0 });
    expect(calculateUnitPrice(a.plan.task, a.yieldsIndex, applyEquipment(a.materials, ctx), {}, {}).totalUnitCost).toBe(0);
    expect(addedEquipment(items, { [a.plan.task.id]: a.plan.task }, a.yieldsIndex, a.materials)[0]).toMatchObject({ name: 'Hormigonera', equipmentId: 'hormigonera' });
  });

  it('agregarla de nuevo suma días; en otra obra reutiliza la tarea', () => {
    const { plan, ...state } = applied();
    expect(planAdd(base({ ...state, items: [{ id: 'i', taskId: plan.task.id, quantity: 5 }], quantity: 2 }))).toEqual({ kind: 'increase', itemId: 'i', quantity: 7 });
    expect(planAdd(base(state))).toEqual({ kind: 'item', taskId: plan.task.id });
  });

  it('usa el precio de la empresa si lo tiene; si está en cero, el del catálogo', () => {
    const own = (cost: number) => ({ m: { id: 'm', organizationId: 'o', name: 'Alquiler de hormigonera 130 l (por día)', unit: 'u', cost } });
    expect(rentalFor(ref('hormigonera'), own(31000), catalog)!.reference.cost).toBe(31000);
    const zero = planAdd(base(rentalFor(ref('hormigonera'), own(0), catalog)!));
    expect(zero).toMatchObject({ kind: 'task', newMaterial: undefined, price: { id: 'm', cost: 25000 } });
    expect(rentalFor(ref('vibrador'), {}, catalog)).toBeNull();
  });

  it('una máquina escrita por el usuario cobra lo que puso; con otro precio no pisa la anterior', () => {
    const custom = (cost: number, over = {}) => planAdd(base({ name: 'Cortadora', material: undefined, reference: customRental('Cortadora', cost), ...over }));
    const first = custom(8000);
    if (first.kind !== 'task') throw new Error(first.kind);
    const state = { tasks: [first.task], yieldsIndex: { [first.task.id]: [first.taskYield] }, materials: { [first.newMaterial!.id]: first.newMaterial! } };
    expect(custom(8000, state).kind).toBe('item');
    expect(custom(9000, state)).toMatchObject({ kind: 'task', newMaterial: { cost: 9000 } });
    expect(equipmentOf(first.newMaterial!.name)).toBeNull();
  });
});

describe('elevador de placas', () => {
  const ref = EQUIPMENT.find(e => e.id === 'elevador-placas')!;

  it('se puede agregar con el alquiler del catálogo, y no si falta', () => {
    const reference = { name: 'Alquiler de elevador de placas (por día)', unit: 'u', cost: 30000 } as any;
    expect(rentalFor(ref, {}, { 'OF-E-ELP': reference })?.reference.cost).toBe(30000);
    expect(rentalFor(ref, {}, {})).toBeNull();
  });
});
