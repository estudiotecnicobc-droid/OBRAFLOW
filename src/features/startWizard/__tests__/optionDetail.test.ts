import { describe, expect, it } from 'vitest';
import { OBRA_TYPES } from '../obraModel';
import { OPTION_DETAIL_KEYS, optionDetail } from '../optionDetail';

describe('detalles constructivos del asistente', () => {
  const options = new Set(OBRA_TYPES.flatMap(t => t.inputs.filter(i => i.kind === 'option').flatMap(i => i.options!.map(o => `${i.key}-${o.value}`))));

  it('cada detalle corresponde a una opción que existe y tiene su ficha', () => {
    for (const k of OPTION_DETAIL_KEYS) {
      expect(options.has(k), k).toBe(true);
      const [key, value] = k.split('-');
      expect(optionDetail(key, Number(value)).length, k).toBeGreaterThan(0);
    }
  });

  it('avisa cuando el detalle no es lo que carga el presupuesto', () => {
    expect(optionDetail('fun', 2)[0].nota).toMatch(/viga de fundación/);
    expect(optionDetail('tcu', 4)[0].nota).toMatch(/alfajías/);
  });

  it('sin detalle propio no ofrece uno parecido', () => {
    expect(optionDetail('mext', 1)).toEqual([]);
    expect(optionDetail('fun', 3)).toEqual([]);
    expect(optionDetail('tcu', 2)).toEqual([]);
  });
});
