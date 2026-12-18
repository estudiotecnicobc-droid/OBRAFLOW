import { describe, it, expect } from 'vitest';
import { baseName, findSameWork, sameWork } from '../taskFamilies';
import { analyzeBudgetHealth, findEquivalentItems, type HealthRow } from '../../../../utils/budgetHealth';

describe('Tareas equivalentes (QA obra 5)', () => {
  it('ignora lo que va entre paréntesis', () => {
    expect(baseName('Limpieza final de obra (global)')).toBe('limpieza final de obra');
  });

  it('la limpieza final global y la por m² son la misma tarea', () => {
    expect(sameWork({ name: 'Limpieza final de obra (global)', code: 'OF-AUX-003' }, { name: 'Limpieza final de obra', code: 'OF-AUX-002' })).toBeTruthy();
  });

  it('«Pintura látex» ya trae el látex de paredes, el de cielorraso y el fijador', () => {
    const latex = { name: 'Pintura látex', code: 'OF-PIN-004' };
    expect(sameWork(latex, { name: 'Látex interior en paredes', code: 'OF-PIN-009' })).toBe('látex en paredes interiores');
    expect(sameWork(latex, { name: 'Látex para cielorrasos', code: 'OF-PIN-010' })).toBe('látex en cielorrasos');
    expect(sameWork(latex, { name: 'Fijador sellador', code: 'OF-PIN-008' })).toBe('fijador antes del látex');
  });

  it('paredes y cielorraso, o fijador y látex, no son el mismo trabajo', () => {
    expect(sameWork({ name: 'Látex interior en paredes', code: 'OF-PIN-009' }, { name: 'Látex para cielorrasos', code: 'OF-PIN-010' })).toBeUndefined();
    expect(sameWork({ name: 'Fijador sellador', code: 'OF-PIN-008' }, { name: 'Látex interior en paredes', code: 'OF-PIN-009' })).toBeUndefined();
    expect(sameWork({ name: 'Lijado y limpieza de paredes', code: 'OF-PIN-005' }, { name: 'Limpieza final de obra', code: 'OF-AUX-002' })).toBeUndefined();
  });

  it('encuentra en el presupuesto el ítem que ya hace el trabajo', () => {
    const hit = findSameWork({ name: 'Limpieza final de obra', code: 'OF-AUX-002' }, [
      { name: 'Pared divisoria', code: 'OF-DUR-004' }, { name: 'Limpieza final de obra (global)', code: 'OF-AUX-003' },
    ]);
    expect(hit?.match.name).toBe('Limpieza final de obra (global)');
  });
});

describe('Salud del presupuesto · ítems equivalentes', () => {
  const row = (itemId: string, name: string, code: string, taskId = itemId): HealthRow => ({
    itemId, taskId, name, code, unit: 'm2', quantity: 10, unitCost: 100, total: 1000, apuHasMissing: false,
  });

  it('marca las dos limpiezas finales y la pintura doble de QA · 5', () => {
    const rows = [
      row('a', 'Pintura látex', 'OF-PIN-004'),
      row('b', 'Limpieza final de obra (global)', 'OF-AUX-003'),
      row('c', 'Látex interior en paredes', 'OF-PIN-009'),
      row('d', 'Látex para cielorrasos', 'OF-PIN-010'),
      row('e', 'Limpieza final de obra', 'OF-AUX-002'),
      row('f', 'Tratamiento de fisuras', 'OF-PIN-006'),
    ];
    expect([...findEquivalentItems(rows)].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    const issue = analyzeBudgetHealth(rows, {}).find(i => i.id === 'equivalente');
    expect(issue?.itemIds).toHaveLength(5);
    expect(issue?.title).toMatch(/mismo trabajo/);
  });

  it('la misma tarea repetida la sigue marcando «repetida», no «equivalente»', () => {
    const rows = [row('a', 'Pintura látex', 'OF-PIN-004', 't1'), row('b', 'Pintura látex', 'OF-PIN-004', 't1')];
    expect(findEquivalentItems(rows).size).toBe(0);
  });
});
