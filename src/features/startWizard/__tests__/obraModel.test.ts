import { describe, expect, it } from 'vitest';
import { RUBRO_TEMPLATES } from '../../quickBudget/rubroTemplates';
import { rubroCategory } from '../../quickBudget/engine';
import { buildDemoRows } from '../../demo/demoHouse';
import { officialRubro } from '../../budgets/rubroMap';
import { analyzeBudgetHealth } from '../../../../utils/budgetHealth';
import { INITIAL_RUBROS } from '../../../../constants';
import { buildAutoPlan, isLoadBearing, type AutoPlanItem } from '../../../../services/autoPlan';
import { topologicalOrder } from '../../../../services/scheduleEngine';
import { buildObraRows, OBRA_TYPES, obraProjectData, obraType, resolveObra, rubroValues, type ObraTipo } from '../obraModel';
import type { V } from '../../quickBudget/types';

const rowsOf = (id: ObraTipo, touched: V) => buildObraRows(id, resolveObra(obraType(id), touched), RUBRO_TEMPLATES).filter(r => r.included);
const qty = (id: ObraTipo, touched: V, code: string) => rowsOf(id, touched).find(r => r.task.code === code)?.quantity ?? 0;
const codes = (id: ObraTipo, touched: V) => rowsOf(id, touched).map(r => r.task.code);

/** Todas las opciones de todos los campos, de a una, para cada tipo de obra. */
const cases: [string, ObraTipo, V][] = OBRA_TYPES.flatMap(t =>
  [{}, ...t.inputs.flatMap(i => i.kind === 'option' ? i.options!.map(o => ({ [i.key]: o.value })) : i.kind === 'bool' ? [{ [i.key]: 0 }, { [i.key]: 1 }] : [])]
    .flatMap(v => [15, 70, 240].map(sup => [`${t.name} ${sup} m² ${JSON.stringify(v)}`, t.id, { ...v, sup }] as [string, ObraTipo, V])));

