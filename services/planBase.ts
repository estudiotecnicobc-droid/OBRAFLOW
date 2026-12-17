import type { Baseline, Certificate } from './planningHistoryService';

/** Nombre de la línea base que se fija al aprobar el presupuesto. Se puede renombrar después. */
export const PLAN_BASE_NAME = 'Plan Base';

/**
 * Hasta el primer certificado, el Plan Base acompaña al plan: cada vez que se guarda
 * el plan se vuelve a fijar con el mismo nombre que tiene el vigente. Con un certificado
 * emitido (o aprobado) queda congelado y solo cambia con «Fijar». También se congela si el
 * presupuesto tiene adicionales (ítems agregados con la obra aprobada): volver a fijarlo los
 * metería en el contrato.
 * `baselines` viene ordenado de la más nueva a la más vieja, como lo devuelve el servicio.
 */
export function planBaseRefresh(
  baselines: Baseline[], certificates: Certificate[], additionals = 0,
): { name: string } | null {
  if (baselines.length === 0) return null;
  if (certificates.some(c => c.status !== 'voided')) return null;
  if (additionals > 0) return null;
  return { name: baselines[0].name || PLAN_BASE_NAME };
}
