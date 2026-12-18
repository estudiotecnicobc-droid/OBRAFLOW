import { describe, expect, it } from 'vitest';
import { analyzeBudgetHealth, findUnitPriceOutliers, ignoreKey, isGlobalUnit, looksLikeCommaError, normalizeUnit, type HealthRow } from '../../utils/budgetHealth';

const row = (over: Partial<HealthRow> & { itemId: string }): HealthRow => ({
  name: 'Tarea', unit: 'm2', quantity: 10, unitCost: 1000, total: 10000, apuHasMissing: false, ...over,
});
const byId = (rows: HealthRow[], surface?: number) =>
  Object.fromEntries(analyzeBudgetHealth(rows, { surface }).map(i => [i.id, i]));

describe('normalizeUnit', () => {
  it('reconoce variantes', () => {
    expect(normalizeUnit('m²')).toBe('m2');
    expect(normalizeUnit('M3')).toBe('m3');
    expect(normalizeUnit('m.l.')).toBe('ml');
    expect(normalizeUnit('m')).toBe('ml');
    expect(normalizeUnit('u')).toBeNull();
    expect(normalizeUnit('gl')).toBeNull();
  });
});

describe('looksLikeCommaError', () => {
  it('detecta ×10, ×100 y ×1000', () => {
    expect(looksLikeCommaError(25, 2.5)).toBe(true);
    expect(looksLikeCommaError(235, 2.35)).toBe(true);
    expect(looksLikeCommaError(4800, 4.8)).toBe(true);
  });
  it('no confunde diferencias comunes', () => {
    expect(looksLikeCommaError(5, 2.5)).toBe(false);
    expect(looksLikeCommaError(2.5, 2.5)).toBe(false);
    expect(looksLikeCommaError(25, 0)).toBe(false);
  });
});

