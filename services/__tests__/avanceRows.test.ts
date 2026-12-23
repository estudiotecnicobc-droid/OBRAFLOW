import { describe, expect, it } from 'vitest';
import { agruparPorRubro, avanceSinFecha, filasDesdeItems, filasDesdePlan, filtrarFilas, medicionesReemplazadas, ultimaMedicionPor } from '../avanceRows';
import type { ProjectPlan } from '../../types';

const items = [
  { id: 'i1', taskName: 'Excavación de zanja', category: 'Movimiento de suelos', unit: 'm3', quantity: 10, progress: 100 },
  { id: 'i2', taskName: 'Zapata corrida', category: 'Fundaciones', unit: 'm3', quantity: 5, progress: 40 },
  { id: 'i3', taskName: 'Losa', category: 'Estructura', unit: 'm2', quantity: 70, progress: 0 },
  { id: 'i4', taskName: 'Seguro de obra', category: 'Gastos generales', unit: 'gl', quantity: 1, progress: 50 },
];

const e = (id: string, budgetItemId: string, measuredOn: string, pct: number, extra: Partial<{ recordedAt: string; supersedesEntryId: string }> = {}) =>
  ({ id, budgetItemId, measuredOn, recordedAt: extra.recordedAt ?? `${measuredOn}T12:00:00Z`, cumulativePercent: pct, supersedesEntryId: extra.supersedesEntryId ?? null });

describe('ultimaMedicionPor', () => {
  it('toma la más nueva por fecha medida y descarta las corregidas', () => {
    const entries = [e('a', 'i2', '2026-12-01', 20), e('b', 'i2', '2026-12-10', 60), e('c', 'i2', '2026-12-10', 40, { recordedAt: '2026-12-11T10:00:00Z', supersedesEntryId: 'b' })];
    expect(ultimaMedicionPor(entries, x => x.budgetItemId).get('i2')?.id).toBe('c');
  });
});

describe('avanceSinFecha', () => {
  it('detecta % cargados sin historial o distintos del último registro', () => {
    const entries = [e('a', 'i2', '2026-12-10', 40), e('b', 'i4', '2026-12-10', 30)];
    expect(avanceSinFecha(items, entries).map(i => i.id)).toEqual(['i1', 'i4']);
  });
  it('sin avance no avisa', () => {
    expect(avanceSinFecha(items.map(i => ({ ...i, progress: 0 })), [])).toEqual([]);
  });
});

describe('filas', () => {
  it('por ítem con la última medición', () => {
    const f = filasDesdeItems(items, [e('a', 'i2', '2026-12-10', 40)]);
    expect(f[1]).toMatchObject({ tipo: 'item', nombre: 'Zapata corrida', porcentaje: 40, ultimaMedicion: '2026-12-10' });
    expect(f[0].ultimaMedicion).toBeNull();
  });

  const plan: ProjectPlan = {
    revision: 3,
    tasks: [
      { id: 't2', name: 'Hormigonado', kind: 'work', sortOrder: 2, durationMode: 'manual', durationDays: 1, calendar: 'working', crews: 1, workQuantity: 5, workUnit: 'm3' },
      { id: 't1', name: 'Excavación', kind: 'work', sortOrder: 1, durationMode: 'manual', durationDays: 2, calendar: 'working', crews: 1, rubro: 'Movimiento de suelos' },
      { id: 'w', name: 'Curado', kind: 'wait', sortOrder: 3, durationMode: 'manual', durationDays: 7, calendar: 'calendar', crews: 1 },
      { id: 'h', name: 'Fin de fundaciones', kind: 'milestone', sortOrder: 4, durationMode: 'manual', calendar: 'working', crews: 1 },
    ],
    allocations: [
      { taskId: 't1', budgetItemId: 'i1', costWeight: 100 },
      { taskId: 't2', budgetItemId: 'i2', costWeight: 100 },
      { taskId: 't2', budgetItemId: 'i3', costWeight: 100 },
    ],
    dependencies: [],
    exclusions: [{ budgetItemId: 'i4' }],
  };

  it('desde el plan: ordena tareas, salta esperas, marca hitos y suma los ítems fuera del plan', () => {
    const taskEntries = [{ id: 'x', taskId: 't2', measuredOn: '2026-12-12', recordedAt: '2026-12-12T10:00:00Z', cumulativePercent: 50, supersedesEntryId: null }];
    const f = filasDesdePlan(plan, items, taskEntries, []);
    expect(f.map(x => x.id)).toEqual(['t1', 't2', 'h', 'i4']);
    expect(f[1]).toMatchObject({ tipo: 'tarea', porcentaje: 50, ultimaMedicion: '2026-12-12', rubro: 'Fundaciones', itemIds: ['i2', 'i3'], cantidad: 5 });
    expect(f[2].hito).toBe(true);
    expect(f[3]).toMatchObject({ tipo: 'item', rubro: 'Gastos generales · fuera del plan', porcentaje: 50 });
  });

  it('una tarea que es el ítem entero muestra lo medido por ítem antes de guardar el plan', () => {
    const itemEntries = [e('a', 'i1', '2026-12-05', 100), e('b', 'i2', '2026-12-06', 40)];
    const f = filasDesdePlan(plan, items, [], itemEntries);
    expect(f[0]).toMatchObject({ id: 't1', porcentaje: 100, ultimaMedicion: '2026-12-05' });
    // t2 mueve dos ítems: no se puede repartir lo medido por ítem.
    expect(f[1]).toMatchObject({ id: 't2', porcentaje: 0, ultimaMedicion: null });
    // Medida la tarea, manda la tarea.
    const conTarea = filasDesdePlan(plan, items, [{ id: 'x', taskId: 't1', measuredOn: '2026-12-10', recordedAt: '2026-12-10T10:00:00Z', cumulativePercent: 60, supersedesEntryId: null }], itemEntries);
    expect(conTarea[0]).toMatchObject({ porcentaje: 60, ultimaMedicion: '2026-12-10' });
  });

  it('filtros y búsqueda', () => {
    const f = filasDesdeItems(items, []);
    expect(filtrarFilas(f, 'pendientes', '').map(x => x.id)).toEqual(['i3']);
    expect(filtrarFilas(f, 'en_curso', '').map(x => x.id)).toEqual(['i2', 'i4']);
    expect(filtrarFilas(f, 'terminadas', '').map(x => x.id)).toEqual(['i1']);
    expect(filtrarFilas(f, 'todas', 'fundac').map(x => x.id)).toEqual(['i2']);
    expect(agruparPorRubro(f).map(([r]) => r)).toEqual(['Movimiento de suelos', 'Fundaciones', 'Estructura', 'Gastos generales']);
  });
});

