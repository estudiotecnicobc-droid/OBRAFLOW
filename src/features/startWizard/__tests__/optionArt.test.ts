import { describe, expect, it } from 'vitest';
import { OBRA_TYPES } from '../obraModel';
import { hasOptionArt } from '../optionArt';
import { OPTION_HELP } from '../plainHelp';

describe('dibujos de las opciones', () => {
  it('cada opción de la obra completa tiene su dibujo y su explicación', () => {
    const missing = OBRA_TYPES.flatMap(t => t.inputs.filter(i => i.kind === 'option').flatMap(i => i.options!
      .filter(o => !hasOptionArt(i.key, o.value) || OPTION_HELP[i.key]?.[o.value] === undefined)
      .map(o => `${t.id} ${i.key}:${o.value} ${o.label}`)));
    expect(missing).toEqual([]);
  });
});
