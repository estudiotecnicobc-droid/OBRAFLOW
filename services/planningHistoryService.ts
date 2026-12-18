// ---------------------------------------------------------------------------
// planningHistoryService — línea base fija, registro de avance y certificados
// (migración 20261214100000). Las tablas son de solo lectura para el cliente:
// toda escritura pasa por las funciones del servidor.
// ---------------------------------------------------------------------------
import { supabase } from './supabaseClient';
import type { BaselineItemPayload } from './baselineBuilder';

export interface Baseline {
  id: string;
  projectId: string;
  number: number;
  name: string;
  createdAt: string;
  totalCost: number;
  scheduleStart: string;
  scheduleEnd: string;
  engineVersion: string;
  /** Revisión del plan de tareas que se fotografió; null en una línea base por ítem. */
  planRevision: number | null;
  /** Coeficiente de pase K con que se certifica (precio de venta / costo directo). 1 en las líneas base anteriores. */
  priceFactor: number;
}

export interface BaselineItem {
  id: string;
  baselineId: string;
  sourceBudgetItemId: string;
  taskId: string | null;
  rubro: string | null;
  description: string;
  unit: string | null;
  quantity: number;
  unitCost: number;
  totalCost: number;
  /** null en los ítems fuera del plan (costo sin tiempo) de una línea base de tareas. */
  startDate: string | null;
  endDate: string | null;
  durationDays: number | null;
  sortOrder: number;
  scheduleStatus: 'planned' | 'excluded';
}

export interface BaselineTask {
  sourceTaskId: string;
  name: string;
  kind: 'work' | 'wait' | 'milestone';
  rubro: string | null;
  sortOrder: number;
  startDate: string;
  endDate: string;
  durationDays: number;
  calendar: 'working' | 'calendar';
}

export interface BaselineAllocation {
  sourceTaskId: string;
  sourceBudgetItemId: string;
  costWeight: number;
}

export interface TaskProgressEntry {
  id: string;
  taskId: string;
  taskName: string | null;
  measuredOn: string;
  recordedAt: string;
  method: 'percent' | 'quantity';
  quantityDone: number | null;
  workQuantity: number | null;
  cumulativePercent: number;
  supersedesEntryId: string | null;
  correctionReason: string | null;
  note: string | null;
}

export interface ProgressEntry {
  id: string;
  budgetItemId: string;
  measuredOn: string;
  recordedAt: string;
  method: 'percent' | 'quantity';
  quantityDone: number | null;
  budgetQuantity: number | null;
  cumulativePercent: number;
  supersedesEntryId: string | null;
  correctionReason: string | null;
  note: string | null;
}

export type CertificateStatus = 'issued' | 'approved' | 'voided';

export interface CertificateLine {
  baselineItemId: string | null;
  sourceBudgetItemId: string;
  isAdditional: boolean;
  rubro: string | null;
  description: string;
  unit: string | null;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  previousPercent: number;
  cumulativePercent: number;
  periodPercent: number;
  previousAmount: number;
  cumulativeAmount: number;
  periodAmount: number;
  sortOrder: number;
}

export interface Certificate {
  id: string;
  projectId: string;
  number: number;
  periodStart: string;
  periodEnd: string;
  status: CertificateStatus;
  /** Línea base con cuyos precios se certificó. */
  baselineId: string;
  contractTotal: number;
  additionalTotal: number;
  previousAmount: number;
  cumulativeAmount: number;
  periodAmount: number;
  issuedAt: string;
  approvedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
}

/** La migración todavía no está aplicada en esta base. */
export class PlanningHistoryUnavailable extends Error {}

const n = (v: unknown) => (v == null ? 0 : Number(v));

function fail(error: { code?: string; message: string } | null): never | void {
  if (!error) return;
  if (error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || error.code === '42883') {
    throw new PlanningHistoryUnavailable(error.message);
  }
  throw new Error(error.message);
}

const baselineFromRow = (r: any): Baseline => ({
  id: r.id, projectId: r.project_id, number: r.number, name: r.name, createdAt: r.created_at,
  totalCost: n(r.total_cost), scheduleStart: r.schedule_start, scheduleEnd: r.schedule_end, engineVersion: r.engine_version,
  planRevision: r.plan_revision ?? null,
  priceFactor: typeof r.schedule_params?.price_factor === 'number' && r.schedule_params.price_factor > 0 ? r.schedule_params.price_factor : 1,
});

const baselineItemFromRow = (r: any): BaselineItem => ({
  id: r.id, baselineId: r.baseline_id, sourceBudgetItemId: r.source_budget_item_id, taskId: r.task_id, rubro: r.rubro,
  description: r.description, unit: r.unit, quantity: n(r.quantity), unitCost: n(r.unit_cost), totalCost: n(r.total_cost),
  startDate: r.start_date ?? null, endDate: r.end_date ?? null, durationDays: r.duration_days ?? null, sortOrder: r.sort_order,
  scheduleStatus: r.schedule_status === 'excluded' ? 'excluded' : 'planned',
});

