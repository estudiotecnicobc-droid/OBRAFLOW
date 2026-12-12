import { describe, expect, it } from 'vitest';
import { estadoSuscripcion, haceCuanto, normalizar, pct } from './adminFormat';
import { isAdminPath } from './adminRoute';

describe('adminFormat', () => {
  const now = new Date('2026-12-05T15:00:00Z');

  it('haceCuanto', () => {
    expect(haceCuanto(null, now)).toBe('nunca');
    expect(haceCuanto('2026-12-05T10:00:00Z', now)).toBe('hoy');
    expect(haceCuanto('2026-12-04T10:00:00Z', now)).toBe('ayer');
    expect(haceCuanto('2026-11-25T10:00:00Z', now)).toBe('hace 10 días');
    expect(haceCuanto('2026-09-01T10:00:00Z', now)).toBe('hace 3 meses');
    expect(haceCuanto('2025-10-01T10:00:00Z', now)).toBe('hace 1 año');
  });

  it('pct', () => {
    expect(pct(1, 4)).toBe('25 %');
    expect(pct(0, 0)).toBe('—');
  });

  it('estadoSuscripcion', () => {
    expect(estadoSuscripcion(null, null, false).label).toBe('Sin suscripción');
    expect(estadoSuscripcion('trialing', '2026-12-01T00:00:00Z', true)).toEqual({ label: 'Prueba vencida', tone: 'warn' });
    expect(estadoSuscripcion('trialing', '2026-12-20T12:00:00Z', false).label).toBe('En prueba hasta 20/12/2026');
    expect(estadoSuscripcion('active', null, false).label).toBe('Paga');
  });

  it('normalizar quita tildes y mayúsculas', () => {
    expect(normalizar('Pérez CONSTRUCCIÓN')).toBe('perez construccion');
  });

  it('isAdminPath', () => {
    expect(isAdminPath('/admin')).toBe(true);
    expect(isAdminPath('/admin/')).toBe(true);
    expect(isAdminPath('/')).toBe(false);
    expect(isAdminPath('/administracion')).toBe(false);
  });
});