describe('analyzeBudgetHealth', () => {
  it('presupuesto sano: sin avisos', () => {
    const rows = [1, 2, 3, 4, 5].map(i => row({ itemId: `i${i}` }));
    expect(analyzeBudgetHealth(rows, { surface: 70 })).toEqual([]);
  });

  it('sin precio es error y no se repite como APU incompleto', () => {
    const r = byId([row({ itemId: 'a', unitCost: 0, total: 0, apuHasMissing: true })]);
    expect(r.sin_precio.level).toBe('error');
    expect(r.sin_precio.itemIds).toEqual(['a']);
    expect(r.sin_precio.title).toBe('1 ítem sin precio');
    expect(r.apu_incompleto).toBeUndefined();
  });

  it('cantidad 0 no cuenta como sin precio', () => {
    const r = byId([row({ itemId: 'a', quantity: 0, unitCost: 0, total: 0 })]);
    expect(r.cantidad_cero.itemIds).toEqual(['a']);
    expect(r.sin_precio).toBeUndefined();
  });

  it('APU incompleto con precio parcial', () => {
    const r = byId([row({ itemId: 'a', apuHasMissing: true }), row({ itemId: 'b', apuHasMissing: true })]);
    expect(r.apu_incompleto.title).toBe('2 ítems con recursos sin precio en su análisis');
  });

  it('error de coma frente a la planilla, separado de «no coincide»', () => {
    const r = byId([
      row({ itemId: 'coma', quantity: 25, measuredQuantity: 2.5 }),
      row({ itemId: 'dif', quantity: 12, measuredQuantity: 10 }),
      row({ itemId: 'ok', quantity: 10, measuredQuantity: 10 }),
    ]);
    expect(r.posible_coma.itemIds).toEqual(['coma']);
    expect(r.medido_distinto.itemIds).toEqual(['dif']);
  });

  it('error de coma frente a lo que propuso el presupuesto rápido', () => {
    const r = byId([
      row({ itemId: 'rapido', quantity: 21.6, referenceQuantity: 2.16 }),
      row({ itemId: 'cambio', quantity: 3, referenceQuantity: 2.16 }),
      row({ itemId: 'uno', unit: 'u', quantity: 10, referenceQuantity: 1 }),
      // La planilla manda sobre la referencia.
      row({ itemId: 'planilla', quantity: 25, measuredQuantity: 25, referenceQuantity: 2.5 }),
    ]);
    expect(r.posible_coma.itemIds).toEqual(['rapido']);
    expect(r.posible_coma.hint).toContain('presupuesto rápido');
    expect(r.medido_distinto).toBeUndefined();
  });

  it('concentración: solo con 5 ítems o más', () => {
    const big = row({ itemId: 'big', total: 1_000_000 });
    const small = [1, 2, 3, 4].map(i => row({ itemId: `s${i}`, total: 1000 }));
    expect(byId([big, ...small]).concentracion.itemIds).toEqual(['big']);
    expect(byId([big, ...small.slice(0, 2)]).concentracion).toBeUndefined();
  });

  it('desproporción respecto de la superficie', () => {
    const rows = [
      row({ itemId: 'm2ok', unit: 'm²', quantity: 300 }),
      row({ itemId: 'm2mal', unit: 'm²', quantity: 2500 }),
      row({ itemId: 'm3mal', unit: 'm3', quantity: 480 }),
      row({ itemId: 'u', unit: 'u', quantity: 99999 }),
    ];
    const r = byId(rows, 70);
    expect(r.desproporcion.itemIds).toEqual(['m2mal', 'm3mal']);
    expect(r.desproporcion.title).toBe('2 cantidades parecen excesivas para una obra de 70 m²');
    expect(byId(rows).desproporcion).toBeUndefined();
  });

  it('ordena errores antes que avisos', () => {
    const issues = analyzeBudgetHealth([
      row({ itemId: 'z', quantity: 0 }),
      row({ itemId: 'a', unitCost: 0, total: 0 }),
    ]);
    expect(issues.map(i => i.level)).toEqual(['error', 'warning']);
  });

  it('P.U. atípico: casos reales de Casa Ciro (estructuras, m³)', () => {
    const est = (itemId: string, unitCost: number) => row({ itemId, rubro: '05 Estructuras', unit: 'm3', unitCost, quantity: 1, total: unitCost });
    const rows = [
      est('col', 172_300), est('col20', 1_430_800), est('colH21', 2_053_300),
      est('viga', 156_210), est('viga2', 1_293_300),
      est('vf', 128_593), est('vf2', 1_681_632.6),
    ];
    expect(findUnitPriceOutliers(rows).sort()).toEqual(['col', 'vf', 'viga']);
  });

  it('P.U. atípico: excavación con mano de obra fuera de escala', () => {
    const exc = (itemId: string, unitCost: number) => row({ itemId, rubro: '03 Movimiento de suelos', unit: 'm³', unitCost });
    const rows = [exc('a', 201_636), exc('b', 12_600), exc('c', 15_000), exc('d', 20_200), exc('e', 18_000)];
    expect(findUnitPriceOutliers(rows)).toEqual(['a']);
  });

  it('P.U. atípico: no compara grupos chicos ni unidades distintas', () => {
    const rows = [
      row({ itemId: 'a', rubro: 'R', unit: 'm3', unitCost: 100 }),
      row({ itemId: 'b', rubro: 'R', unit: 'm3', unitCost: 10_000 }),
      row({ itemId: 'c', rubro: 'R', unit: 'm2', unitCost: 100 }),
      row({ itemId: 'd', rubro: 'R', unit: 'm2', unitCost: 100 }),
    ];
    expect(findUnitPriceOutliers(rows)).toEqual([]);
  });

  it('tareas repetidas', () => {
    const r = byId([
      row({ itemId: 'e1', taskId: 'EXC-001' }), row({ itemId: 'e2', taskId: 'EXC-001' }),
      row({ itemId: 'e3', taskId: 'EXC-001' }), row({ itemId: 'x', taskId: 'OTRA' }),
    ]);
    expect(r.repetida.itemIds).toEqual(['e1', 'e2', 'e3']);
    expect(r.repetida.title).toBe('3 ítems repiten una tarea que ya está en el presupuesto');
  });

  it('sin mano de obra: solo con 2 materiales o más, mano de obra informada y costo', () => {
    const r = byId([
      row({ itemId: 'hormigon', unitLabor: 0, materialLines: 3 }),
      row({ itemId: 'volquete', unitLabor: 0, materialLines: 1 }),
      row({ itemId: 'conMO', unitLabor: 500, materialLines: 3 }),
      row({ itemId: 'sinDato', materialLines: 3 }),
      row({ itemId: 'sinCosto', unitLabor: 0, unitCost: 0, total: 0, materialLines: 3 }),
    ]);
    expect(r.sin_mano_obra.itemIds).toEqual(['hormigon']);
  });

  it('P.U. atípico: tarea repetida no arrastra la referencia (caso 03 de Casa Ciro)', () => {
    const exc = (itemId: string, unitCost: number) => row({ itemId, rubro: '03 Movimiento de suelos', unit: 'm3', unitCost });
    const rows = [
      exc('cielo1', 201_636), exc('cielo2', 201_636), exc('cielo3', 201_636),
      exc('pozos', 15_702.25), exc('zanjas', 19_903), exc('otra', 66_534),
    ];
    expect(findUnitPriceOutliers(rows)).toEqual(['cielo1', 'cielo2', 'cielo3']);
  });

  it('avisos descartados por ítem', () => {
    const rows = [row({ itemId: 'volq', unitLabor: 0, materialLines: 2 }), row({ itemId: 'muro', unitLabor: 0, materialLines: 2 })];
    const r = Object.fromEntries(analyzeBudgetHealth(rows, { ignored: new Set([ignoreKey('sin_mano_obra', 'volq')]) }).map(i => [i.id, i]));
    expect(r.sin_mano_obra.itemIds).toEqual(['muro']);
    expect(r.sin_mano_obra.title).toBe('1 ítem sin mano de obra');
    expect(analyzeBudgetHealth([rows[0]], { ignored: new Set([ignoreKey('sin_mano_obra', 'volq')]) })).toEqual([]);
  });

  it('P.U. atípico: rubro con dos niveles de precio (caso 04 de Casa Ciro)', () => {
    const f = (itemId: string, unitCost: number) => row({ itemId, rubro: '04 Fundaciones', unit: 'm3', unitCost });
    const rows = [f('x', 282_710), f('bases', 163_770), f('col', 2_142_336.82), f('vf', 1_681_632.6), f('y', 217_629)];
    expect(findUnitPriceOutliers(rows).sort()).toEqual(['col', 'vf']);
  });

  it('P.U. atípico: no compara unidades ni globales (caso de la obra de ejemplo)', () => {
    const u = (itemId: string, unit: string, unitCost: number) => row({ itemId, rubro: '26 Instalación eléctrica', unit, unitCost });
    const rows = [
      u('pilar', 'un', 844_220.92), u('tablero', 'un', 364_200), u('cajas', 'un', 9_000),
      u('bocas', 'u', 40_000), u('tomas', 'u', 38_000),
      u('tramite', 'gl', 250_000), u('prueba', 'gl', 60_000), u('foto', 'gl', 150_000), u('final', 'gl', 900_000),
    ];
    expect(findUnitPriceOutliers(rows)).toEqual([]);
  });

  it('sin mano de obra: los globales no cuentan (EPP, trámites)', () => {
    expect(isGlobalUnit('gl')).toBe(true);
    expect(isGlobalUnit('Gl.')).toBe(true);
    expect(isGlobalUnit('m2')).toBe(false);
    const r = byId([
      row({ itemId: 'epp', unit: 'gl', unitLabor: 0, materialLines: 2 }),
      row({ itemId: 'base', unit: 'm3', unitLabor: 0, materialLines: 3 }),
    ]);
    expect(r.sin_mano_obra.itemIds).toEqual(['base']);
  });
});

