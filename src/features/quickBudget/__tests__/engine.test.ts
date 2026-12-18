import { describe, it, expect } from 'vitest';
import { QUICK_TEMPLATES } from '../templates';
import { buildRows, defaultValues, existingRoof, initialValues, rubroCategory } from '../engine';
import { RUBRO_TEMPLATES } from '../rubroTemplates';
import { INITIAL_RUBROS } from '../../../../constants';
import expected from './excelExpected.json';

describe('Presupuesto rápido · plantillas', () => {
  it('tiene las 10 plantillas con nombre y descripción', () => {
    expect(QUICK_TEMPLATES).toHaveLength(10);
    for (const t of QUICK_TEMPLATES) {
      expect(t.name.length).toBeGreaterThan(3);
      expect(t.description.length).toBeGreaterThan(20);
    }
  });

  it('cada rubro de las plantillas es un rubro oficial (las tareas se cargan ahí)', () => {
    const oficiales = new Set(INITIAL_RUBROS);
    for (const t of [...QUICK_TEMPLATES, ...RUBRO_TEMPLATES])
      for (const r of t.rubros) expect(oficiales.has(rubroCategory(r.rubro)), `${t.name}: ${r.rubro}`).toBe(true);
  });

  it('cada tarea tiene su descripción de qué incluye', () => {
    for (const t of QUICK_TEMPLATES)
      for (const r of t.rubros)
        for (const task of r.tasks) expect(task.includes.length, task.name).toBeGreaterThan(10);
  });

  QUICK_TEMPLATES.forEach((t, i) => {
    it(`${t.name}: cantidades e inclusión iguales a la planilla Excel`, () => {
      // La planilla supone una vivienda con exterior; la app arranca sin exterior (QA obra 5: oficina).
      const v = defaultValues(t);
      if (t.id === 'pintura') v.ext = 1;
      const rows = buildRows(t, v);
      const exp = (expected as [string, number, boolean][][])[i];
      expect(rows.map(r => r.task.name)).toEqual(exp.map(e => e[0]));
      rows.forEach((r, k) => {
        expect(r.quantity, r.task.name).toBeCloseTo(exp[k][1], 2);
        expect(r.included, r.task.name).toBe(exp[k][2]);
      });
    });
  });

  it('ampliación: cada combinación de cubierta y piso da cantidades válidas', () => {
    const t = QUICK_TEMPLATES.find(x => x.id === 'ampliacion')!;
    const counts = new Set<number>();
    for (const cub of [1, 2, 3, 4])
      for (const piso of [1, 2, 3, 4]) {
        const rows = buildRows(t, { ...defaultValues(t), cub, piso });
        rows.forEach(r => expect(Number.isFinite(r.quantity)).toBe(true));
        counts.add(rows.filter(r => r.included).map(r => r.task.name).join('|').length);
      }
    expect(counts.size).toBeGreaterThan(4);
  });
});

describe('valores por defecto según la superficie de la obra', () => {
  const est = RUBRO_TEMPLATES.find(t => t.id === 'rubro-05_estructuras_resistentes')!;

  it('sin superficie quedan los de una vivienda de 70 m²', () => {
    const v = defaultValues(est);
    expect(v.slos).toBe(70);
    expect(v.nc).toBe(12);
  });

  it('para un dormitorio de 12 m² se achican: losa, vigas, columnas y ventanas', () => {
    const v = defaultValues(est, { surface: 12 });
    expect(v.slos).toBe(12);
    expect(v.lvi).toBeCloseTo(1.71, 2);
    expect(v.nc).toBe(5);
    expect(v.nvent).toBe(1);
    expect(v.lenc).toBeCloseTo(14.08, 2);
    expect(v.hc).toBe(2.8);
  });
});

describe('ampliación en planta alta', () => {
  const t = QUICK_TEMPLATES.find(x => x.id === 'ampliacion')!;
  const incluidas = (ubic: number) => buildRows(t, { ...defaultValues(t), ubic }).filter(r => r.included);

  it('no lleva excavación, fundaciones ni aislaciones contra el terreno', () => {
    const names = incluidas(2).map(r => r.task.name);
    for (const n of ['Excavación para zapatas', 'Zapatas aisladas de H°A°', 'Vigas de fundación de H°A°', 'Relleno y compactación interior', 'Capa aisladora horizontal doble'])
      expect(names).not.toContain(n);
    expect(names).toContain('Columnas de H°A°');
  });

  it('el contrapiso va sobre la losa y el volquete solo lleva escombro', () => {
    const rows = incluidas(2);
    const contrapiso = rows.find(r => r.task.code === 'OF-CON-103')!;
    expect(contrapiso.task.name).toBe('Contrapiso de cascote sobre losa');
    expect(rows.find(r => r.task.code === 'OF-DEM-014')!.quantity).toBeCloseTo(0.5, 6);
    expect(incluidas(1).some(r => r.task.code === 'OF-CON-003')).toBe(true);
  });
});

describe('rubro de estructura con techo ya presupuestado', () => {
  const est = RUBRO_TEMPLATES.find(t => t.id === 'rubro-05_estructuras_resistentes')!;

  it('si ya hay chapa, arranca sin losa', () => {
    expect(existingRoof(['Muro de ladrillo', 'Chapa prepintada trapezoidal o sinusoidal'])).toBe('Chapa prepintada trapezoidal o sinusoidal');
    const v = initialValues(est, { surface: 12, existingNames: ['Chapa prepintada trapezoidal o sinusoidal'] });
    expect(v.los).toBe(3);
    const rows = buildRows(est, v).filter(r => r.included).map(r => r.task.name);
    expect(rows).not.toContain('Losa de viguetas pretensadas y ladrillo');
    expect(rows).not.toContain('Capa de compresión de H° con malla');
  });

  it('sin techo en el presupuesto propone la losa como siempre', () => {
    expect(initialValues(est, { existingNames: ['Muro de ladrillo'] }).los).toBe(1);
  });
});

describe('Pintura de vivienda · obra 5 (oficina de 120 m²)', () => {
  const t = QUICK_TEMPLATES.find(x => x.id === 'pintura')!;
  const qty = (v: Record<string, number>, name: string) => buildRows(t, v).find(r => r.task.name === name)!;

  it('toma la superficie de la obra y arranca sin exterior', () => {
    const v = defaultValues(t, { surface: 120 });
    expect(v.sup).toBe(120);
    expect(v.ext).toBe(0);
    expect(qty(v, 'Hidrolavado de fachada').included).toBe(false);
    expect(qty(v, 'Andamio tubular').included).toBe(false);
    expect(qty(v, 'Látex para cielorrasos').quantity).toBe(120);
  });

  it('las paredes medidas reemplazan a las estimadas', () => {
    const v = { ...defaultValues(t, { surface: 120 }), parm: 350 };
    expect(qty(v, 'Látex interior en paredes').quantity).toBe(350);
    expect(qty(v, 'Fijador sellador').quantity).toBe(470);
  });
});
