import { describe, expect, it } from 'vitest';
import { buildBaselineItems } from '../baselineBuilder';
import { buildEvmCurve, percentAt, effectiveEntries, plannedValueByDay, todayInBuenosAires } from '../evmCurve';
import { pvSpansFromPlan } from '../evmCurve';

const LV = [1, 2, 3, 4, 5];

describe('plannedValueByDay', () => {
  it('reparte en días hábiles, salta feriados y cierra al centavo', () => {
    // lun 2026-12-07 a vie 2026-12-11, feriado el 8: 4 días hábiles, $100 → 25 c/u
    const pv = plannedValueByDay([{ sourceBudgetItemId: 'a', totalCost: 100, startDate: '2026-12-07', endDate: '2026-12-11' }], LV, ['2026-12-08']);
    expect(pv.has('2026-12-08')).toBe(false);
    expect([...pv.values()].reduce((s, c) => s + c, 0)).toBe(10000);
    // $100 en 3 días: 33,33 + 33,33 + 33,34
    const pv3 = plannedValueByDay([{ sourceBudgetItemId: 'a', totalCost: 100, startDate: '2026-12-07', endDate: '2026-12-09' }], LV, []);
    expect([...pv3.values()]).toEqual([3333, 3333, 3334]);
  });

  it('un hito sin días hábiles suma todo el día de fin', () => {
    const pv = plannedValueByDay([{ sourceBudgetItemId: 'h', totalCost: 50, startDate: '2026-12-12', endDate: '2026-12-12' }], LV, []);
    expect(pv.get('2026-12-12')).toBe(5000);
  });
});

describe('avance vigente', () => {
  const entries = [
    { id: '1', budgetItemId: 'a', measuredOn: '2026-12-01', recordedAt: '2026-12-01T10:00:00Z', cumulativePercent: 30 },
    { id: '2', budgetItemId: 'a', measuredOn: '2026-12-05', recordedAt: '2026-12-05T10:00:00Z', cumulativePercent: 95 },
    // corrección del 95 % (error de tipeo) → 50 %
    { id: '3', budgetItemId: 'a', measuredOn: '2026-12-05', recordedAt: '2026-12-06T10:00:00Z', cumulativePercent: 50, supersedesEntryId: '2' },
    // retroactiva cargada después: no pisa a la del 5
    { id: '4', budgetItemId: 'a', measuredOn: '2026-11-28', recordedAt: '2026-12-07T10:00:00Z', cumulativePercent: 10 },
  ];
  it('ignora lo corregido y respeta la fecha de medición', () => {
    const byItem = effectiveEntries(entries);
    expect(percentAt(byItem.get('a'), '2026-11-29')).toBe(10);
    expect(percentAt(byItem.get('a'), '2026-12-03')).toBe(30);
    expect(percentAt(byItem.get('a'), '2026-12-10')).toBe(50);
    expect(percentAt(byItem.get('zz'), '2026-12-10')).toBe(0);
  });
});

describe('buildEvmCurve', () => {
  const items = [
    { sourceBudgetItemId: 'a', totalCost: 1000, startDate: '2026-11-02', endDate: '2026-11-13' },
    { sourceBudgetItemId: 'b', totalCost: 3000, startDate: '2026-11-16', endDate: '2026-11-27' },
  ];
  it('PV termina en el BAC y EV sale del avance', () => {
    const { points, summary } = buildEvmCurve({
      items,
      entries: [{ id: 'x', budgetItemId: 'a', measuredOn: '2026-11-13', recordedAt: '2026-11-13T00:00:00Z', cumulativePercent: 100 }],
      workingDays: LV, holidays: [], today: '2026-12-14',
    });
    expect(summary.bac).toBe(4000);
    expect(summary.pvToday).toBe(4000);
    expect(summary.evToday).toBe(1000);
    expect(summary.spi).toBeCloseTo(0.25);
    expect(summary.sv).toBe(-3000);
    expect(points[points.length - 1].PV).toBe(4000);
    expect(points[0].date).toBe('2026-11-02');
  });
  it('SPI nulo antes de que haya valor planificado', () => {
    const { summary, points } = buildEvmCurve({ items, entries: [], workingDays: LV, holidays: [], today: '2026-10-30' });
    expect(summary.spi).toBeNull();
    expect(points.every(p => p.EV === null)).toBe(true);
  });
});

