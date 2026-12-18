// Contrato cliente ↔ base: los argumentos que arma la app para save_project_plan y
// create_project_baseline_from_plan quedan en un archivo que el job «Aislamiento RLS»
// manda a las funciones reales (supabase/tests/planificacion/30_contrato_cliente.sql).
// Si cambia la forma de los datos, este test falla: regenerar con UPDATE_FIXTURES=1.
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

vi.mock('../supabaseClient', () => ({ supabase: {} }));

import { planFromBudget, PlanSourceItem, schedulePlan } from '../taskPlan';
import { addLooseTask, excludeItem, splitTask } from '../taskPlanEdit';
import { SPLIT_TEMPLATES } from '../planTemplates';
import { planToRpcArgs } from '../projectPlanService';
import { buildBaselineItems, buildPlanBaselineTasks, planBaselineItems } from '../baselineBuilder';
import { LinkType } from '../../types';

const FIXTURE = resolve(__dirname, '../../supabase/tests/planificacion/fixtures/contrato_cliente.json');
const u = (n: string) => `00000000-0000-0000-0000-${n.padStart(12, '0')}`;
const PROJECT = u('2c2');
const ITEMS: PlanSourceItem[] = [
  { id: u('9c1'), name: 'Losa de H°A°', rubro: '05 ESTRUCTURA', quantity: 10, unit: 'm3', dailyYield: 2 },
  { id: u('9c2'), name: 'Revoque grueso', rubro: '08 REVOQUES', quantity: 300, unit: 'm2', dailyYield: 20 },
  { id: u('9c3'), name: 'Seguro de obra', rubro: '01 PRELIMINARES', quantity: 1, unit: 'gl' },
];
const APU = [u('7a1'), u('7a2'), u('7a3')];
const UNIT_COST = [100000, 2000, 80000];

function build() {
  let n = 0;
  const newId = () => u(`c0${String(++n).padStart(2, '0')}`);
  let plan = planFromBudget(ITEMS, [{ id: 'd', fromTaskId: ITEMS[0].id, toTaskId: ITEMS[1].id, type: LinkType.FS, lag: 0 }], newId);
  const losa = plan.allocations.find(a => a.budgetItemId === ITEMS[0].id)!.taskId;
  plan = splitTask(plan, losa, SPLIT_TEMPLATES.find(t => t.key === 'hormigon')!.build({ name: 'Losa', durationDays: 5 }), newId, 'hormigon');
  const rev = plan.allocations.find(a => a.budgetItemId === ITEMS[1].id)!.taskId;
  plan = splitTask(plan, rev, SPLIT_TEMPLATES.find(t => t.key === 'sectores')!.build({ name: 'Revoque', durationDays: 15, sectors: 2 }), newId, 'sectores');
  plan = excludeItem(plan, ITEMS[2].id, 'Costo sin tiempo');
  plan = addLooseTask(plan, { kind: 'milestone', name: 'Inspección final', durationDays: 0, calendar: 'working', afterTaskId: plan.tasks[plan.tasks.length - 1].id }, newId);

  const schedule = schedulePlan(plan, '2026-03-02', [1, 2, 3, 4, 5], []);
  const items = buildBaselineItems({
    items: ITEMS.map((i, k) => ({ id: i.id, taskId: APU[k], quantity: i.quantity })),
    schedule: [],
    costs: ITEMS.map((i, k) => ({ id: i.id, taskName: i.name, category: i.rubro!, unit: i.unit!, unitCost: UNIT_COST[k] })),
    tasks: [],
    projectStart: '2026-03-02',
  });
  return {
    project_id: PROJECT,
    plan: planToRpcArgs(PROJECT, plan),
    baseline_items: planBaselineItems(items),
    baseline_tasks: buildPlanBaselineTasks(plan.tasks, schedule),
    // Para el control de avance: la primera parte de la losa (encofrado, 25 % del costo).
    first_task_id: plan.tasks.find(t => t.name === 'Losa — encofrado')!.id,
  };
}

describe('contrato con las funciones del plan', () => {
  it('los argumentos coinciden con el archivo que prueba la base', () => {
    const payload = build();
    if (process.env.UPDATE_FIXTURES || !existsSync(FIXTURE)) writeFileSync(FIXTURE, JSON.stringify(payload, null, 2) + '\n');
    expect(payload).toEqual(JSON.parse(readFileSync(FIXTURE, 'utf-8')));
  });

  it('el plan tiene lo que las funciones esperan', () => {
    const { plan, baseline_tasks } = build();
    expect(plan.p_tasks.map(t => t.kind)).toEqual(['work', 'work', 'work', 'wait', 'work', 'work', 'work', 'milestone']);
    expect(plan.p_exclusions).toEqual([{ budget_item_id: u('9c3'), reason: 'Costo sin tiempo' }]);
    expect(baseline_tasks.find(t => t.duration_days === 0)!.start_date).toBe(baseline_tasks.find(t => t.duration_days === 0)!.end_date);
  });
});
