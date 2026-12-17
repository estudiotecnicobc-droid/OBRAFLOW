import { describe, expect, it } from 'vitest';
import { correccionesDelCertificado } from '../certificateCorrections';
import type { Certificate } from '../planningHistoryService';

const cert = (number: number, periodEnd: string, issuedAt: string, status: Certificate['status'] = 'issued') =>
  ({ number, periodEnd, issuedAt, status } as Certificate);
const med = (id: string, measuredOn: string, recordedAt: string, pct: number, supersedes: string | null = null, reason: string | null = null) =>
  ({ id, measuredOn, recordedAt, cumulativePercent: pct, supersedesEntryId: supersedes, correctionReason: reason, nombre: 'Muro' });

describe('correccionesDelCertificado', () => {
  const n1 = cert(1, '2026-11-19', '2026-12-17T15:00:00Z');
  const n2 = cert(2, '2026-12-17', '2026-12-17T16:00:00Z');
  const mediciones = [
    med('a', '2026-11-12', '2026-12-17T14:00:00Z', 30),
    med('b', '2026-11-26', '2026-12-17T14:05:00Z', 60),
    med('c', '2026-11-12', '2026-12-17T15:30:00Z', 25, 'a', 'medición mal tomada'),
  ];

  it('lista en el N° 2 la corrección de una medición ya certificada en el N° 1', () => {
    expect(correccionesDelCertificado(n2, [n1, n2], mediciones, m => m.nombre)).toEqual([
      { nombre: 'Muro', medidoEl: '2026-11-12', antes: 30, despues: 25, motivo: 'medición mal tomada' },
    ]);
  });

  it('el N° 1 no tiene correcciones de certificados anteriores', () => {
    expect(correccionesDelCertificado(n1, [n1, n2], mediciones, m => m.nombre)).toEqual([]);
  });

  it('no cuenta correcciones de mediciones posteriores al cierre anterior ni cargadas después del certificado', () => {
    const otras = [...mediciones,
      med('d', '2026-11-26', '2026-12-17T15:40:00Z', 55, 'b', 'x'),
      med('e', '2026-11-12', '2026-12-17T17:00:00Z', 20, 'c', 'y')];
    expect(correccionesDelCertificado(n2, [n1, n2], otras, m => m.nombre).map(c => c.despues)).toEqual([25]);
  });

  it('un certificado anterior anulado no cuenta como anterior', () => {
    expect(correccionesDelCertificado(n2, [cert(1, '2026-11-19', '2026-12-17T15:00:00Z', 'voided'), n2], mediciones, m => m.nombre)).toEqual([]);
  });
});