describe('buildBaselineItems', () => {
  it('redondea cantidades, importes y usa el inicio de obra si falta el cronograma', () => {
    const out = buildBaselineItems({
      items: [{ id: 'i1', taskId: 't1', quantity: 12.345678 }, { id: 'i2', taskId: 't2', quantity: 3 }],
      schedule: [{ id: 'i1', start: '2026-12-01', end: '2026-12-04', duration: 4 }],
      costs: [{ id: 'i1', taskName: 'Muro', category: '06', unit: 'm2', unitCost: 1000.123456 }],
      tasks: [{ id: 't2', name: 'Sin precio', unit: 'gl' }],
      projectStart: '2026-11-30',
    });
    expect(out[0]).toMatchObject({ quantity: 12.3457, unit_cost: 1000.1235, total_cost: 12347.22, start_date: '2026-12-01', duration_days: 4 });
    expect(out[1]).toMatchObject({ description: 'Sin precio', unit_cost: 0, total_cost: 0, start_date: '2026-11-30', end_date: '2026-11-30' });
  });
});

describe('todayInBuenosAires', () => {
  it('no salta al día siguiente después de las 21 h', () => {
    expect(todayInBuenosAires(new Date('2026-12-15T01:30:00Z'))).toBe('2026-12-14');
  });
});

describe('curva con plan de tareas', () => {
  // Losa de $1.000 en encofrado (25 %) y hormigonado (75 %) con curado en el medio;
  // gastos generales de $300 fuera del plan, repartidos en todo el plazo.
  const items = [
    { sourceBudgetItemId: 'losa', totalCost: 1000, startDate: '2026-03-02', endDate: '2026-03-13', scheduleStatus: 'planned' as const },
    { sourceBudgetItemId: 'gg', totalCost: 300, startDate: null as unknown as string, endDate: null as unknown as string, scheduleStatus: 'excluded' as const },
  ];
  const tasks = [
    { sourceTaskId: 'enc', startDate: '2026-03-02', endDate: '2026-03-03' },
    { sourceTaskId: 'cur', startDate: '2026-03-04', endDate: '2026-03-10' },
    { sourceTaskId: 'hor', startDate: '2026-03-11', endDate: '2026-03-13' },
  ];
  const allocations = [
    { sourceTaskId: 'enc', sourceBudgetItemId: 'losa', costWeight: 25 },
    { sourceTaskId: 'hor', sourceBudgetItemId: 'losa', costWeight: 75 },
  ];

  it('reparte el costo por tarea y los ítems fuera del plan en todo el plazo, sin perder centavos', () => {
    const spans = pvSpansFromPlan({ items, tasks, allocations });
    expect(spans).toEqual([
      { totalCost: 250, startDate: '2026-03-02', endDate: '2026-03-03' },
      { totalCost: 750, startDate: '2026-03-11', endDate: '2026-03-13' },
      { totalCost: 300, startDate: '2026-03-02', endDate: '2026-03-13' },
    ]);
    const odd = pvSpansFromPlan({
      items: [{ sourceBudgetItemId: 'x', totalCost: 100 }],
      tasks: tasks.slice(0, 3),
      allocations: [33.33, 33.33, 33.34].map((w, i) => ({ sourceTaskId: tasks[i].sourceTaskId, sourceBudgetItemId: 'x', costWeight: w })),
    });
    expect(odd.reduce((s, t) => s + t.totalCost, 0)).toBe(100);
  });

  it('la curva llega al total y no suma valor durante el curado', () => {
    const { points, summary } = buildEvmCurve({
      items: items as any, entries: [], workingDays: [1, 2, 3, 4, 5], holidays: [], today: '2026-03-10',
      pvSpans: pvSpansFromPlan({ items, tasks, allocations }),
    });
    expect(summary.bac).toBe(1300);
    expect(points[points.length - 1].PV).toBe(1300);
    // Al 10/3: encofrado completo (250) + 7 de 10 días hábiles de gastos generales (210).
    expect(summary.pvToday).toBe(460);
  });
});
