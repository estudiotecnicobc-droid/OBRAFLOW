import { supabase } from '../../../services/supabaseClient';
import { CompanyEquipment, ProjectEquipment } from './equipmentCost';

export interface EquipmentData {
  company: Record<string, CompanyEquipment>;
  projects: Record<string, ProjectEquipment>;
}

/** Tablas inexistentes: la migración 20261230120000 todavía no está aplicada. */
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);
const PAGE = 1000;

async function listAll(table: string, organizationId: string, orderBy: string): Promise<Record<string, any>[]> {
  const rows: Record<string, any>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*')
      .eq('organization_id', organizationId).order(orderBy).range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

export interface RentalReference { name: string; unit: string; cost: number }

export const equipmentService = {
  /** Alquileres del Catálogo ObraFlow, por código. */
  async listRentals(codes: string[]): Promise<Record<string, RentalReference>> {
    const { data, error } = await supabase.from('resources').select('code, name, unit, base_cost')
      .is('organization_id', null).eq('is_active', true).in('code', codes);
    if (error) throw error;
    return Object.fromEntries((data ?? []).map(r => [r.code, { name: r.name, unit: r.unit, cost: Number(r.base_cost) }]));
  },


  /** null si la base todavía no tiene las tablas de máquinas. */
  async load(organizationId: string): Promise<EquipmentData | null> {
    try {
      const [company, projects] = await Promise.all([
        listAll('company_equipment', organizationId, 'equipment_id'),
        listAll('project_equipment', organizationId, 'project_id'),
      ]);
      return {
        company: Object.fromEntries(company.map(r => [r.equipment_id, {
          equipmentId: r.equipment_id,
          purchasePrice: r.purchase_price == null ? undefined : Number(r.purchase_price),
          lifeDays: r.life_days ?? undefined,
          ownedSince: r.owned_since ?? undefined,
          ownedUntil: r.owned_until ?? undefined,
        }])),
        projects: Object.fromEntries(projects.map(r => [r.project_id, { choices: r.choices ?? {}, chargeWear: r.charge_wear }])),
      };
    } catch (e) {
      if (MISSING_TABLE_CODES.has((e as { code?: string })?.code ?? '')) return null;
      throw e;
    }
  },

  async saveCompany(organizationId: string, e: CompanyEquipment): Promise<void> {
    const { error } = await supabase.from('company_equipment').upsert({
      organization_id: organizationId,
      equipment_id: e.equipmentId,
      purchase_price: e.purchasePrice ?? null,
      life_days: e.lifeDays ?? null,
      owned_since: e.ownedSince ?? null,
      owned_until: e.ownedUntil ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'organization_id,equipment_id' });
    if (error) throw new Error(error.message);
  },

  async saveProject(organizationId: string, projectId: string, p: ProjectEquipment): Promise<void> {
    const { error } = await supabase.from('project_equipment').upsert({
      organization_id: organizationId,
      project_id: projectId,
      choices: p.choices,
      charge_wear: p.chargeWear,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'project_id' });
    if (error) throw new Error(error.message);
  },
};
