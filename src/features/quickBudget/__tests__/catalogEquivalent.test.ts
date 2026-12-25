import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MasterTask } from '../../../../types';
import { CATALOG_EQUIVALENT, makeSourceResolver } from '../resolveSource';
import { RUBRO_TEMPLATES } from '../rubroTemplates';

const task = (code: string, name: string, unit: string) => ({ id: code, code, name, unit }) as MasterTask;

describe('tareas de pintura que el catálogo tiene con otro código', () => {
  it('se resuelven con la equivalente', () => {
    const resolve = makeSourceResolver([], [task('OF-PIN-202', 'Pintura de escaleras y barandas metálicas', 'ml')]);
    expect(resolve('Esmalte en barandas', 'OF-PIN-144', 'ml')).toMatchObject({ kind: 'global', task: { code: 'OF-PIN-202' } });
    expect(resolve('Esmalte en zócalos de madera', 'OF-PIN-141', 'ml').kind).toBe('none');
  });

  it('todas las del rubro 34 desde OF-PIN-128 tienen equivalente o vienen en la migración', () => {
    const sql = readFileSync(join(process.cwd(), 'supabase/migrations/20261225100000_catalogo_pintura.sql'), 'utf8');
    const codes = RUBRO_TEMPLATES.find(t => t.name.startsWith('34'))!.rubros.flatMap(r => r.tasks.map(t => t.code!)).filter(c => /^OF-PIN-1(2[89]|[345]\d)$/.test(c));
    expect(codes).toHaveLength(23);
    expect(codes.filter(c => !CATALOG_EQUIVALENT[c] && !sql.includes(`('${c}', '`))).toEqual([]);
  });
});
