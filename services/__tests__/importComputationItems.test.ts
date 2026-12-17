import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabaseClient', () => ({ supabase: {} }));
import { buildComputationImportPayloads } from '../importComputationItems';
import { findOrgApuForItem } from '../catalogApuForComputation';
import type { MasterTask } from '../../types';
import type { ChandiasAddedItem } from '../../src/features/material-calculator/engine/chandias';

const item = (taskId: string, taskNombre: string, quantity: number, unidad = 'm3'): ChandiasAddedItem =>
  ({ itemId: `i-${taskId}-${quantity}`, taskId, taskNombre, quantity, unidad, description: '', materials: [] } as unknown as ChandiasAddedItem);

// APU de la empresa copiada del Catálogo ObraFlow: conserva el código OF-… y su nombre propio.
const zanjaApu: MasterTask = {
  id: 'mt-zanja', organizationId: 'org', code: 'OF-EXC-001', name: 'Excavación de zanja', unit: 'm³',
  category: 'Movimiento de suelos', dailyYield: 2.5, isActive: true,
  materials: [], labor: [{ id: 'l1', laborCategoryId: 'ayudante', laborCategoryName: 'Ayudante', quantity: 3.2 }],
  equipment: [], createdAt: '', updatedAt: '',
} as MasterTask;

const labor = { ayudante: { id: 'ayudante', organizationId: 'org', role: 'Ayudante', basicHourlyRate: 5000 } } as any;

describe('buildComputationImportPayloads', () => {
  it('vincula la tarea del calculador con la APU copiada del Catálogo ObraFlow por su código', () => {
    const res = buildComputationImportPayloads(
      [item('EXC-002', 'Excavación de zanjas para fundaciones', 9.6)],
      [zanjaApu], 'org', 'p1', labor, {}, [], new Set(),
    );
    expect(res.noAPUPayloads).toHaveLength(0);
    expect(res.payloads).toHaveLength(1);
    const p = res.payloads[0];
    expect(p.task.dailyYield).toBe(2.5);
    expect(p.laborYields).toHaveLength(1);
    // Conserva el nombre del cómputo para que un nuevo envío actualice en vez de duplicar.
    expect(p.task.name).toBe('Excavación de zanjas para fundaciones');
    expect(p.budgetItem.quantity).toBe(9.6);
  });

  it('no redondea a 1 una cantidad menor a 1', () => {
    const withApu = buildComputationImportPayloads(
      [item('EXC-002', 'Excavación de zanjas para fundaciones', 0.35)],
      [zanjaApu], 'org', 'p1', labor, {}, [], new Set(),
    );
    expect(withApu.payloads[0].budgetItem.quantity).toBe(0.35);
    const withoutApu = buildComputationImportPayloads(
      [item('EXC-004', 'Nivelación y emparejamiento de terreno', 0.35, 'm2')],
      [], 'org', 'p1', labor, {}, [], new Set(),
    );
    expect(withoutApu.noAPUPayloads[0].budgetItem.quantity).toBe(0.35);
  });

  it('una tarea sin APU en el catálogo sigue entrando sin precio (y se informa)', () => {
    const res = buildComputationImportPayloads(
      [item('EXC-004', 'Nivelación y emparejamiento de terreno', 72, 'm2')],
      [zanjaApu], 'org', 'p1', labor, {}, [], new Set(),
    );
    expect(res.payloads).toHaveLength(0);
    expect(res.noAPUPayloads).toHaveLength(1);
  });
});

describe('findOrgApuForItem', () => {
  it('encuentra la APU por el código del Catálogo ObraFlow de la tarea', () => {
    expect(findOrgApuForItem(item('EXC-002', 'Excavación de zanjas para fundaciones', 1), [zanjaApu])?.id).toBe('mt-zanja');
    expect(findOrgApuForItem(item('EXC-004', 'Nivelación y emparejamiento de terreno', 1), [zanjaApu])).toBeUndefined();
  });
});