describe('obra completa desde la superficie', () => {
  it('con las medidas de la casa de ejemplo da sus mismas cantidades de obra gruesa', () => {
    const mine = new Map(rowsOf('casa', { sup: 70, mint: 2, tp: 2, tl: 30, ta: 10 }).map(r => [r.task.code, r.quantity]));
    for (const r of buildDemoRows(RUBRO_TEMPLATES)) {
      if (!/^(04|05|06|07|08|09|11|12|13|14|16|17|18|20|23) /.test(r.rubro) || r.task.code === 'OF-CIE-005') continue;
      const q = mine.get(r.task.code) ?? 0;
      expect(Math.abs(q - r.quantity) / r.quantity, `${r.task.name}: ${q} / ${r.quantity}`).toBeLessThan(0.02);
    }
  });

  it('la superficie llega a todos los rubros que dependen de ella', () => {
    const at = (sup: number) => new Map(rowsOf('casa', { sup }).map(r => [r.task.code, r.quantity]));
    const a = at(70), b = at(140);
    for (const c of ['OF-CUB-017', 'OF-MAM-002', 'OF-MAM-105', 'OF-REV-007', 'OF-REV-008', 'OF-CON-003', 'OF-CAR-001', 'OF-PIS-101', 'OF-ZOC-101', 'OF-CIE-003', 'OF-CUB-002',
      'OF-ABE-101', 'OF-PIN-104', 'OF-PIN-115', 'OF-ELE-005', 'OF-SAN-001', 'OF-AUX-002', 'OF-FUN-005', 'OF-EST-001']) {
      expect(b.get(c)!, c).toBeGreaterThan(a.get(c)! * 1.15);
    }
    expect(b.get('OF-CUB-017')).toBe(140);
  });

  it('el sistema constructivo cambia la estructura, los muros y los revoques', () => {
    const indep = codes('casa', { sup: 100, sis: 1 }), port = codes('casa', { sup: 100, sis: 2 }), steel = codes('casa', { sup: 100, sis: 3 });
    expect(indep).toEqual(expect.arrayContaining(['OF-EST-001', 'OF-EST-002', 'OF-MAM-002', 'OF-FUN-005']));
    expect(port).toEqual(expect.arrayContaining(['OF-MAM-107', 'OF-MAM-112', 'OF-FUN-104']));
    for (const c of ['OF-EST-001', 'OF-EST-002', 'OF-FUN-005', 'OF-MAM-113']) expect(port, c).not.toContain(c);
    expect(steel).toEqual(expect.arrayContaining(['OF-STF-101', 'OF-STF-102', 'OF-STF-103', 'OF-STF-104', 'OF-FUN-101', 'OF-CUB-010', 'OF-TAB-004']));
    expect(steel.filter(c => /^OF-(MAM|EST)-|^OF-REV-0/.test(c!))).toEqual([]);
  });

  it('el techo plano lleva aislación térmica y barrera de vapor, y se pueden destildar', () => {
    for (const tcu of [1, 2]) {
      expect(qty('casa', { sup: 70, tcu }, 'OF-CUB-020')).toBe(70);
      expect(qty('casa', { sup: 70, tcu }, 'OF-CUB-213')).toBe(70);
    }
    const sin = codes('casa', { sup: 70, atl: 0 });
    expect(sin).not.toContain('OF-CUB-020');
    expect(sin).not.toContain('OF-CUB-213');
    expect(codes('casa', { sup: 70, tcu: 3 })).not.toContain('OF-CUB-020');
    expect(qty('casa', { sup: 160, pl: 2 }, 'OF-CUB-020')).toBe(80);
  });

  it('la losa con telgopor cambia el bloque, conserva la capa de compresión y no lleva revoque bajo losa', () => {
    const t = { sup: 160, pl: 2, los: 3 };
    expect(qty('casa', t, 'OF-EST-208')).toBe(160);
    expect(qty('casa', t, 'OF-CUB-018')).toBe(160);
    expect(codes('casa', t)).not.toContain('OF-CUB-017');
    expect(codes('casa', { ...t, tci: 1 })).not.toContain('OF-CIE-003');
    expect(resolveObra(obraType('casa'), { ...t, tci: 1 }).tci).toBe(3);
    expect(resolveObra(obraType('casa'), { sup: 70 }).tci).toBe(1);
    expect(codes('casa', { sup: 70 })).not.toContain('OF-EST-208');
    // Sin losas (una planta con chapa) no entra aunque haya quedado elegida.
    expect(codes('casa', { sup: 70, tcu: 3, los: 3 })).not.toContain('OF-EST-208');
  });

  it('la zapata corrida va armada, con hormigón de limpieza, salvo que se destilde', () => {
    const port = { sup: 100, sis: 2 };
    const armada = codes('casa', port), ciclopea = codes('casa', { ...port, zar: 0 });
    expect(armada).toEqual(expect.arrayContaining(['OF-FUN-104', 'OF-FUN-001']));
    expect(armada).not.toContain('OF-FUN-002');
    expect(ciclopea).toContain('OF-FUN-002');
    expect(ciclopea).not.toContain('OF-FUN-104');
    expect(ciclopea).not.toContain('OF-FUN-001');
    expect(qty('casa', port, 'OF-FUN-104')).toBeCloseTo(qty('casa', { ...port, zar: 0 }, 'OF-FUN-002'), 2);
    expect(codes('casa', { sup: 100 })).not.toContain('OF-FUN-104');
  });

  it('dos plantas: mitad de techo y fundación, dos losas, escalera y andamio', () => {
    const t = { sup: 160, pl: 2 };
    expect(qty('casa', t, 'OF-CUB-017')).toBe(160);
    expect(qty('casa', t, 'OF-CON-003')).toBe(80);
    expect(qty('casa', t, 'OF-CON-103')).toBe(80);
    expect(qty('casa', t, 'OF-CUB-002')).toBeCloseTo(85.6, 1);
    expect(codes('casa', t)).toEqual(expect.arrayContaining(['OF-EST-102', 'OF-AUX-001', 'OF-CMA-108']));
    expect(codes('casa', { sup: 160, pl: 2, sis: 3 })).toEqual(expect.arrayContaining(['OF-STF-106', 'OF-HER-103']));
  });

  it('el perímetro corregido a mano llega a muros, revoques, pintura y zinguería', () => {
    const base = { sup: 100, tcu: 3 };
    for (const c of ['OF-MAM-002', 'OF-REV-007', 'OF-PIN-115', 'OF-CUB-015', 'OF-AIS-001']) {
      expect(qty('casa', { ...base, per: 60 }, c), c).toBeGreaterThan(qty('casa', base, c) * 1.15);
    }
  });

  it('una opción que deja de ser válida vuelve a la propuesta', () => {
    const t = obraType('casa');
    expect(resolveObra(t, { sis: 3, tcu: 1, mint: 2 })).toMatchObject({ sis: 3, tcu: 3, mint: 1, fun: 3, tci: 3 });
    expect(resolveObra(t, { gas: 3, tac: 2, cal: 2 })).toMatchObject({ tac: 1, cal: 0 });
  });

  it('ampliación en planta alta no lleva suelos ni fundaciones, y el lado pegado no suma muro', () => {
    expect(rowsOf('ampliacion', { ubic: 2 }).filter(r => /^0[34] /.test(r.rubro))).toEqual([]);
    expect(qty('ampliacion', { sup: 20 }, 'OF-MAM-002')).toBeLessThan(qty('ampliacion', { sup: 20, apoyo: 0 }, 'OF-MAM-002'));
  });

  it('reforma: solo entra lo que se renueva', () => {
    const solo = rowsOf('reforma', { rp: 0, rb: 0, coc: 0, rs: 0, re: 0, rpi: 1 });
    expect(solo.filter(r => /^(11|14|23|26|30|31) /.test(r.rubro))).toEqual([]);
    expect(solo.some(r => r.task.code === 'OF-PIN-104')).toBe(true);
    expect(codes('reforma', { rp: 0, coc: 0, rb: 1 })).toContain('OF-SAN-117');
  });

  it('los datos de la obra respetan los nombres de Ajustes y ordenan el plan', () => {
    const d = obraProjectData('casa', resolveObra(obraType('casa'), { sup: 90, sis: 2 }));
    expect(d).toMatchObject({ surface: 90, constructionSystem: 'Tradicional (Mampostería Portante)', foundationType: 'Zapata Corrida' });
    expect(isLoadBearing(d)).toBe(true);
  });

  it('un rubro suelto usa la geometría de la obra', () => {
    const v = rubroValues(RUBRO_TEMPLATES, 'casa', { sup: 150 });
    expect(v['rubro-09_contrapisos'].pb).toBe(150);
    expect(v['rubro-06_mamposteria_y_otros_cerramientos'].per).toBeCloseTo(49.74, 1);
  });
});

