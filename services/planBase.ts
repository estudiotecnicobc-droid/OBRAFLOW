import type { Baseline, Certificate } from './planningHistoryService';

/** Nombre de la línea base que se fija al aprobar el presupuesto. Se puede renombrar después. */
export const PLAN_BASE_NAME = 'Plan Base';

/**
 * Hasta el primer certificado, el Plan Base acompaña al plan: cada vez que se guarda
 * el plan se vuelve a fijar con el mismo nombre que tiene el vigente. Con un certificado
 * emitido (o aprobado) queda congelado y solo cambia con «Fijar». También se congela si el
 * presupuesto tiene adicionales (ítems agregados con la obra aprobada): volver a fijarlo los
 * metería en el contrato. Y si la obra ya tiene avance cargado: desde ahí los cambios del plan
 * son reprogramaciones y se comparan contra lo que se planeó.
 * `baselines` viene ordenado de la más nueva a la más vieja, como lo devuelve el servicio.
 */
export function planBaseRefresh(
  baselines: Baseline[], certificates: Certificate[], additionals = 0, hasProgress = false,
): { name: string } | null {
  if (baselines.length === 0) return null;
  if (certificates.some(c => c.status !== 'voided')) return null;
  if (additionals > 0) return null;
  if (hasProgress) return null;
  return { name: baselines[0].name || PLAN_BASE_NAME };
}

/**
 * Líneas base para elegir: la más nueva de cada nombre. El Plan Base se vuelve a fijar solo
 * hasta el primer certificado y cada vez queda una fila nueva (las líneas base no se borran);
 * las versiones anteriores del mismo nombre no se ofrecen. La elegida siempre aparece.
 * `baselines` viene de la más nueva a la más vieja.
 */
export function lineasBaseParaElegir<T extends { id: string; name: string }>(baselines: T[], selectedId?: string | null): T[] {
  const vistos = new Set<string>();
  return baselines.filter(b => {
    const clave = (b.name || PLAN_BASE_NAME).trim().toLocaleLowerCase('es');
    const primera = !vistos.has(clave);
    vistos.add(clave);
    return primera || b.id === selectedId;
  });
}
