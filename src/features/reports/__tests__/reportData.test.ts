import { describe, it, expect } from 'vitest';
import {
  buildApuSheets, buildLaborBreakdown, buildResourceExplosion, buildPurchaseList, buildQuoteSections, quoteGroupOptions, type ReportSource, WORKDAY_HOURS,
} from '../reportData';
import type { Task } from '../../../../types';

const task = (id: string, category: string, dailyYield: number, laborCost = 0): Task =>
  ({ id, organizationId: 'o', name: `Tarea ${id}`, unit: 'm²', laborCost, dailyYield, category } as unknown as Task);

const src: ReportSource = {
  items: [
    { id: 'i1', taskId: 'tab', quantity: 100 } as any,
    { id: 'i2', taskId: 'cie', quantity: 20 } as any,
    { id: 'i3', taskId: 'glob', quantity: 10 } as any,
  ],
  tasks: [task('tab', '06 MAMPOSTERÍA', 9), task('cie', '13 CIELORRASOS', 18), task('glob', '34 PINTURA', 10, 500)],
  yieldsIndex: {
    tab: [{ taskId: 'tab', materialId: 'placa', quantity: 0.72 }, { taskId: 'tab', materialId: 'masilla', quantity: 1.8 }],
    cie: [{ taskId: 'cie', materialId: 'placa', quantity: 0.37 }, { taskId: 'cie', materialId: 'cemento', quantity: 2, wastePercent: 10 }],
  },
  materialsMap: {
    placa: { id: 'placa', organizationId: 'o', name: 'Placa 12,5', unit: 'u', cost: 20000, category: 'Placas' },
    masilla: { id: 'masilla', organizationId: 'o', name: 'Masilla', unit: 'kg', cost: 1700, category: 'Masillas' },
    cemento: { id: 'cemento', organizationId: 'o', name: 'Cemento', unit: 'kg', cost: 300, commercialUnit: 'bolsa 50 kg', conversionFactor: 50 },
  },
  toolYieldsIndex: {},
  toolsMap: {},
  taskLaborYieldsIndex: {
    tab: [{ taskId: 'tab', laborCategoryId: 'of', quantity: 1 }, { taskId: 'tab', laborCategoryId: 'ay', quantity: 1 }],
    cie: [{ taskId: 'cie', laborCategoryId: 'of', quantity: 1 }],
  },
  laborCategoriesMap: {
    of: { id: 'of', organizationId: 'o', role: 'Oficial', basicHourlyRate: 1000, socialChargesPercent: 100, insurancePercent: 0 },
    ay: { id: 'ay', organizationId: 'o', role: 'Ayudante', basicHourlyRate: 800, socialChargesPercent: 0, insurancePercent: 0 },
  },
  taskCrewYieldsIndex: {},
  crewsMap: {},
};

describe('Reportes · lista de compras', () => {
  const list = buildPurchaseList(src);
  const byId = Object.fromEntries(list.map(l => [l.id, l]));

  it('suma el material de todas las tareas y redondea hacia arriba', () => {
    expect(byId.placa.technicalQty).toBeCloseTo(72 + 7.4, 6);
    expect(byId.placa.purchaseQty).toBe(80);
    expect(byId.placa.rubros).toEqual(['06 MAMPOSTERÍA', '13 CIELORRASOS']);
  });

  it('usa la unidad comercial y el desperdicio', () => {
    expect(byId.cemento.technicalQty).toBeCloseTo(44, 6);
    expect(byId.cemento.purchaseQty).toBe(1);
    expect(byId.cemento.purchaseUnit).toBe('bolsa 50 kg');
    expect(byId.cemento.purchaseCost).toBe(15000);
  });

  it('agrupa por categoría del material y, sin categoría, por el tipo que dice el nombre', () => {
    expect(byId.cemento.category).toBe('Áridos, cementos y cales');
    expect(list.map(l => l.category)).toEqual(['Áridos, cementos y cales', 'Masillas', 'Placas']);
  });
});

