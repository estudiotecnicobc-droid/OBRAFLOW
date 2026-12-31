import { describe, expect, it } from 'vitest';
import { calculateUnitPrice } from '../../../../services/calculationService';
import type { Material, Task } from '../../../../types';
import { buildPurchaseList } from '../../reports/reportData';
import { EQUIPMENT } from '../equipmentCatalog';
import { amountLabel, applyEquipment, EquipmentContext, equipmentOf, equipmentUse, sourceOf, wearPerDay } from '../equipmentCost';

const mat = (id: string, name: string, cost: number, unit = 'u'): Material => ({ id, organizationId: 'o', name, unit, cost });
const materials = {
  vib: mat('vib', 'Alquiler de vibrador de hormigón (por día)', 25000),
  pun: mat('pun', 'Puntal metálico regulable (alquiler mensual)', 9000),
  and: mat('and', 'Alquiler de andamio tubular (por mes)', 3500, 'm²'),
  pul: mat('pul', 'Alquiler de pulidora de pisos (por día)', 50000),
  cem: mat('cem', 'Cemento portland', 300, 'kg'),
};
const yields = {
  t1: [{ taskId: 't1', materialId: 'vib', quantity: 0.15 }, { taskId: 't1', materialId: 'cem', quantity: 300 }, { taskId: 't1', materialId: 'pun', quantity: 2 }],
  t2: [{ taskId: 't2', materialId: 'and', quantity: 1 }, { taskId: 't2', materialId: 'pul', quantity: 0.1 }],
} as any;
const items = [{ id: 'i1', taskId: 't1', quantity: 20 }, { id: 'i2', taskId: 't2', quantity: 50 }] as any;
const ctx = (over: Partial<EquipmentContext> = {}): EquipmentContext =>
  ({ company: {}, project: { choices: {}, chargeWear: true }, projectCreatedAt: '2026-12-10T00:00:00Z', ...over });
const choose = (choices: any, chargeWear = true) => ctx({ project: { choices, chargeWear } });
const wear = (id: string) => wearPerDay(EQUIPMENT.find(e => e.id === id)!)!;

describe('máquinas de la obra', () => {
  it('reconoce los insumos de alquiler y no confunde servicios ni materiales', () => {
    expect(equipmentOf(materials.vib.name)?.ref.id).toBe('vibrador');
    expect(equipmentOf(materials.and.name)).toMatchObject({ unit: 'm2-mes' });
    expect(equipmentOf('Alquiler de andamio tubular (cuerpo por mes)')).toMatchObject({ unit: 'mes' });
    for (const n of ['Volquete 5 m³ (alquiler y disposición)', 'Retroexcavadora con operador (por hora)', 'Baño químico (alquiler mensual con limpieza)', 'Cemento portland']) {
      expect(equipmentOf(n), n).toBeNull();
    }
  });

  it('desgaste por día = amortización con reparaciones + interés', () => {
    expect(wear('hormigonera')).toBeCloseTo(1486.45, 1);
    expect(wear('martillo')).toBeCloseTo(1825.03, 1);
    const pulidora = EQUIPMENT.find(e => e.id === 'pulidora')!;
    expect(wearPerDay(pulidora)).toBeNull();
    expect(wearPerDay(pulidora, { equipmentId: 'pulidora', purchasePrice: 2500000 })).toBeGreaterThan(0);
  });

  it('sin elegir nada el presupuesto queda igual', () => {
    expect(applyEquipment(materials, ctx())).toBe(materials);
    expect(equipmentUse(items, yields, materials, ctx()).every(u => u.source === 'rent' && u.cost === u.rentCost)).toBe(true);
  });

  it('propio cobra el desgaste según la unidad; contratista, nada', () => {
    const m = applyEquipment(materials, choose({ vibrador: 'own', puntales: 'own', andamio: 'contractor' }));
    expect(m.vib.cost).toBeCloseTo(wear('vibrador'), 2);
    expect(m.pun.cost).toBeCloseTo(wear('puntales') * 30, 1);
    expect(m.and).toMatchObject({ cost: 0, notPurchased: true });
    expect(m.cem).toBe(materials.cem);
    expect(materials.vib.cost).toBe(25000);
  });

  it('sin cobrar desgaste lo propio queda en cero; sin precio de compra se mantiene el alquiler', () => {
    expect(applyEquipment(materials, choose({ vibrador: 'own', pulidora: 'own' }, false)).vib.cost).toBe(0);
    expect(applyEquipment(materials, choose({ pulidora: 'own' })).pul.cost).toBe(50000);
  });

  it('marcar una máquina en la empresa vale para obras nuevas y no cambia las anteriores', () => {
    const c = (ownedSince: string, ownedUntil?: string) => ctx({ company: { vibrador: { equipmentId: 'vibrador', ownedSince, ownedUntil } } });
    expect(sourceOf('vibrador', c('2026-12-01T00:00:00Z'))).toBe('own');
    expect(sourceOf('vibrador', c('2026-12-20T00:00:00Z'))).toBe('rent');
    expect(sourceOf('vibrador', c('2026-12-01T00:00:00Z', '2026-12-20T00:00:00Z'))).toBe('own');
    expect(sourceOf('vibrador', c('2026-12-01T00:00:00Z', '2026-12-05T00:00:00Z'))).toBe('rent');
    expect(sourceOf('vibrador', { ...c('2026-12-01T00:00:00Z'), project: { choices: { vibrador: 'rent' }, chargeWear: true } })).toBe('rent');
  });

  it('el costo de la pantalla es el que entra en el precio unitario', () => {
    const c = choose({ vibrador: 'own', puntales: 'contractor' });
    const task = { id: 't1', name: 'Viga', unit: 'm³' } as Task;
    const base = calculateUnitPrice(task, yields, materials, {}, {}).totalUnitCost;
    const now = calculateUnitPrice(task, yields, applyEquipment(materials, c), {}, {}).totalUnitCost;
    const uses = equipmentUse([items[0]], yields, materials, c);
    const saved = uses.reduce((s, u) => s + u.rentCost - u.cost, 0);
    expect((base - now) * 20).toBeCloseTo(saved, 0);
  });

  it('dice las cantidades en palabras simples', () => {
    const uses = equipmentUse(items, yields, materials, ctx());
    const label = (id: string) => amountLabel(uses.find(u => u.ref.id === id)!);
    expect(label('vibrador')).toBe('3 días de uso');
    expect(label('puntales')).toBe('40 por un mes');
    expect(label('andamio')).toBe('50 m² por un mes');
  });

  it('lo propio y lo del contratista no va a la lista de compras', () => {
    const src = { items, tasks: [], yieldsIndex: yields, toolYieldsIndex: {}, toolsMap: {}, taskLaborYieldsIndex: {}, laborCategoriesMap: {}, taskCrewYieldsIndex: {}, crewsMap: {} };
    const ids = (materialsMap: any) => buildPurchaseList({ ...src, materialsMap } as any).map(l => l.id).sort();
    expect(ids(materials)).toEqual(['and', 'cem', 'pul', 'pun', 'vib']);
    expect(ids(applyEquipment(materials, choose({ vibrador: 'own', andamio: 'contractor' })))).toEqual(['cem', 'pul', 'pun']);
  });
});