const baselineTaskFromRow = (r: any): BaselineTask => ({
  sourceTaskId: r.source_task_id, name: r.name, kind: r.kind, rubro: r.rubro, sortOrder: r.sort_order,
  startDate: r.start_date, endDate: r.end_date, durationDays: r.duration_days, calendar: r.calendar,
});

const taskEntryFromRow = (r: any): TaskProgressEntry => ({
  id: r.id, taskId: r.task_id, taskName: r.task_name, measuredOn: r.measured_on, recordedAt: r.recorded_at, method: r.method,
  quantityDone: r.quantity_done == null ? null : n(r.quantity_done),
  workQuantity: r.work_quantity == null ? null : n(r.work_quantity),
  cumulativePercent: n(r.cumulative_percent), supersedesEntryId: r.supersedes_entry_id,
  correctionReason: r.correction_reason, note: r.note,
});

const entryFromRow = (r: any): ProgressEntry => ({
  id: r.id, budgetItemId: r.budget_item_id, measuredOn: r.measured_on, recordedAt: r.recorded_at, method: r.method,
  quantityDone: r.quantity_done == null ? null : n(r.quantity_done),
  budgetQuantity: r.budget_quantity == null ? null : n(r.budget_quantity),
  cumulativePercent: n(r.cumulative_percent), supersedesEntryId: r.supersedes_entry_id,
  correctionReason: r.correction_reason, note: r.note,
});

const certificateFromRow = (r: any): Certificate => ({
  id: r.id, projectId: r.project_id, number: r.number, periodStart: r.period_start, periodEnd: r.period_end, status: r.status,
  baselineId: r.baseline_id,
  contractTotal: n(r.contract_total), additionalTotal: n(r.additional_total), previousAmount: n(r.previous_amount),
  cumulativeAmount: n(r.cumulative_amount), periodAmount: n(r.period_amount), issuedAt: r.issued_at,
  approvedAt: r.approved_at, voidedAt: r.voided_at, voidReason: r.void_reason,
});

export const lineFromRow = (r: any): CertificateLine => ({
  baselineItemId: r.baseline_item_id, sourceBudgetItemId: r.source_budget_item_id, isAdditional: !!r.is_additional,
  rubro: r.rubro, description: r.description, unit: r.unit, quantity: n(r.quantity), unitPrice: n(r.unit_price),
  totalAmount: n(r.total_amount), previousPercent: n(r.previous_percent), cumulativePercent: n(r.cumulative_percent),
  periodPercent: r.period_percent == null ? n(r.cumulative_percent) - n(r.previous_percent) : n(r.period_percent),
  previousAmount: n(r.previous_amount), cumulativeAmount: n(r.cumulative_amount),
  periodAmount: r.period_amount == null ? n(r.cumulative_amount) - n(r.previous_amount) : n(r.period_amount),
  sortOrder: r.sort_order,
});

