import type { BudgetItem, Material, Task, TaskYield } from '../../../types';
import type { EquipmentRef } from './equipmentCatalog';
import { equipmentOf } from './equipmentCost';
import type { RentalReference } from './equipmentService';

/** Rubro del presupuesto donde van las máquinas que agrega el usuario. «Generar plan» no lo encadena. */
export const EQUIPMENT_RUBRO = '95 COSTO OPERATIVO EQUIPOS';
const PREFIX = 'Máquina: ';

export interface AddedEquipment {
  item: BudgetItem;
  name: string;
  unit: string;
  /** null = máquina escrita por el usuario, que no está en el listado. */
  equipmentId: string | null;
  rentUnitCost: number;
}

const isAdded = (t?: Task): t is Task => !!t && t.category === EQUIPMENT_RUBRO && t.name.startsWith(PREFIX);

/** Máquinas que el usuario sumó a mano, además de las que ya piden las tareas. */
export function addedEquipment(
  items: BudgetItem[], tasks: Record<string, Task>, yieldsIndex: Record<string, TaskYield[]>, materials: Record<string, Material>,
): AddedEquipment[] {
  return items.flatMap(item => {
    const task = tasks[item.taskId];
    if (!isAdded(task)) return [];
    const mat = materials[yieldsIndex[task.id]?.[0]?.materialId ?? ''];
    return [{
      item, name: task.name.slice(PREFIX.length), unit: task.unit,
      equipmentId: (mat && equipmentOf(mat.name)?.ref.id) ?? null, rentUnitCost: mat?.cost ?? 0,
    }];
  });
}

/** Alquiler de la empresa o, si no lo tiene o está sin precio, el del Catálogo ObraFlow. */
export function rentalFor(
  ref: EquipmentRef, materials: Record<string, Material>, catalog: Record<string, RentalReference>,
): { material?: Material; reference: RentalReference } | null {
  const own = Object.values(materials).filter(m => {
    const eq = equipmentOf(m.name);
    return eq?.ref.id === ref.id && eq.unit === ref.rentals[0].unit;
  });
  const priced = own.find(m => m.cost > 0);
  if (priced) return { material: priced, reference: { name: priced.name, unit: priced.unit, cost: priced.cost } };
  const reference = catalog[ref.rentalCode];
  return reference ? { material: own[0], reference } : null;
}

export const customRental = (name: string, cost: number): RentalReference =>
  ({ name: `Alquiler de ${name} (por día)`, unit: 'u', cost });

interface PlanInput {
  name: string;
  unit: 'día' | 'mes';
  quantity: number;
  reference: RentalReference;
  material?: Material;
  organizationId: string;
  items: BudgetItem[];
  tasks: Task[];
  yieldsIndex: Record<string, TaskYield[]>;
  materials: Record<string, Material>;
  newId: () => string;
}

export type AddPlan =
  | { kind: 'increase'; itemId: string; quantity: number }
  | { kind: 'item'; taskId: string }
  | { kind: 'task'; task: Task; taskYield: TaskYield; newMaterial?: Material; price?: { id: string; cost: number } };

/** Qué hay que guardar para sumar la máquina: más cantidad, un ítem con una tarea que ya existe, o todo nuevo. */
export function planAdd(p: PlanInput): AddPlan {
  const name = PREFIX + p.name;
  const same = p.tasks.filter(t => {
    if (t.name !== name || t.category !== EQUIPMENT_RUBRO || t.unit !== p.unit) return false;
    const ys = p.yieldsIndex[t.id] ?? [];
    const mat = p.materials[ys[0]?.materialId ?? ''];
    return ys.length === 1 && ys[0].quantity === 1 && !!mat && mat.name === p.reference.name && mat.cost === p.reference.cost;
  });
  const inBudget = p.items.find(i => same.some(t => t.id === i.taskId));
  if (inBudget) return { kind: 'increase', itemId: inBudget.id, quantity: inBudget.quantity + p.quantity };
  if (same.length > 0) return { kind: 'item', taskId: same[0].id };

  const newMaterial: Material | undefined = p.material ? undefined
    : { id: p.newId(), organizationId: p.organizationId, name: p.reference.name, unit: p.reference.unit, cost: p.reference.cost, family: 'MATERIAL' };
  const task: Task = {
    id: p.newId(), organizationId: p.organizationId, name, unit: p.unit, category: EQUIPMENT_RUBRO, laborCost: 0, dailyYield: 1,
  };
  return {
    kind: 'task', task, newMaterial,
    taskYield: { taskId: task.id, materialId: (p.material ?? newMaterial!).id, quantity: 1 },
    price: p.material && p.material.cost !== p.reference.cost ? { id: p.material.id, cost: p.reference.cost } : undefined,
  };
}