describe('ítems en planta contra la superficie de la obra', () => {
  // Caso de la Obra 4: dormitorio de 12 m² con techo de chapa y una losa de 70 m² de más.
  const rows = [
    row({ itemId: 'losa', name: 'Losa de viguetas pretensadas y ladrillo', quantity: 70 }),
    row({ itemId: 'capa', name: 'Capa de compresión de H° con malla', quantity: 70 }),
    row({ itemId: 'chapa', name: 'Chapa prepintada trapezoidal o sinusoidal', quantity: 19.6 }),
    row({ itemId: 'piso', name: 'Piso cerámico o porcelanato', quantity: 10.5 }),
    row({ itemId: 'revoque', name: 'Revoque grueso interior', quantity: 30.55 }),
  ];

  it('marca la losa y la capa, no la chapa con aleros ni los revoques', () => {
    const issue = byId(rows, 12).superficie_planta;
    expect(issue.level).toBe('error');
    expect(issue.itemIds).toEqual(['losa', 'capa']);
    expect(issue.title).toContain('Losa de viguetas pretensadas y ladrillo 70 m²');
  });

  it('sin superficie cargada no opina', () => {
    expect(byId(rows).superficie_planta).toBeUndefined();
  });

  it('se puede ignorar un ítem', () => {
    const issues = analyzeBudgetHealth(rows, { surface: 12, ignored: new Set([ignoreKey('superficie_planta', 'losa')]) });
    expect(issues.find(i => i.id === 'superficie_planta')!.itemIds).toEqual(['capa']);
  });
});
