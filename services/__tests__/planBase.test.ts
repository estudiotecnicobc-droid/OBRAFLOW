import { describe, expect, it } from 'vitest';
import { PLAN_BASE_NAME, planBaseRefresh } from '../planBase';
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
});