export const planningHistoryService = {
  async listBaselines(projectId: string): Promise<Baseline[]> {
    const { data, error } = await supabase.from('project_baselines').select('*').eq('project_id', projectId).order('number', { ascending: false });
    fail(error);
    return (data || []).map(baselineFromRow);
  },

  async listBaselineItems(baselineId: string): Promise<BaselineItem[]> {
    const { data, error } = await supabase.from('project_baseline_items').select('*').eq('baseline_id', baselineId).order('sort_order');
    fail(error);
    return (data || []).map(baselineItemFromRow);
  },

  async createBaseline(params: {
    projectId: string; name: string; engineVersion: string;
    scheduleParams: Record<string, unknown>; dependencies: unknown[]; items: BaselineItemPayload[];
  }): Promise<string> {
    const { data, error } = await supabase.rpc('create_project_baseline', {
      p_project_id: params.projectId, p_name: params.name, p_engine_version: params.engineVersion,
      p_schedule_params: params.scheduleParams, p_dependencies: params.dependencies, p_items: params.items,
    });
    fail(error);
    return data as string;
  },

  /** Solo cambia el nombre: el resto de la línea base es inmutable. */
  async renameBaseline(baselineId: string, name: string): Promise<void> {
    const { error } = await supabase.rpc('rename_project_baseline', { p_baseline_id: baselineId, p_name: name });
    if (error && (error.code === 'PGRST202' || error.code === '42883')) {
      throw new Error('Para renombrar el plan base falta aplicar una actualización de la base de datos.');
    }
    fail(error);
  },

  async listBaselineTasks(baselineId: string): Promise<BaselineTask[]> {
    const { data, error } = await supabase.from('project_baseline_tasks').select('*').eq('baseline_id', baselineId).order('sort_order');
    fail(error);
    return (data || []).map(baselineTaskFromRow);
  },

  async listBaselineAllocations(baselineId: string): Promise<BaselineAllocation[]> {
    const { data, error } = await supabase.from('project_baseline_allocations')
      .select('source_task_id, source_budget_item_id, cost_weight').eq('baseline_id', baselineId);
    fail(error);
    return (data || []).map((r: any) => ({ sourceTaskId: r.source_task_id, sourceBudgetItemId: r.source_budget_item_id, costWeight: n(r.cost_weight) }));
  },

  /** Línea base de una obra con plan de tareas: fechas por tarea; el servidor copia tareas, asignaciones y vínculos. */
  async createBaselineFromPlan(params: {
    projectId: string; name: string; engineVersion: string; expectedRevision: number;
    scheduleParams: Record<string, unknown>; items: Omit<BaselineItemPayload, 'start_date' | 'end_date' | 'duration_days'>[];
    tasks: { task_id: string; start_date: string; end_date: string; duration_days: number }[];
  }): Promise<string> {
    const { data, error } = await supabase.rpc('create_project_baseline_from_plan', {
      p_project_id: params.projectId, p_name: params.name, p_engine_version: params.engineVersion,
      p_expected_revision: params.expectedRevision, p_schedule_params: params.scheduleParams,
      p_items: params.items, p_tasks: params.tasks,
    });
    fail(error);
    return data as string;
  },

  async listTaskProgressEntries(projectId: string): Promise<TaskProgressEntry[]> {
    const { data, error } = await supabase.from('task_progress_entries').select('*').eq('project_id', projectId)
      .order('measured_on').order('recorded_at');
    fail(error);
    return (data || []).map(taskEntryFromRow);
  },

  /** Avance de una tarea; el servidor deriva el avance de sus ítems (Σ peso × %). */
  async recordTaskProgress(params: {
    taskId: string; measuredOn: string; method: 'percent' | 'quantity'; value: number;
    note?: string; supersedes?: string; reason?: string;
  }): Promise<{ entryId: string; progress: number; itemsSynced: number }> {
    const { data, error } = await supabase.rpc('record_task_progress', {
      p_task_id: params.taskId, p_measured_on: params.measuredOn, p_method: params.method, p_value: params.value,
      p_note: params.note ?? null, p_supersedes: params.supersedes ?? null, p_reason: params.reason ?? null, p_sync_items: true,
    });
    fail(error);
    return { entryId: (data as any).entry_id, progress: n((data as any).cumulative_percent), itemsSynced: n((data as any).items_synced) };
  },

  /** Avance vigente de ítems (budget_items.progress, que actualiza el servidor al medir). */
  async itemProgress(itemIds: string[]): Promise<Map<string, number>> {
    if (itemIds.length === 0) return new Map();
    const { data, error } = await supabase.from('budget_items').select('id, progress').in('id', itemIds);
    fail(error);
    return new Map((data || []).map((r: any) => [r.id, n(r.progress)]));
  },

  async listProgressEntries(projectId: string): Promise<ProgressEntry[]> {
    const { data, error } = await supabase.from('progress_entries').select('*').eq('project_id', projectId)
      .order('measured_on').order('recorded_at');
    fail(error);
    return (data || []).map(entryFromRow);
  },

  async recordProgress(params: {
    budgetItemId: string; measuredOn: string; method: 'percent' | 'quantity'; value: number;
    note?: string; supersedes?: string; reason?: string;
  }): Promise<{ entryId: string; progress: number }> {
    const { data, error } = await supabase.rpc('record_progress', {
      p_budget_item_id: params.budgetItemId, p_measured_on: params.measuredOn, p_method: params.method, p_value: params.value,
      p_note: params.note ?? null, p_supersedes: params.supersedes ?? null, p_reason: params.reason ?? null,
    });
    fail(error);
    return { entryId: (data as any).entry_id, progress: n((data as any).progress) };
  },

  async listCertificates(projectId: string): Promise<Certificate[]> {
    const { data, error } = await supabase.from('project_certificates').select('*').eq('project_id', projectId).order('number');
    fail(error);
    return (data || []).map(certificateFromRow);
  },

  async listCertificateLines(certificateId: string): Promise<CertificateLine[]> {
    const { data, error } = await supabase.from('project_certificate_items').select('*').eq('certificate_id', certificateId).order('sort_order');
    fail(error);
    return (data || []).map(lineFromRow);
  },

  async previewCertificate(projectId: string, periodEnd: string, additionalPrices: Record<string, number>): Promise<CertificateLine[]> {
    const { data, error } = await supabase.rpc('preview_certificate', {
      p_project_id: projectId, p_period_end: periodEnd, p_additional_prices: additionalPrices,
    });
    fail(error);
    return ((data as any[]) || []).map(row => lineFromRow(typeof row === 'object' && row !== null && 'preview_certificate' in row ? row.preview_certificate : row));
  },

  async issueCertificate(params: {
    projectId: string; periodStart: string; periodEnd: string; idempotencyKey: string; additionalPrices: Record<string, number>;
  }): Promise<string> {
    const { data, error } = await supabase.rpc('issue_certificate', {
      p_project_id: params.projectId, p_period_start: params.periodStart, p_period_end: params.periodEnd,
      p_idempotency_key: params.idempotencyKey, p_additional_prices: params.additionalPrices,
    });
    fail(error);
    return data as string;
  },

  async approveCertificate(id: string): Promise<void> {
    const { error } = await supabase.rpc('approve_certificate', { p_certificate_id: id });
    fail(error);
  },

  async voidCertificate(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('void_certificate', { p_certificate_id: id, p_reason: reason });
    fail(error);
  },
};
