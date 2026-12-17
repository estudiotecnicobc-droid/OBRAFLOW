import type { Certificate } from './planningHistoryService';

interface Medicion {
  id: string;
  measuredOn: string;
  recordedAt: string;
  cumulativePercent: number;
  supersedesEntryId: string | null;
  correctionReason: string | null;
}

export interface CorreccionCertificada {
  nombre: string;
  medidoEl: string;
  antes: number;
  despues: number;
  motivo: string;
}

/**
 * Correcciones de mediciones que ya estaban certificadas y entran como diferencia en `cert`:
 * corrigen una medición con fecha hasta el cierre del certificado vigente anterior, y se
 * cargaron después de emitirlo y antes de emitir `cert`.
 */
export function correccionesDelCertificado<T extends Medicion>(
  cert: Certificate,
  certificados: Certificate[],
  mediciones: T[],
  nombreDe: (m: T) => string,
): CorreccionCertificada[] {
  const anterior = certificados
    .filter(c => c.status !== 'voided' && c.number < cert.number)
    .sort((a, b) => b.number - a.number)[0];
  if (!anterior) return [];
  const porId = new Map(mediciones.map(m => [m.id, m]));
  const t = (s: string) => Date.parse(s);
  return mediciones
    .filter(m => m.supersedesEntryId
      && m.measuredOn <= anterior.periodEnd.slice(0, 10)
      && t(m.recordedAt) > t(anterior.issuedAt)
      && t(m.recordedAt) <= t(cert.issuedAt))
    .map(m => ({
      nombre: nombreDe(m),
      medidoEl: m.measuredOn,
      antes: porId.get(m.supersedesEntryId!)?.cumulativePercent ?? 0,
      despues: m.cumulativePercent,
      motivo: m.correctionReason ?? '',
    }))
    .sort((a, b) => a.medidoEl.localeCompare(b.medidoEl) || a.nombre.localeCompare(b.nombre));
}
