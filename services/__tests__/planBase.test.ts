import { describe, expect, it } from 'vitest';
import { PLAN_BASE_NAME, planBaseRefresh, lineasBaseParaElegir } from '../planBase';
import type { Baseline, Certificate } from '../planningHistoryService';

const base = (number: number, name: string): Baseline => ({
  id: `b${number}`, projectId: 'p', number, name, createdAt: '2026-12-17T00:00:00Z', totalCost: 1,
  scheduleStart: '2026-10-19', scheduleEnd: '2026-11-06', engineVersion: 'v', planRevision: null, priceFactor: 1,
});
const cert = (status: Certificate['status']) => ({ status } as Certificate);

describe('planBaseRefresh', () => {
  it('sin línea base (obra en presupuesto) no hace nada', () => {
    expect(planBaseRefresh([], [])).toBeNull();
  });

  it('sin certificados vuelve a fijar con el nombre del vigente', () => {
    expect(planBaseRefresh([base(2, 'Contrato'), base(1, PLAN_BASE_NAME)], [])).toEqual({ name: 'Contrato' });
  });

  it('con un certificado emitido o aprobado queda congelado', () => {
    expect(planBaseRefresh([base(1, PLAN_BASE_NAME)], [cert('issued')])).toBeNull();
    expect(planBaseRefresh([base(1, PLAN_BASE_NAME)], [cert('approved')])).toBeNull();
  });

  it('un certificado anulado no lo congela', () => {
    expect(planBaseRefresh([base(1, PLAN_BASE_NAME)], [cert('voided')])).toEqual({ name: PLAN_BASE_NAME });
  });

  it('con adicionales en el presupuesto queda congelado (no se meten en el contrato)', () => {
    expect(planBaseRefresh([base(1, PLAN_BASE_NAME)], [], 1)).toBeNull();
    expect(planBaseRefresh([base(1, PLAN_BASE_NAME)], [], 0)).toEqual({ name: PLAN_BASE_NAME });
  });

  it('con avance cargado queda congelado: los cambios del plan son reprogramaciones', () => {
    expect(planBaseRefresh([base(1, PLAN_BASE_NAME)], [], 0, true)).toBeNull();
  });
});

describe('lineasBaseParaElegir', () => {
  const b = (id: string, name: string) => ({ id, name });
  const lista = [b('6', 'Contrato'), b('5', 'Contrato'), b('4', 'Plan Base'), b('3', 'Plan Base'), b('2', 'Plan Base'), b('1', 'Línea base inicial')];
  it('deja la más nueva de cada nombre', () => {
    expect(lineasBaseParaElegir(lista).map(x => x.id)).toEqual(['6', '4', '1']);
  });
  it('la elegida aparece aunque sea una versión vieja', () => {
    expect(lineasBaseParaElegir(lista, '3').map(x => x.id)).toEqual(['6', '4', '3', '1']);
  });
  it('sin nombre cuenta como Plan Base y no distingue mayúsculas', () => {
    expect(lineasBaseParaElegir([b('2', ''), b('1', 'plan base')]).map(x => x.id)).toEqual(['2']);
  });
});