describe('cualquier combinación da un presupuesto usable', () => {
  const oficiales = new Set(INITIAL_RUBROS);

  it.each(cases)('%s', (_n, id, touched) => {
    const v = resolveObra(obraType(id), touched);
    for (const [k, x] of Object.entries(v)) expect(Number.isFinite(x) && x >= 0, `${k}=${x}`).toBe(true);
    const all = buildObraRows(id, v, RUBRO_TEMPLATES);
    const rows = all.filter(r => r.included);
    expect(rows.length).toBeGreaterThan(5);
    for (const r of all) {
      expect(Number.isFinite(r.quantity) && r.quantity >= 0, r.task.name).toBe(true);
      expect(oficiales.has(rubroCategory(r.rubro)), r.rubro).toBe(true);
    }
    expect(rows.every(r => r.quantity > 0)).toBe(true);
    const cs = rows.map(r => r.task.code);
    expect(cs.filter((c, i) => cs.indexOf(c) !== i)).toEqual([]);
    // Se ofrece como excluida solo lo que no está ya incluido.
    expect(all.filter(r => !r.included && cs.includes(r.task.code))).toEqual([]);
    const items: AutoPlanItem[] = rows.map((r, i) => ({ id: `t${i}`, rubro: officialRubro(rubroCategory(r.rubro), r.task.name), name: r.task.name, days: 2 }));
    // Salud del presupuesto no tiene que marcar cantidades ni tareas repetidas en lo recién armado
    // (sin las que se miden sobre el terreno, que en una obra chica puede ser mucho mayor).
    const health = analyzeBudgetHealth(rows.filter(r => !['OF-PRE-107', 'OF-EXT-107'].includes(r.task.code!)).map((r, i) => ({
      itemId: `t${i}`, code: r.task.code, rubro: r.rubro, name: r.task.name, unit: r.task.unit, quantity: r.quantity, unitCost: 1, total: 1, apuHasMissing: false,
    })), { surface: v.sup });
    expect(health.map(h => h.title)).toEqual([]);
    let n = 0;
    expect(topologicalOrder(items.map(i => i.id), buildAutoPlan(items, () => `d${++n}`)).cyclic).toEqual([]);
  });
});
