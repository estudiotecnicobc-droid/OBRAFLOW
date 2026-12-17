/** Nombre que traían las obras creadas antes de 18/12/2026: no es el de ninguna empresa real. */
export const PLACEHOLDER_COMPANY = 'Constructora Ejemplo S.A.';

/**
 * Nombre de la empresa para los documentos (certificado, reportes): el cargado en la obra o,
 * si no hay ninguno (o quedó el de ejemplo), el de la empresa activa.
 */
export function nombreEmpresa(companyName: string | undefined | null, organizationName?: string | null): string {
  const propio = companyName?.trim();
  if (propio && propio !== PLACEHOLDER_COMPANY) return propio;
  return organizationName?.trim() || '';
}
