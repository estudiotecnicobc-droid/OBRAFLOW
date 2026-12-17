import type { Baseline, Certificate } from './planningHistoryService';

/** Nombre de la línea base que se fija al aprobar el presupuesto. Se puede renombrar después. */
export const PLAN_BASE_NAME = 'Plan Base';

/**
 * Hasta el primer certificado, el Plan Base acompaña al plan: cada vez que se guarda
 * el plan se vuelve a fijar con el mismo nombre que tiene el vigente. Con un certificado
 * emitido (o aprobado) queda congelado y solo cambia con «Fijar».
 * `baselines` viene ordenado de la más nueva a la más vieja, como lo devuelve el servicio.
 */
export function planBaseRefresh(baselines: Baseline[], certificates: Certificate[]): { name: string } | null {
  if (baselines.length === 0) return null;
  if (certificates.some(c => c.status !== 'voided')) return null;
  return { name: baselines[0].name || PLAN_BASE_NAME };
}