describe('Reportes · mano de obra', () => {
  const lb = buildLaborBreakdown(src);

  it('calcula horas por oficio con la jornada del motor de precios', () => {
    const of = lb.trades.find(t => t.role === 'Oficial')!;
    // tabique: 9 h / 9 m²/día × 100 m² = 100 h; cielorraso: 9/18 × 20 = 10 h
    expect(of.hours).toBeCloseTo(110, 6);
    expect(of.days).toBeCloseTo(110 / WORKDAY_HOURS, 6);
    expect(of.hourlyCost).toBe(2000);
    expect(of.cost).toBeCloseTo(220000, 6);
  });

  it('separa por rubro y deja aparte la mano de obra sin oficios', () => {
    expect(lb.rubros.map(r => r.rubro)).toEqual(['06 MAMPOSTERÍA', '13 CIELORRASOS']);
    expect(lb.rubros[0].hours).toBeCloseTo(200, 6);
    expect(lb.unassignedCost).toBe(5000);
    expect(lb.totalCost).toBeCloseTo(220000 + 80000 + 5000, 6);
  });
});

describe('Reportes · fichas de APU', () => {
  it('una ficha por tarea, con el mismo costo que el motor de precios', () => {
    const sheets = buildApuSheets(src);
    expect(sheets).toHaveLength(3);
    const tab = sheets.find(s => s.taskId === 'tab')!;
    expect(tab.budgetQty).toBe(100);
    expect(tab.labor.reduce((s, r) => s + r.subtotal, 0)).toBeCloseTo(tab.laborCost, 2);
    expect(tab.materials.reduce((s, r) => s + r.subtotal, 0)).toBeCloseTo(tab.materialCost, 2);
  });
});

describe('Reportes · pedido de cotización por grupos', () => {
  it('lista los grupos disponibles con su cantidad de materiales', () => {
    expect(quoteGroupOptions(src, 'material')).toEqual([
      { key: 'Áridos, cementos y cales', materials: 1 }, { key: 'Masillas', materials: 1 }, { key: 'Placas', materials: 1 },
    ]);
    expect(quoteGroupOptions(src, 'rubro').map(g => g.key)).toEqual(['06 MAMPOSTERÍA', '13 CIELORRASOS']);
    expect(quoteGroupOptions(src, 'tarea').map(g => g.key)).toEqual(['Tarea cie', 'Tarea tab']);
  });

  it('filtra por tipo de material', () => {
    const secs = buildQuoteSections(src, { by: 'material', include: ['Placas'], separate: true });
    expect(secs).toHaveLength(1);
    expect(secs[0].title).toBe('Placas');
    expect(secs[0].lines.map(l => [l.id, l.purchaseQty])).toEqual([['placa', 80]]);
  });

  it('por rubro, cada sección lleva solo la cantidad que usa ese rubro', () => {
    const secs = buildQuoteSections(src, { by: 'rubro', separate: true });
    const placaPorRubro = Object.fromEntries(secs.map(s => [s.title, s.lines.find(l => l.id === 'placa')?.purchaseQty]));
    expect(placaPorRubro).toEqual({ '06 MAMPOSTERÍA': 72, '13 CIELORRASOS': 8 });
  });

  it('sin separar, suma los grupos elegidos en una sola lista', () => {
    const secs = buildQuoteSections(src, { by: 'rubro', include: ['06 MAMPOSTERÍA', '13 CIELORRASOS'], separate: false });
    expect(secs).toHaveLength(1);
    expect(secs[0].title).toBeUndefined();
    expect(secs[0].lines.find(l => l.id === 'placa')?.purchaseQty).toBe(80);
  });

  it('sin grupos elegidos no hay líneas', () => {
    expect(buildQuoteSections(src, { by: 'material', include: [], separate: true })).toEqual([]);
  });
});

