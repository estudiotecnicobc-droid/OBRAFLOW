import { describe, expect, it } from 'vitest';
import type { MasterTask } from '../../../../types';
import { makeUnitCost, orgUnitCost } from '../unitCost';

const task = (over: Partial<MasterTask>): MasterTask => ({
  id: 'x', organizationId: 'o', name: 'Muro', unit: 'm2', dailyYield: 8, isActive: true, createdAt: '', updatedAt: '',
  materials: [], labor: [], equipment: [], ...over,
});
const full = task({
  id: 'org', code: 'OF-1',
  materials: [{ id: 'm', materialName: 'Ladrillo', unit: 'u', quantity: 10, wastePercent: 10, lastKnownUnitPrice: 100 }],
  labor: [{ id: 'l', laborCategoryId: 'c', laborCategoryName: 'Oficial', quantity: 1, snapshotHourlyRate: 1000, socialChargesPct: 100 }],
});

describe('costo de referencia por unidad', () => {
  it('suma materiales con desperdicio y mano de obra con cargas según el rendimiento diario', () => {
    expect(orgUnitCost(full)).toBeCloseTo(10 * 1.1 * 100 + 1 * 8 / 8 * 1000 * 2);
  });

  it('si al análisis de la empresa le falta un precio usa el del catálogo con el mismo código', () => {
    const cost = makeUnitCost([task({ id: 'g', code: 'OF-1' })], { g: 5000 });
    const sinTarifa = { ...full, labor: [{ ...full.labor[0], snapshotHourlyRate: undefined }] };
    expect(cost({ kind: 'org', task: full })).toBeCloseTo(3100);
    expect(cost({ kind: 'org', task: sinTarifa })).toBe(5000);
    expect(cost({ kind: 'global', task: task({ id: 'g' }) })).toBe(5000);
    expect(cost({ kind: 'none' })).toBeUndefined();
  });
});
