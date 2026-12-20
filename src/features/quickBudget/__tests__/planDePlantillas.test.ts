import { describe, it, expect } from 'vitest';
import { QUICK_TEMPLATES } from '../templates';
import { RUBRO_TEMPLATES } from '../rubroTemplates';
import { buildRows, defaultValues, rubroCategory } from '../engine';
import { officialRubro } from '../../budgets/rubroMap';
import { buildAutoPlan, planNode, OVERHEAD_NODE, type AutoPlanItem } from '../../../../services/autoPlan';
import { computeSchedule, topologicalOrder } from '../../../../services/scheduleEngine';

/**
 * Cada plantilla de Presupuesto rápido, con sus valores por defecto, tiene que dar un plan de
 * trabajos que se pueda ejecutar: sin ciclos, con los trabajos previos antes de demoler, el
 * rebaje de puertas después del piso nuevo y la limpieza final al final.
 */
describe.each([...QUICK_TEMPLATES, ...RUBRO_TEMPLATES].map(t => [t.name, t] as const))('Plan de «%s»', (_name, t) => {
  let n = 0;
  const items: AutoPlanItem[] = buildRows(t, defaultValues(t))
    .filter(r => r.included)
    .map((r, i) => ({ id: `t${i}`, rubro: officialRubro(rubroCategory(r.rubro), r.task.name), name: r.task.name, days: 2 }));
  const deps = buildAutoPlan(items, () => `d${++n}`);
  const s = computeSchedule(
    items.map(i => ({ id: i.id, quantity: 2, dailyYield: 1, crewSize: 1 })),
    deps, '2026-12-21', [1, 2, 3, 4, 5], [],
  );
  // Se reconocen por el nombre y el rubro, no por cómo las clasifica el plan: así el test falla
  // si el plan deja de reconocerlas.
  const previos = items.filter(i => i.rubro.startsWith('02 ') && /protecci[oó]n|muebles/i.test(i.name));
  const puertas = items.filter(i => /rebaje|ajuste de puertas/i.test(i.name));
  const limpiezaFinal = items.filter(i => /limpieza final/i.test(i.name));
  const especiales = new Set([...previos, ...puertas, ...limpiezaFinal]);
  const byRubro = (num: string) => items.filter(i => i.rubro.startsWith(num + ' ') && !especiales.has(i) && planNode(i) !== OVERHEAD_NODE);
  const start = (i: AutoPlanItem) => s.get(i.id)!.start;
  const end = (i: AutoPlanItem) => s.get(i.id)!.end;

  it('no tiene vínculos circulares', () => {
    expect(topologicalOrder(items.map(i => i.id), deps).cyclic).toEqual([]);
  });

  it('hace los trabajos previos antes de demoler', () => {
    for (const p of previos) for (const d of byRubro('01')) expect(end(p) < start(d), `${p.name} antes de ${d.name}`).toBe(true);
  });

  it('rebaja las puertas después de colocar el piso', () => {
    for (const a of puertas) for (const p of byRubro('11')) expect(end(p) < start(a), `${p.name} antes de ${a.name}`).toBe(true);
  });

  it('deja la limpieza final para el final', () => {
    const resto = items.filter(i => !limpiezaFinal.includes(i) && planNode(i) !== OVERHEAD_NODE);
    for (const f of limpiezaFinal) for (const r of resto) expect(end(r) < start(f), `${r.name} antes de ${f.name}`).toBe(true);
  });
});
