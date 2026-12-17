/**
 * Prepara las APU que necesita el cómputo («Por dimensiones») antes de enviarlo al presupuesto.
 *
 * Cada tarea del calculador trae `apu` (código del Catálogo ObraFlow). Si la empresa
 * no tiene una APU para esa tarea, se copia la del catálogo general con la misma
 * función que usa «Agregar Nueva Tarea» (clone_master_task_to_org). Así el ítem
 * llega con materiales, mano de obra y rendimiento en lugar de costo 0.
 *
 * La mano de obra de las APU copiadas se vincula por nombre de oficio; si la empresa
 * no tiene ese oficio, se crea con el valor hora de referencia (mismo criterio que
 * useQuickBudgetApply).
 */

import { supabase } from './supabaseClient';
import { masterTasksService } from './masterTasksSupabaseService';
import { laborCategoriesService } from './laborCategoriesService';
import { CHANDIAS_CATALOG } from '../src/features/material-calculator/catalog/chandiasCatalog';
import type { MasterTask, LaborCategory } from '../types';
import type { ChandiasAddedItem } from '../src/features/material-calculator/engine/chandias';

const CATALOG_BY_ID = new Map(CHANDIAS_CATALOG.map(ct => [ct.id, ct]));
const CLONE_CONCURRENCY = 6;

/** Código del Catálogo ObraFlow vinculado a una tarea del calculador, si tiene. */
export function catalogApuCode(taskId: string): string | undefined {
  return CATALOG_BY_ID.get(taskId)?.apu;
}

/** Busca la APU de la empresa para un ítem del cómputo, con los mismos criterios que el envío. */
export function findOrgApuForItem(item: ChandiasAddedItem, masterTasks: MasterTask[]): MasterTask | undefined {
  const nameKey = item.taskNombre.trim().toLowerCase();
  const apu = catalogApuCode(item.taskId);
  return masterTasks.find(mt => mt.sourceMetadata?.catalogTaskId === item.taskId)
    ?? masterTasks.find(mt => mt.code?.trim() === item.taskId)
    ?? (apu ? masterTasks.find(mt => mt.code?.trim() === apu) : undefined)
    ?? masterTasks.find(mt => mt.name.trim().toLowerCase() === nameKey);
}

export interface EnsureCatalogApusResult {
  /** Base maestra de la empresa, recargada si se copió alguna APU. */
  masterTasks: MasterTask[];
  copied: number;
  /** Nombres de tareas cuya APU no se pudo copiar. */
  failed: string[];
}

export async function ensureCatalogApusForComputation(
  items: ChandiasAddedItem[],
  masterTasks: MasterTask[],
  orgId: string,
  skipNames: Set<string>,
): Promise<EnsureCatalogApusResult> {
  const needed = new Map<string, string>(); // código APU → nombre de la tarea
  for (const item of items) {
    if (skipNames.has(item.taskNombre.trim().toLowerCase())) continue;
    if (findOrgApuForItem(item, masterTasks)) continue;
    const apu = catalogApuCode(item.taskId);
    if (apu && !needed.has(apu)) needed.set(apu, item.taskNombre);
  }
  if (needed.size === 0) return { masterTasks, copied: 0, failed: [] };

  const globals = await masterTasksService.listGlobal();
  const globalByCode = new Map(globals.map(g => [g.code?.trim(), g]));
  const failed: string[] = [];
  let copied = 0;
  const entries = [...needed.entries()];
  for (let i = 0; i < entries.length; i += CLONE_CONCURRENCY) {
    await Promise.all(entries.slice(i, i + CLONE_CONCURRENCY).map(async ([code, taskName]) => {
      const g = globalByCode.get(code);
      if (!g) { failed.push(taskName); return; }
      const { error } = await supabase.rpc('clone_master_task_to_org', {
        p_master_task_id: g.id,
        p_organization_id: orgId,
      });
      if (error) failed.push(taskName); else copied++;
    }));
  }
  const fresh = copied > 0 ? await masterTasksService.list(orgId) : masterTasks;
  return { masterTasks: fresh, copied, failed };
}

/**
 * Asegura que la empresa tenga los oficios que usan las APU y devuelve las APU con la
 * mano de obra apuntando a los oficios de la empresa, más el mapa de oficios ampliado.
 */
export async function ensureLaborForMasterTasks(
  masterTasks: MasterTask[],
  laborCategoriesMap: Record<string, LaborCategory>,
  orgId: string,
  addLaborCategory: (lc: LaborCategory) => void,
): Promise<{ masterTasks: MasterTask[]; laborCategoriesMap: Record<string, LaborCategory> }> {
  const laborMap: Record<string, LaborCategory> = { ...laborCategoriesMap };
  const laborByRole = new Map((Object.values(laborMap) as LaborCategory[]).map(c => [c.role.trim().toLowerCase(), c.id]));
  for (const mt of masterTasks) {
    for (const l of mt.labor ?? []) {
      const key = l.laborCategoryName.trim().toLowerCase();
      if (laborMap[l.laborCategoryId] || laborByRole.has(key)) continue;
      const lc: LaborCategory = {
        id: crypto.randomUUID(), organizationId: orgId, role: l.laborCategoryName,
        basicHourlyRate: l.snapshotHourlyRate ?? 0,
        socialChargesPercent: l.socialChargesPct ?? 95, insurancePercent: l.socialChargesPct === 0 ? 0 : 5,
        family: 'MANO DE OBRA',
      };
      try {
        await laborCategoriesService.create(lc);
        addLaborCategory(lc);
        laborMap[lc.id] = lc;
        laborByRole.set(key, lc.id);
      } catch (e) {
        console.error('[ensureLaborForMasterTasks] No se pudo crear la categoría de mano de obra', l.laborCategoryName, e);
      }
    }
  }
  const remapped = masterTasks.map(mt => ({
    ...mt,
    labor: (mt.labor ?? []).map(l => laborMap[l.laborCategoryId]
      ? l
      : { ...l, laborCategoryId: laborByRole.get(l.laborCategoryName.trim().toLowerCase()) ?? l.laborCategoryId }),
  }));
  return { masterTasks: remapped, laborCategoriesMap: laborMap };
}
