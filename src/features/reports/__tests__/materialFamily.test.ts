import { describe, expect, it } from 'vitest';
import { materialFamily, OTROS_MATERIALES } from '../materialFamily';

const fam = (name: string, category?: string) => materialFamily({ name, category });

describe('materialFamily', () => {
  it('respeta la categoría cargada', () => {
    expect(fam('Cemento Portland', 'AGLOMERANTES')).toBe('AGLOMERANTES');
  });

  it('deduce el tipo del nombre, por la palabra principal', () => {
    expect(fam('Cemento Portland')).toBe('Áridos, cementos y cales');
    expect(fam('Caño termofusión 20 mm')).toBe('Sanitarios y agua');
    expect(fam('Caño de gas epoxi 1/2"')).toBe('Gas');
    expect(fam('Caño corrugado 3/4"')).toBe('Electricidad');
    expect(fam('Pintura para piletas (clorocaucho)')).toBe('Pinturas');
    expect(fam('Pileta de patio con rejilla')).toBe('Sanitarios y agua');
    expect(fam('Conducto de chapa galvanizada Ø 15 cm')).toBe('Conductos y ventilación');
    expect(fam('Placa de yeso 12,5 mm estándar')).toBe('Placas, perfilería y siding');
    expect(fam('Cerámica para pared')).toBe('Pisos, revestimientos y pegamentos');
    expect(fam('Frente de placard')).toBe('Maderas, muebles y mesadas');
    expect(fam('Ventana de PVC con DVH')).toBe('Aberturas y vidrios');
    expect(fam('Vidrio arenado o esmerilado')).toBe('Aberturas y vidrios');
  });

  it('lo que no reconoce va a otros materiales', () => {
    expect(fam('Flotante mecánico')).toBe(OTROS_MATERIALES);
  });
});