describe('Reportes · explosión de insumos con los APU de la obra', () => {
  const r = buildResourceExplosion(src);
  const sheets = buildApuSheets(src);
  const presupuesto = sheets.reduce((s, a) => s + a.unitCost * a.budgetQty, 0);

  it('el total coincide con el costo directo del presupuesto', () => {
    expect(r.totals.grandTotal).toBeCloseTo(presupuesto, 1);
  });

  it('la mano de obra va con cargas sociales y el precio global sin desglose va aparte', () => {
    const oficial = r.labor.find(l => l.name === 'Oficial')!;
    expect(oficial.unitCost).toBeCloseTo(2000, 6);
    const global = r.labor.find(l => l.resourceId === 'sin-desglose')!;
    expect(global.totalCost).toBeCloseTo(5000, 6);
  });

  it('materiales con la cantidad del APU, como el precio unitario', () => {
    const cemento = r.materials.find(l => l.resourceId === 'cemento')!;
    expect(cemento.totalQuantity).toBeCloseTo(40, 6);
    expect(cemento.purchaseQuantity).toBe(1);
  });
});

describe('Reportes · QA obra 6 (vereda y muro)', () => {
  const src6: ReportSource = {
    ...src,
    items: [{ id: 'v', taskId: 'ver', quantity: 10 } as any],
    tasks: [task('ver', '35 OBRAS EXTERIORES', 8)],
    yieldsIndex: {
      ver: [
        { taskId: 'ver', materialId: 'cp', quantity: 72.9 },
        { taskId: 'ver', materialId: 'cal', quantity: 4.9 },
        { taskId: 'ver', materialId: 'tasa', quantity: 0.1 },
        { taskId: 'ver', materialId: 'placa', quantity: 0.043 },
      ],
    },
    materialsMap: {
      cp: { id: 'cp', organizationId: 'o', name: 'Cemento Portland', unit: 'kg', cost: 329 },
      cal: { id: 'cal', organizationId: 'o', name: 'Cal hidratada', unit: 'kg', cost: 316 },
      tasa: { id: 'tasa', organizationId: 'o', name: 'Aviso de obra y tasas municipales de vereda', unit: 'gl', cost: 150000 },
      placa: { id: 'placa', organizationId: 'o', name: 'Alquiler de placa vibrante (por día)', unit: 'un', cost: 55000 },
    },
  };

  it('cemento y cal se compran en bolsas cuando el material no tiene unidad comercial', () => {
    const by = Object.fromEntries(buildPurchaseList(src6).map(l => [l.id, l]));
    expect(by.cp).toMatchObject({ purchaseQty: 15, purchaseUnit: 'bolsa de 50 kg', purchaseCost: 15 * 50 * 329 });
    expect(by.cal).toMatchObject({ purchaseQty: 2, purchaseUnit: 'bolsa de 25 kg' });
  });

  it('alquileres y tasas van en su grupo; las tasas no se le piden al proveedor', () => {
    const by = Object.fromEntries(buildPurchaseList(src6).map(l => [l.id, l]));
    expect(by.placa.category).toBe('Alquileres y servicios');
    expect(by.tasa.category).toBe('Trámites y tasas');
    const pedido = buildQuoteSections(src6, { by: 'material', separate: true }).flatMap(s => s.lines.map(l => l.id));
    expect(pedido).not.toContain('tasa');
    expect(pedido).toContain('placa');
    expect(quoteGroupOptions(src6, 'material').map(o => o.key)).not.toContain('Trámites y tasas');
  });

  it('la explosión trae la cantidad de compra de todos los materiales', () => {
    const r = buildResourceExplosion(src6);
    const by = Object.fromEntries(r.materials.map(m => [m.resourceId, m]));
    expect(by.cp.purchaseQuantity).toBe(15);
    expect(by.cp.commercialUnit).toBe('bolsa de 50 kg');
    expect(by.tasa.purchaseQuantity).toBe(1);
  });
});
