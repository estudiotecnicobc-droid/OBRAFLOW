import { supabase } from './supabaseClient';
import { LinkType, PlanTask, ProjectPlan } from '../types';

// ─── Plan de tareas de la obra ────────────────────────────────────────────────
// Lectura directa (RLS para miembros) y escritura solo por la función
// save_project_plan, que controla la revisión. Si las tablas todavía no existen
// en la base (migración 20261215100000 sin aplicar), la lectura devuelve
// 'unavailable' y la app sigue con el cronograma por ítem.

export type PlanLoad =
  | { status: 'unavailable' }
  | { status: 'empty' }
  | { status: 'ok'; plan: ProjectPlan };

/** El plan cambió en la base desde que se leyó (otra persona lo guardó). */
export class PlanConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlanConflictError';
  }
}

const MISSING_OBJECT_CODES = new Set(['42P01', 'PGRST205', 'PGRST202', '42883']);

function isMissingObject(error: { code?: string } | null): boolean {
  return !!error?.code && MISSING_OBJECT_CODES.has(error.code);
}

const LINK_TYPES = new Set<string>(Object.values(LinkType));

// ─── Mappers ──────────────────────────────────────────────────────────────────

export function taskFromRow(row: Record<string, any>): PlanTask {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    rubro: row.rubro ?? undefined,
    sector: row.sector ?? undefined,
    sortOrder: row.sort_order,
    durationMode: row.duration_mode,
    durationDays: row.duration_days ?? undefined,
    calendar: row.calendar,
    workQuantity: row.work_quantity != null ? Number(row.work_quantity) : undefined,
    workUnit: row.work_unit ?? undefined,
    dailyYield: row.daily_yield != null ? Number(row.daily_yield) : undefined,
    crews: row.crews,
    startNotBefore: row.start_not_before ?? undefined,
    templateKey: row.template_key ?? undefined,
  };
}

export function planFromRows(
  revision: number,
  tasks: Record<string, any>[],
  allocations: Record<string, any>[],
  dependencies: Record<string, any>[],
  exclusions: Record<string, any>[],
): ProjectPlan {
  return {
    revision,
    tasks: tasks.map(taskFromRow).sort((a, b) => a.sortOrder - b.sortOrder),
    allocations: allocations.map(r => ({
      taskId: r.task_id,
      budgetItemId: r.budget_item_id,
      costWeight: Number(r.cost_weight),
      allocatedQuantity: r.allocated_quantity != null ? Number(r.allocated_quantity) : undefined,
    })),
    dependencies: dependencies.map(r => ({
      predecessorId: r.predecessor_id,
      successorId: r.successor_id,
      linkType: (LINK_TYPES.has(r.link_type) ? r.link_type : LinkType.FS) as LinkType,
      lagDays: r.lag_days ?? 0,
    })),
    exclusions: exclusions.map(r => ({ budgetItemId: r.budget_item_id, reason: r.reason ?? undefined })),
  };
}

/** Argumentos de save_project_plan (snake_case). */
export function planToRpcArgs(projectId: string, plan: ProjectPlan) {
  return {
    p_project_id: projectId,
    p_expected_revision: plan.revision,
    p_tasks: plan.tasks.map(t => ({
      id: t.id,
      name: t.name,
      kind: t.kind,
      rubro: t.rubro ?? null,
      sector: t.sector ?? null,
      sort_order: t.sortOrder,
      duration_mode: t.durationMode,
      duration_days: t.durationDays ?? null,
      calendar: t.calendar,
      work_quantity: t.workQuantity ?? null,
      work_unit: t.workUnit ?? null,
      daily_yield: t.dailyYield ?? null,
      crews: t.crews,
      start_not_before: t.startNotBefore ?? null,
      template_key: t.templateKey ?? null,
    })),
    p_allocations: plan.allocations.map(a => ({
      task_id: a.taskId,
      budget_item_id: a.budgetItemId,
      cost_weight: a.costWeight,
      allocated_quantity: a.allocatedQuantity ?? null,
    })),
    p_dependencies: plan.dependencies.map(d => ({
      predecessor_id: d.predecessorId,
      successor_id: d.successorId,
      link_type: d.linkType,
      lag_days: d.lagDays,
    })),
    p_exclusions: plan.exclusions.map(e => ({ budget_item_id: e.budgetItemId, reason: e.reason ?? null })),
  };
}

// ─── Acceso a Supabase ────────────────────────────────────────────────────────

export const projectPlanService = {
  async fetch(projectId: string): Promise<PlanLoad> {
    const head = await supabase.from('project_plans').select('revision').eq('project_id', projectId).maybeSingle();
    if (isMissingObject(head.error)) return { status: 'unavailable' };
    if (head.error) throw head.error;
    if (!head.data) return { status: 'empty' };

    const [tasks, allocations, dependencies, exclusions] = await Promise.all([
      supabase.from('project_tasks').select('*').eq('project_id', projectId),
      supabase.from('project_task_allocations').select('task_id, budget_item_id, cost_weight, allocated_quantity').eq('project_id', projectId),
      supabase.from('project_task_dependencies').select('predecessor_id, successor_id, link_type, lag_days').eq('project_id', projectId),
      supabase.from('project_plan_exclusions').select('budget_item_id, reason').eq('project_id', projectId),
    ]);
    for (const r of [tasks, allocations, dependencies, exclusions]) {
      if (r.error) throw r.error;
    }
    return {
      status: 'ok',
      plan: planFromRows(head.data.revision, tasks.data ?? [], allocations.data ?? [], dependencies.data ?? [], exclusions.data ?? []),
    };
  },

  /** Guarda el plan entero y devuelve la revisión nueva. */
  async save(projectId: string, plan: ProjectPlan): Promise<number> {
    const { data, error } = await supabase.rpc('save_project_plan', planToRpcArgs(projectId, plan));
    if (error) {
      if (error.code === '40001') throw new PlanConflictError(error.message);
      throw error;
    }
    return data as number;
  },
};
