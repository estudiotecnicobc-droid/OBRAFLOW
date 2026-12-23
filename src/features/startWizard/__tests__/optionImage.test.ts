import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { QUICK_TEMPLATES } from '../../quickBudget/templates';
import { OBRA_TYPES } from '../obraModel';
import { measureImage, obraTypeImage, optionImage, workImage } from '../optionImage';
import { OPTION_HELP } from '../plainHelp';

const PUBLIC = join(process.cwd(), 'public');
const options = OBRA_TYPES.flatMap(t => t.inputs.filter(i => i.kind === 'option').flatMap(i => i.options!.map(o => ({ key: i.key, ...o }))));
/** «No lleva», «queda el actual»: no hay nada para mostrar. */
const NOTHING = new Set(['cor:0', 'tac:0', 'cal:0', 'aa:0', 'gas:3']);

describe('imágenes del asistente', () => {
  it('cada opción tiene su imagen y su explicación', () => {
    const missing = options.filter(o => (!optionImage(o.key, o.value) && !NOTHING.has(`${o.key}:${o.value}`)) || OPTION_HELP[o.key]?.[o.value] === undefined);
    expect(missing.map(o => `${o.key}:${o.value} ${o.label}`)).toEqual([]);
  });

  it('todos los archivos existen y no sobra ninguno', () => {
    const used = new Set([
      ...options.map(o => optionImage(o.key, o.value)),
      ...OBRA_TYPES.flatMap(t => t.inputs.map(i => measureImage(i.key))),
      ...OBRA_TYPES.map(t => obraTypeImage(t.id)),
      ...QUICK_TEMPLATES.map(t => workImage(t.id)),
    ].filter((s): s is string => !!s));
    expect([...used].filter(s => !existsSync(join(PUBLIC, s)))).toEqual([]);
    expect(readdirSync(join(PUBLIC, 'catalogo/asistente')).filter(f => !used.has(`/catalogo/asistente/${f}`))).toEqual([]);
  });
});
