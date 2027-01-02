import { calculateUnitPrice } from '../../../services/calculationService';
import { computeBudgetKSummary, migratePricingConfig } from '../../../store/useBudgetKStore';
import { officialRubro } from '../budgets/rubroMap';
import type { BudgetKSummary, Crew, LaborCategory, Material, Task, TaskCrewYield, TaskLaborYield, TaskToolYield, TaskYield, Tool } from '../../../types';

type Row = Record<string, any>;

export type Aviso = 'sin_cantidad' | 'sin_precio' | 'repetido' | 'insumo_sin_precio' | 'tarea_borrada';
export const AVISOS: Record<Aviso, string> = {
  sin_cantidad: 'Sin cantidad', sin_precio: 'Sin precio', repetido: 'Repetido', insumo_sin_precio: 'Insumo sin precio', tarea_borrada: 'Tarea borrada',
};
export interface ReviewItem {
  id: string; code: string | null; name: string; unit: string; quantity: number; materiales: number; manoObra: number;
  unitario: number; total: number; avisos: Aviso[];
}
export interface ReviewRubro { rubro: string; items: ReviewItem[]; total: number }
export interface ProjectReview {
  name: string; client: string | null; address: string | null; currency: string; surface: number | null;
  rubros: ReviewRubro[]; summary: BudgetKSummary; margenesPorDefecto: boolean; avisos: Record<Aviso, number>;
}

const groupBy = <T,>(rows: T[], key: (r: T) => string): Record<string, T[]> => {
  const out: Record<string, T[]> = {};
  for (const r of rows) (out[key(r)] ??= []).push(r);
  return out;
};
const byId = <T extends { id: string }>(rows: T[]): Record<string, T> => Object.fromEntries(rows.map(r => [r.id, r]));
const n = (v: unknown) => Number(v ?? 0);

/** Arma el presupuesto de una obra ajena con la misma cuenta que el editor (calculateUnitPrice y el cuadro empresario). */
export function buildProjectReview(raw: Row): ProjectReview {
  const p = raw.project as Row;
  const tasks = byId((raw.tasks as Row[]).map(t => ({
    id: t.id, organizationId: '', name: t.name, unit: t.unit, category: t.category ?? undefined, code: t.code ?? undefined,
    laborCost: n(t.labor_cost), dailyYield: n(t.daily_yield), fixedCost: n(t.fixed_cost),
  }) as Task));
  const yields = groupBy((raw.yields as Row[]).map(y => ({ taskId: y.task_id, materialId: y.material_id, quantity: n(y.quantity) }) as TaskYield), y => y.taskId);
  const labor = groupBy((raw.labor_yields as Row[]).map(y => ({ taskId: y.task_id, laborCategoryId: y.labor_category_id, quantity: n(y.quantity) }) as TaskLaborYield), y => y.taskId);
  const toolY = groupBy((raw.tool_yields as Row[]).map(y => ({ taskId: y.task_id, toolId: y.tool_id, hoursPerUnit: n(y.hours_per_unit) }) as TaskToolYield), y => y.taskId);
  const crewY = groupBy((raw.crew_yields as Row[]).map(y => ({ taskId: y.task_id, crewId: y.crew_id, quantity: n(y.quantity) }) as TaskCrewYield), y => y.taskId);
  const materials = byId((raw.materials as Row[]).map(m => ({ id: m.id, organizationId: '', name: m.name, unit: m.unit, cost: n(m.cost) }) as Material));
  const tools = byId((raw.tools as Row[]).map(t => ({ id: t.id, organizationId: '', name: t.name, category: '', costPerHour: n(t.cost_per_hour) }) as Tool));
  const categories = byId((raw.labor_categories as Row[]).map(l => ({
    id: l.id, organizationId: '', role: l.role, basicHourlyRate: n(l.basic_hourly_rate), socialChargesPercent: n(l.social_charges_percent), insurancePercent: n(l.insurance_percent),
  }) as LaborCategory));
  const crews = byId((raw.crews as Row[]).map(c => ({ id: c.id, organizationId: '', name: c.name, composition: c.composition ?? [] }) as Crew));

  const veces: Record<string, number> = {};
  for (const it of raw.items as Row[]) veces[it.task_id] = (veces[it.task_id] ?? 0) + 1;

  const avisos: Record<Aviso, number> = { sin_cantidad: 0, sin_precio: 0, repetido: 0, insumo_sin_precio: 0, tarea_borrada: 0 };
  const rubros = new Map<string, ReviewRubro>();
  for (const it of raw.items as Row[]) {
    const task = tasks[it.task_id];
    const quantity = n(it.quantity);
    const marcas: Aviso[] = [];
    let unitario = 0, materiales = 0, manoObra = 0;
    if (!task) {
      marcas.push('tarea_borrada');
    } else {
      const a = calculateUnitPrice(task, yields, materials, toolY, tools, crewY, crews, categories, 9, labor);
      unitario = a.totalUnitCost;
      materiales = a.materialCost + a.toolCost + a.fixedCost;
      manoObra = a.laborCost;
      if (unitario <= 0) marcas.push('sin_precio');
      else if ((yields[task.id] ?? []).some(y => y.quantity > 0 && !(materials[y.materialId]?.cost > 0))) marcas.push('insumo_sin_precio');
    }
    if (quantity <= 0) marcas.push('sin_cantidad');
    if (veces[it.task_id] > 1) marcas.push('repetido');
    marcas.forEach(m => { avisos[m] += 1; });

    const rubro = task ? officialRubro(task.category, task.name) : 'Sin rubro';
    const total = Math.round(unitario * (Math.round(quantity * 1e4) / 1e4) * 100) / 100;
    const grupo = rubros.get(rubro) ?? { rubro, items: [], total: 0 };
    grupo.items.push({
      id: it.id, code: task?.code ?? null, name: task?.name ?? 'Tarea que ya no existe', unit: task?.unit ?? '',
      quantity, materiales, manoObra, unitario, total, avisos: marcas,
    });
    grupo.total += total;
    rubros.set(rubro, grupo);
  }

  const grupos = [...rubros.values()];
  const config = p.ggd_pct != null
    ? { ggdPct: n(p.ggd_pct), ggiPct: n(p.ggi_pct), profitPct: n(p.profit_pct), taxPct: n(p.tax_pct) }
    : migratePricingConfig(p.pricing ?? undefined);
  return {
    name: p.name, client: p.client || null, address: p.address || null, currency: p.currency ?? 'ARS', surface: p.surface == null ? null : n(p.surface),
    rubros: grupos, summary: computeBudgetKSummary(grupos.reduce((s, g) => s + g.total, 0), config),
    margenesPorDefecto: p.ggd_pct == null, avisos,
  };
}
