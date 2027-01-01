import type { BudgetItem, Material, TaskYield } from '../../../types';
import { CAPITAL_RATE, EQUIPMENT, EquipmentRef, EquipmentUnit, UNIT_DAYS } from './equipmentCatalog';

export type EquipmentSource = 'own' | 'rent' | 'contractor';

const SOURCES: EquipmentSource[] = ['own', 'rent', 'contractor'];

export interface CompanyEquipment {
  equipmentId: string;
  purchasePrice?: number;
  lifeDays?: number;
  ownedSince?: string;
  ownedUntil?: string;
}

export interface ProjectEquipment {
  choices: Record<string, EquipmentSource>;
  chargeWear: boolean;
}

export const DEFAULT_PROJECT_EQUIPMENT: ProjectEquipment = { choices: {}, chargeWear: true };

export interface EquipmentContext {
  company: Record<string, CompanyEquipment>;
  project: ProjectEquipment;
  projectCreatedAt?: string;
}

const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function equipmentOf(materialName: string): { ref: EquipmentRef; unit: EquipmentUnit } | null {
  const name = normalize(materialName);
  for (const ref of EQUIPMENT) {
    const rental = ref.rentals.find(r => name.startsWith(r.material));
    if (rental) return { ref, unit: rental.unit };
  }
  return null;
}

export const isOwned = (c?: CompanyEquipment) => !!c?.ownedSince && !c.ownedUntil;

/** Desgaste por día de uso: amortización, reparaciones e interés. null si falta el precio. */
export function wearPerDay(ref: EquipmentRef, own?: CompanyEquipment): number | null {
  const price = own?.purchasePrice ?? ref.price;
  const life = own?.lifeDays ?? ref.lifeDays;
  if (!price || !life) return null;
  return price * (1 - ref.residual) / life * (1 + ref.repairs) + price * CAPITAL_RATE / (2 * ref.daysPerYear);
}

/**
 * Lo elegido en la obra o, si no se eligió, propio cuando la empresa ya tenía la máquina al crear la obra.
 * Así marcar o desmarcar una máquina no cambia el presupuesto de las obras que ya existen.
 */
export function sourceOf(id: string, ctx: EquipmentContext): EquipmentSource {
  const chosen = ctx.project.choices[id];
  if (chosen) return chosen;
  const c = ctx.company[id];
  if (!c?.ownedSince || !ctx.projectCreatedAt) return 'rent';
  const created = Date.parse(ctx.projectCreatedAt);
  const owned = Date.parse(c.ownedSince) <= created && (!c.ownedUntil || Date.parse(c.ownedUntil) > created);
  return owned ? 'own' : 'rent';
}

/** Costo del insumo de alquiler según quién pone la máquina. Sin precio de compra se mantiene el alquiler. */
function unitCostFor(source: EquipmentSource, rentCost: number, ref: EquipmentRef, unit: EquipmentUnit, ctx: EquipmentContext): number {
  if (source === 'rent') return rentCost;
  if (source === 'contractor') return 0;
  if (!ctx.project.chargeWear) return 0;
  const wear = wearPerDay(ref, ctx.company[ref.id]);
  return wear === null ? rentCost : wear * UNIT_DAYS[unit];
}

export function applyEquipment(materials: Record<string, Material>, ctx: EquipmentContext): Record<string, Material> {
  let next: Record<string, Material> | null = null;
  for (const m of Object.values(materials)) {
    const eq = equipmentOf(m.name);
    if (!eq) continue;
    const source = sourceOf(eq.ref.id, ctx);
    if (source === 'rent') continue;
    next ??= { ...materials };
    next[m.id] = {
      ...m,
      name: source === 'own' ? `${eq.ref.name} (propio)` : `${eq.ref.name} (del contratista)`,
      cost: Number(unitCostFor(source, m.cost || 0, eq.ref, eq.unit, ctx).toFixed(2)),
      notPurchased: true,
    };
  }
  return next ?? materials;
}

export interface EquipmentUse {
  ref: EquipmentRef;
  source: EquipmentSource;
  /** Cantidad por unidad de alquiler, en el orden en que aparecen. */
  amounts: { unit: EquipmentUnit; qty: number }[];
  /** Lo que suma a la obra según quién la pone. */
  costs: Record<EquipmentSource, number>;
  wear: number | null;
}

/** Máquinas que piden las tareas del presupuesto. `materials` son los insumos sin ajustar. */
export function equipmentUse(
  items: Pick<BudgetItem, 'taskId' | 'quantity'>[],
  yieldsIndex: Record<string, TaskYield[]>,
  materials: Record<string, Material>,
  ctx: EquipmentContext,
): EquipmentUse[] {
  const uses = new Map<string, EquipmentUse>();
  for (const item of items) {
    for (const y of yieldsIndex[item.taskId] ?? []) {
      const mat = materials[y.materialId];
      const eq = mat && equipmentOf(mat.name);
      const qty = y.quantity * item.quantity;
      if (!eq || !(qty > 0)) continue;
      const use = uses.get(eq.ref.id) ?? {
        ref: eq.ref, source: sourceOf(eq.ref.id, ctx), amounts: [],
        costs: { own: 0, rent: 0, contractor: 0 }, wear: wearPerDay(eq.ref, ctx.company[eq.ref.id]),
      };
      const amount = use.amounts.find(a => a.unit === eq.unit);
      if (amount) amount.qty += qty; else use.amounts.push({ unit: eq.unit, qty });
      for (const s of SOURCES) use.costs[s] += qty * unitCostFor(s, mat.cost || 0, eq.ref, eq.unit, ctx);
      uses.set(eq.ref.id, use);
    }
  }
  return [...uses.values()].sort((a, b) => b.costs.rent - a.costs.rent);
}

const whole = (n: number) => Math.max(1, Math.ceil(n - 1e-6));

/** «8 cuerpos por un mes»: 4 cuerpos por 2 meses o 8 por uno cuestan lo mismo. */
export const monthlyLabel = (equipmentId: string | null, n: number) =>
  `${n.toLocaleString('es-AR')} ${equipmentId === 'andamio' ? (n === 1 ? 'cuerpo' : 'cuerpos') : (n === 1 ? 'puntal' : 'puntales')} por un mes`;

export function amountLabel(use: EquipmentUse): string {
  return use.amounts.map(({ unit, qty }) => {
    const n = whole(qty);
    if (unit === 'dia') return n === 1 ? '1 día de uso' : `${n.toLocaleString('es-AR')} días de uso`;
    if (unit === 'mes') return monthlyLabel(use.ref.id, n);
    return `${n.toLocaleString('es-AR')} m² por un mes`;
  }).join(' + ');
}
