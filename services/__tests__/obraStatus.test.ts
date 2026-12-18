import { describe, expect, it } from 'vitest';
import { curvaEnPorcentaje, fechaEnQueElPlanLlega, resumirObra } from '../obraStatus';
import { CurvePoint, CurveSummary } from '../evmCurve';

const points: CurvePoint[] = [
  { date: '2026-11-02', label: 'Sem 0', PV: 0, EV: 0 },
  { date: '2026-11-09', label: 'Sem 1', PV: 100, EV: 50 },
  { date: '2026-11-16', label: 'Sem 2', PV: 300, EV: 150 },
  { date: '2026-11-23', label: 'Sem 3', PV: 600, EV: null },
  { date: '2026-11-30', label: 'Sem 4', PV: 1000, EV: null },
];

const summary = (planned: number, physical: number, bac = 1000): CurveSummary => ({
  bac, pvToday: bac * planned / 100, evToday: bac * physical / 100, sv: bac * (physical - planned) / 100,
  spi: planned > 0 ? physical / planned : null, plannedPercent: planned, physicalPercent: physical,
});

describe('curvaEnPorcentaje', () => {
  it('pasa los pesos a % de la obra y deja el futuro sin hecho', () => {
    const c = curvaEnPorcentaje(points, 1000);
    expect(c[2]).toMatchObject({ semana: 'Sem 2', fecha: '2026-11-16', plan: 30, hecho: 15 });
    expect(c[3].hecho).toBeNull();
  });
  it('agrega el punto de hoy entre dos semanas', () => {
    const c = curvaEnPorcentaje(points, 1000, { fecha: '2026-11-18', plan: 38.04, hecho: 20 });
    expect(c.map(p => p.fecha)).toEqual(['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-18', '2026-11-23', '2026-11-30']);
    expect(c[3]).toMatchObject({ semana: 'Hoy', plan: 38, hecho: 20 });
    expect(c[4].t).toBeGreaterThan(c[3].t);
  });
  it('si hoy coincide con una semana, la actualiza', () => {
    const c = curvaEnPorcentaje(points, 1000, { fecha: '2026-11-16', plan: 30, hecho: 18 });
    expect(c).toHaveLength(5);
    expect(c[2].hecho).toBe(18);
  });
  it('hoy fuera del plan no agrega puntos', () => {
    expect(curvaEnPorcentaje(points, 1000, { fecha: '2027-01-10', plan: 100, hecho: 90 })).toHaveLength(5);
  });
  it('sin presupuesto no dibuja nada', () => {
    expect(curvaEnPorcentaje(points, 0)).toEqual([]);
  });
});

describe('fechaEnQueElPlanLlega', () => {
  it('interpola entre semanas', () => {
    // 200 está a mitad de camino entre 100 (9-nov) y 300 (16-nov)
    expect(fechaEnQueElPlanLlega(points, 200)).toBe('2026-11-13');
  });
  it('por encima del total devuelve el final del plan', () => {
    expect(fechaEnQueElPlanLlega(points, 5000)).toBe('2026-11-30');
  });
  it('cero o menos devuelve el inicio', () => {
    expect(fechaEnQueElPlanLlega(points, 0)).toBe('2026-11-02');
  });
});

describe('resumirObra', () => {
  it('atrasada: puntos de diferencia y días equivalentes', () => {
    const r = resumirObra({ points, summary: summary(30, 15), today: '2026-11-16' });
    expect(r.estado).toBe('atrasada');
    expect(r.titulo).toBe('La obra va 15 puntos atrasada');
    expect(r.fechaEquivalente).toBe('2026-11-11');
    expect(r.diasDeAtraso).toBe(5);
    expect(r.detalle).toContain('debería estar hecho el 30 %');
    expect(r.detalle).toContain('unos 5 días de atraso');
  });
  it('al día dentro de la tolerancia', () => {
    const r = resumirObra({ points, summary: summary(30, 29), today: '2026-11-16' });
    expect(r.estado).toBe('al_dia');
    expect(r.titulo).toBe('La obra va al día');
  });
  it('adelantada', () => {
    const r = resumirObra({ points, summary: summary(10, 30), today: '2026-11-09' });
    expect(r.estado).toBe('adelantada');
    expect(r.titulo).toBe('La obra va 20 puntos adelantada');
    expect(r.detalle).toContain('días de adelanto');
  });
  it('un solo punto en singular', () => {
    const r = resumirObra({ points, summary: summary(30, 27.6), today: '2026-11-16' });
    expect(r.titulo).toBe('La obra va 2 puntos atrasada');
    const r1 = resumirObra({ points, summary: { ...summary(30, 28), plannedPercent: 30, physicalPercent: 28.9 }, today: '2026-11-16' });
    expect(r1.estado).toBe('al_dia');
  });
  it('sin inicio cuando el plan arranca más adelante', () => {
    const r = resumirObra({ points, summary: summary(0, 0), today: '2026-10-20' });
    expect(r.estado).toBe('sin_inicio');
    expect(r.detalle).toBe('El plan arranca el 02/11.');
  });
  it('sigue sin inicio aunque haya avance cargado antes de la fecha de arranque', () => {
    const r = resumirObra({ points, summary: summary(0, 0.1), today: '2026-10-20' });
    expect(r.estado).toBe('sin_inicio');
    expect(r.detalle).toBe('El plan arranca el 02/11. Ya hay 0,1 % de la obra cargado antes del inicio.');
  });
  it('terminada', () => {
    expect(resumirObra({ points, summary: summary(100, 100), today: '2026-12-10' }).estado).toBe('terminada');
  });
  it('sin datos', () => {
    expect(resumirObra({ points: [], summary: summary(0, 0, 0), today: '2026-11-16' }).estado).toBe('sin_datos');
  });
});
