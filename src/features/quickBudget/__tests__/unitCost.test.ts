import { describe, expect, it } from 'vitest';
import type { LaborCategory, MasterTask } from '../../../../types';
import { makeHourlyCost, makeUnitCost, orgUnitCost } from '../unitCost';

const task = (over: Partial<MasterTask>): MasterTask => ({
  id: 'x', organizationId: 'o', name: 'Muro', unit: 'm2', dailyYield: 8, isActive: true, createdAt: '', updatedAt: '',
  materials: [], labor: [], equipment: [], ...over,
});
const full = task({
  id: 'org', code: 'OF-1',
  materials: [{ id: 'm', materialName: 'Ladrillo', unit: 'u', quantity: 10, wastePercent: 10, lastKnownUnitPrice: 100 }],
  labor: [{ id: 'l', laborCategoryId: 'c', laborCategoryName: 'Oficial', quantity: 1, snapshotHourlyRate: 1000, socialChargesPct: 100 }],
});

const oficial: LaborCategory = { id: 'c1', organizationId: 'o', role: ' oficial ', basicHourlyRate: 2000, socialChargesPercent: 110, insurancePercent: 10 };
const global = task({ id: 'g', code: 'OF-1', dailyYield: 9 });
const costs = { g: { other: 5000, labor: [{ role: 'Oficial', quantity: 2, hourlyRate: 1000, socialChargesPct: 95 }] } };

describe('costo de referencia por unidad', () => {
  it('suma materiales con desperdicio y mano de obra con la jornada de 9 h de los análisis', () => {
    expect(orgUnitCost(full, makeHourlyCost([]))).toBeCloseTo(10 * 1.1 * 100 + 9 / 8 * 1000 * 2.05);
  });

  it('usa el valor hora del oficio de la empresa y, si no lo tiene, el que se le va a crear', () => {
    const cost = (own: LaborCategory[]) => makeUnitCost([global], costs, own)({ kind: 'global', task: global });
    expect(cost([oficial])).toBeCloseTo(5000 + 2 * 2000 * 2.2);
    expect(cost([])).toBeCloseTo(5000 + 2 * 1000 * 2);
    expect(makeHourlyCost([])('Pintor', 11000, 0)).toBe(11000);
  });

  it('si al análisis de la empresa le falta un precio usa el del catálogo con el mismo código', () => {
    const cost = makeUnitCost([global], costs, []);
    const sinTarifa = { ...full, labor: [{ ...full.labor[0], snapshotHourlyRate: undefined }] };
    expect(cost({ kind: 'org', task: full })).toBeCloseTo(1100 + 9 / 8 * 1000 * 2.05);
    expect(cost({ kind: 'org', task: sinTarifa })).toBeCloseTo(9000);
    expect(cost({ kind: 'none' })).toBeUndefined();
  });
});
