import { describe, it, expect } from 'vitest';
import { makeSourceResolver } from '../resolveSource';
import type { MasterTask } from '../../../../types';

const mt = (p: Partial<MasterTask>): MasterTask => ({ id: p.code ?? p.name ?? 'x', organizationId: '', name: '', unit: 'gl', category: '', materials: [], labor: [], equipment: [], tags: [], isActive: true, createdAt: '', updatedAt: '', dailyYield: 1, ...p } as MasterTask);

describe('makeSourceResolver', () => {
  const org = [mt({ id: 'org-limp', name: 'Limpieza final de obra', unit: 'm²', code: 'OF-AUX-002' })];
  const glob = [mt({ id: 'g-limp', name: 'Limpieza final de obra (global)', unit: 'gl', code: 'OF-AUX-003' })];
  const resolve = makeSourceResolver(org, glob);

  it('el código de la plantilla gana sobre una tarea de la empresa con el mismo nombre', () => {
    const s = resolve('Limpieza final de obra', 'OF-AUX-003', 'gl');
    expect(s.kind).toBe('global');
    expect(s.kind !== 'none' && s.task.id).toBe('g-limp');
  });

  it('por nombre no toma una tarea con otra unidad', () => {
    expect(resolve('Limpieza final de obra', undefined, 'gl').kind).toBe('none');
  });

  it('por nombre sí toma una tarea con la misma unidad, aunque esté escrita distinto', () => {
    const s = resolve('Limpieza final de obra', undefined, 'm2');
    expect(s.kind).toBe('org');
  });

  it('el código de la empresa sigue ganando sobre el global', () => {
    const r = makeSourceResolver([mt({ id: 'o', name: 'X', code: 'OF-1' })], [mt({ id: 'g', name: 'X', code: 'OF-1' })]);
    const s = r('X', 'OF-1', 'gl');
    expect(s.kind).toBe('org');
  });
});
