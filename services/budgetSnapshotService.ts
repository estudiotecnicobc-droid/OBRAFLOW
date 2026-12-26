/**
 * budgetSnapshotService.ts
 * ─────────────────────────
 * Detección de APUs duplicados (migration 017).
 *
 * Las funciones de la migration 018 (snapshot_budget_costs, get_budget_cost_staleness,
 * get_budget_for_calculator, v_budget_snapshot_summary) se retiraron el 16-dic-2026:
 * nunca se aplicaron en producción, y desde el motor de precios (20261102100009)
 * los snapshots de budget_cost_snapshots solo los crea freeze_budget_prices.
 */

import { supabase }                        from './supabaseClient';
import type { DuplicateAPUCodesResult }    from '../types';

/**
 * Detecta APUs con código o nombre duplicado en la organización.
 * Llama a la RPC detect_duplicate_apu_codes (migration 017).
 */
export async function detectDuplicateCodes(
  organizationId: string,
): Promise<DuplicateAPUCodesResult> {
  const { data, error } = await supabase.rpc('detect_duplicate_apu_codes', {
    p_organization_id: organizationId,
  });

  if (error) throw new Error(error.message);
  const r = data as Record<string, unknown>;
  return {
    duplicatesByCode: (r.duplicatesByCode ?? []) as DuplicateAPUCodesResult['duplicatesByCode'],
    duplicatesByName: (r.duplicatesByName ?? []) as DuplicateAPUCodesResult['duplicatesByName'],
    checkedAt:        r.checkedAt as string,
  };
}
