import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/supabaseClient', () => ({ supabase: {} }));

import { buildProjectReview } from './projectReview';
import { campaignLink } from './TrafficTab';
import { hechoDetalle } from './adminLabels';
import { readCampaign, scrub } from '../usage/usage';

const raw = (over: Record<string, unknown> = {}) => ({
  project: { name: 'Obra', currency: 'ARS', ggd_pct: 0.1, ggi_pct: 0, profit_pct: 0.1, tax_pct: 0.21, surface: 50 },
  items: [
    { id: 'i1', task_id: 't1', quantity: 10 },
    { id: 'i2', task_id: 't2', quantity: 0 },
    { id: 'i3', task_id: 't2', quantity: 1 },
    { id: 'i4', task_id: 'borrada', quantity: 1 },
  ],
  tasks: [
    { id: 't1', name: 'Contrapiso', unit: 'm2', category: 'Contrapisos', labor_cost: 0, daily_yield: 9, fixed_cost: 0 },
    { id: 't2', name: 'Pintura', unit: 'm2', category: 'Pintura', labor_cost: 0, daily_yield: 1, fixed_cost: 0 },
  ],
  yields: [{ task_id: 't1', material_id: 'm1', quantity: 2 }, { task_id: 't1', material_id: 'm2', quantity: 1 }],
  labor_yields: [{ task_id: 't1', labor_category_id: 'l1', quantity: 1 }],
  tool_yields: [], crew_yields: [], tools: [], crews: [],
  materials: [{ id: 'm1', name: 'Cemento', unit: 'kg', cost: 50 }, { id: 'm2', name: 'Arena', unit: 'm3', cost: 0 }],
  labor_categories: [{ id: 'l1', role: 'Oficial', basic_hourly_rate: 100, social_charges_percent: 0, insurance_percent: 0 }],
  ...over,
});

describe('revisión de una obra', () => {
  it('calcula costo y precio de venta como el editor', () => {
    const r = buildProjectReview(raw());
    // materiales 2×50 + mano de obra 100×9/9 = 200 por m² × 10
    expect(r.summary.directCost).toBe(2000);
    expect(r.summary.finalSalePrice).toBeCloseTo(2000 * 1.1 * 1.1 * 1.21, 2);
    expect(r.margenesPorDefecto).toBe(false);
  });
  it('marca ítems sin cantidad, sin precio, repetidos, con insumos en cero y tareas borradas', () => {
    expect(buildProjectReview(raw()).avisos).toEqual({ sin_cantidad: 1, sin_precio: 2, repetido: 2, insumo_sin_precio: 1, tarea_borrada: 1 });
  });
  it('sin márgenes guardados avisa que usa los de ObraFlow', () => {
    expect(buildProjectReview(raw({ project: { name: 'x', ggd_pct: null } })).margenesPorDefecto).toBe(true);
  });
});

describe('medición de uso', () => {
  it('limpia correos, claves y parámetros de los errores', () => {
    expect(scrub('fallo juan.perez@mail.com en https://a.co/x?token=1 eyJhbGci.eyJzdWIi.abc')).toBe('fallo [correo] en https://a.co/x [clave]');
  });
  it('lee la campaña y descarta el propio sitio como origen', () => {
    expect(readCampaign('?utm_source=Instagram&x=1', 'https://www.instagram.com/p/1', 'obraflow.net')).toEqual({ utm_source: 'instagram', ref: 'instagram.com' });
    expect(readCampaign('', 'https://obraflow.net/terminos', 'obraflow.net')).toEqual({});
  });
  it('arma enlaces y textos', () => {
    expect(campaignLink('Instagram', '', 'Lanzamiento Año Nuevo')).toBe('https://obraflow.net/?utm_source=instagram&utm_campaign=lanzamiento-ano-nuevo');
    expect(hechoDetalle('activo', 15, {})).toBe('15 min');
    expect(hechoDetalle('pantalla', 1, { detalle: 'budget' })).toBe('Presupuesto');
  });
});
