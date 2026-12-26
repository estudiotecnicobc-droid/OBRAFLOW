import { describe, it, expect } from 'vitest';
import { ALL_GROUPS, effectiveGroups, hourCost, salaryFor, workedHoursPerMonth, hoursPerDay, LABOR_SCALE } from '../laborCost';

describe('Mano de obra · costo horario UOCRA', () => {
  it('con todas las cargas reproduce la planilla (216,27 % del salario trabajado)', () => {
    const r = hourCost(1000, ALL_GROUPS);
    const fixed = 1839 / workedHoursPerMonth();
    expect(r.total - fixed).toBeCloseTo(2162.7333, 3);
  });

  it('oficial, Zona A, diciembre 2026: $14.785 por hora', () => {
    const r = hourCost(salaryFor('2026-12', 'A', 'oficial'), ALL_GROUPS);
    expect(Math.round(r.total)).toBe(14785);
    expect(r.salary + r.extras + r.bonusAndCease + r.contributions).toBeCloseTo(r.total, 6);
  });

  it('sin cargas el costo es el salario de la escala', () => {
    const r = hourCost(6831, effectiveGroups('sin', ALL_GROUPS));
    expect(r.total).toBe(6831);
    expect(r.surcharge).toBe(0);
  });

  it('elegir cuáles: sin días pagos baja el aguinaldo y la base de aportes', () => {
    const groups = effectiveGroups('elegir', { ...ALL_GROUPS, dias_pagos: false });
    const full = hourCost(1000, ALL_GROUPS);
    const partial = hourCost(1000, groups);
    expect(partial.extras).toBeCloseTo(1000 * (0.18 + 0.0363), 6);
    expect(partial.bonusAndCease).toBeLessThan(full.bonusAndCease);
    expect(partial.contributions).toBeLessThan(full.contributions);
  });

  it('horas: 8,8 por jornada y 165 por mes', () => {
    expect(hoursPerDay()).toBeCloseTo(8.8, 6);
    expect(workedHoursPerMonth()).toBeCloseTo(165, 6);
  });

  it('la escala sube 1,8 % por mes en enero y febrero (±$1 por redondeo)', () => {
    for (let i = 1; i < LABOR_SCALE.length; i++) {
      const prev = LABOR_SCALE[i - 1].hourly.A;
      const cur = LABOR_SCALE[i].hourly.A;
      cur.forEach((v, k) => expect(Math.abs(v - prev[k] * 1.018)).toBeLessThanOrEqual(1));
    }
  });
});

describe('Mano de obra · asignación de oficios', () => {
  it('reconoce las categorías por el nombre del oficio', async () => {
    const { guessCategory } = await import('../laborCost');
    expect(guessCategory('Oficial albañil')).toBe('oficial');
    expect(guessCategory('Oficial Especializado')).toBe('oficial_especializado');
    expect(guessCategory('Medio oficial')).toBe('medio_oficial');
    expect(guessCategory('Ayudante de obra')).toBe('ayudante');
    expect(guessCategory('Electricista matriculado')).toBeNull();
  });
});
