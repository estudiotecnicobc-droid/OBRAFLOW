import { describe, expect, it } from 'vitest';
import { nombreEmpresa, PLACEHOLDER_COMPANY } from '../../utils/companyName';

describe('nombreEmpresa', () => {
  it('usa el de la obra si está cargado', () => {
    expect(nombreEmpresa('Estudio BC', 'Otra')).toBe('Estudio BC');
  });
  it('ignora el nombre de ejemplo y usa el de la empresa', () => {
    expect(nombreEmpresa(PLACEHOLDER_COMPANY, 'Estudio BC')).toBe('Estudio BC');
    expect(nombreEmpresa('', 'Estudio BC')).toBe('Estudio BC');
    expect(nombreEmpresa(undefined, undefined)).toBe('');
  });
});