describe('sin precio y búsqueda sin acentos', () => {
  const conCosto = [
    { ...items[0], totalCost: 1000 },
    { ...items[1], totalCost: 0 },
    { ...items[2] },
  ];
  it('marca sin precio solo los ítems con costo 0 conocido', () => {
    expect(filasDesdeItems(conCosto, []).map(f => f.sinPrecio)).toEqual([false, true, false]);
  });
  it('una tarea es sin precio si todos sus ítems lo son', () => {
    const plan: ProjectPlan = {
      revision: 1,
      tasks: [
        { id: 't1', name: 'Zapata', kind: 'work', sortOrder: 1 } as ProjectPlan['tasks'][number],
        { id: 't2', name: 'Excavación y zapata', kind: 'work', sortOrder: 2 } as ProjectPlan['tasks'][number],
      ],
      allocations: [
        { taskId: 't1', budgetItemId: 'i2', costWeight: 100 },
        { taskId: 't2', budgetItemId: 'i1', costWeight: 100 },
      ],
      dependencies: [], exclusions: [],
    };
    expect(filasDesdePlan(plan, conCosto, [], []).map(f => f.sinPrecio)).toEqual([true, false]);
  });
  it('«zanja» y «excavacion» encuentran sin importar acentos', () => {
    const filas = filasDesdeItems(items, []);
    expect(filtrarFilas(filas, 'todas', 'excavacion').map(f => f.id)).toEqual(['i1']);
    expect(filtrarFilas(filas, 'todas', 'ZAPATA').map(f => f.id)).toEqual(['i2']);
  });
});

describe('medicionesReemplazadas', () => {
  const m = (id: string, measuredOn: string, recordedAt: string, pct: number, supersedesEntryId: string | null = null) =>
    ({ id, measuredOn, recordedAt, cumulativePercent: pct, supersedesEntryId });
  it('marca la corregida y la reemplazada por otra del mismo día (avance derivado de una tarea)', () => {
    const r = medicionesReemplazadas([
      m('a', '2026-11-12', '2026-12-17T19:20:53Z', 30),
      m('b', '2026-11-26', '2026-12-17T19:20:59Z', 60),
      m('c', '2026-11-12', '2026-12-17T19:22:22Z', 25),
      m('d', '2026-12-01', '2026-12-17T19:30:00Z', 70),
      m('e', '2026-12-01', '2026-12-17T19:31:00Z', 65, 'd'),
    ]);
    expect(r.get('a')).toBe('reemplazada');
    expect(r.get('d')).toBe('corregida');
    expect(r.has('b')).toBe(false);
    expect(r.has('c')).toBe(false);
    expect(r.has('e')).toBe(false);
  });
});

describe('avanceSinFecha con ítems sin costo', () => {
  it('no avisa de ítems en $0', () => {
    const conCosto = items.map(i => ({ ...i, totalCost: i.id === 'i1' ? 0 : 1000 }));
    expect(avanceSinFecha(conCosto, []).map(i => i.id)).toEqual(['i2', 'i4']);
  });
});
