const DISCRETE_UNITS = new Set(['u', 'un', 'unidad', 'rollo', 'bolsa', 'balde', 'barra', 'cartucho', 'lata']);

/** Insumos que se compran por pieza: si no hay unidad comercial, la compra es la cantidad redondeada hacia arriba. */
export function piecePurchase(unit: string, totalQuantity: number): number | undefined {
  if (!DISCRETE_UNITS.has(unit.trim().toLowerCase()) || !(totalQuantity > 0)) return undefined;
  return Math.ceil(totalQuantity - 1e-9);
}

const sinAcentos = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Bolsa en que se venden los aglomerantes cuando el material no tiene unidad comercial cargada:
 * cemento portland de 50 kg, de albañilería de 40 kg y cal de 25 kg (QA obra 6: pedía 729 kg).
 */
export function bagSize(name: string, unit: string): number | undefined {
  if (unit.trim().toLowerCase() !== 'kg') return undefined;
  const n = sinAcentos(name);
  if (/cemento de albanileria|cemento albanileria|plasticor|hidralit/.test(n)) return 40;
  if (/cemento/.test(n)) return 50;
  if (/\bcal\b/.test(n)) return 25;
  return undefined;
}

/** Unidad y factor de compra: la comercial del material o, si no tiene, la bolsa del aglomerante. */
export function purchasePack(mat: { name: string; unit: string; conversionFactor?: number; commercialUnit?: string; commercialFormat?: string }): { factor: number; unit: string } | undefined {
  if (mat.conversionFactor && mat.conversionFactor > 1) {
    return { factor: mat.conversionFactor, unit: mat.commercialUnit || mat.commercialFormat || `${mat.conversionFactor} ${mat.unit}` };
  }
  const bag = bagSize(mat.name, mat.unit);
  return bag ? { factor: bag, unit: `bolsa de ${bag} kg` } : undefined;
}
