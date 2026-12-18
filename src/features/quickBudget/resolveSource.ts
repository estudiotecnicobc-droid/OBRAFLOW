import type { MasterTask } from '../../../types';

export type QuickSource = { kind: 'org'; task: MasterTask } | { kind: 'global'; task: MasterTask } | { kind: 'none' };

const norm = (s?: string) => (s ?? '').trim().toLowerCase();

const UNIT_ALIASES: Record<string, string> = { 'm²': 'm2', 'm³': 'm3', u: 'un', unidad: 'un', 'gl.': 'gl', global: 'gl' };
const normUnit = (u?: string) => { const n = norm(u).replace(/\s+/g, ''); return UNIT_ALIASES[n] ?? n; };

/**
 * Busca la tarea de una fila del presupuesto rápido: primero por código (en la empresa y después en el
 * Catálogo ObraFlow) y, si no aparece, por nombre. Por nombre solo sirve una tarea con la misma unidad:
 * «Limpieza final de obra» por m² no reemplaza a la global de la plantilla.
 */
export function makeSourceResolver(orgTasks: MasterTask[], globalTasks: MasterTask[]) {
  const orgByCode = new Map<string, MasterTask>(orgTasks.filter(t => t.code).map(t => [norm(t.code), t]));
  const orgByName = new Map<string, MasterTask>(orgTasks.map(t => [norm(t.name), t]));
  const globByCode = new Map<string, MasterTask>(globalTasks.filter(t => t.code).map(t => [norm(t.code), t]));
  const globByName = new Map<string, MasterTask>(globalTasks.map(t => [norm(t.name), t]));
  return (name: string, code?: string, unit?: string): QuickSource => {
    const sameUnit = (t?: MasterTask) => (t && (!unit || !t.unit || normUnit(t.unit) === normUnit(unit)) ? t : undefined);
    const oc = code ? orgByCode.get(norm(code)) : undefined;
    if (oc) return { kind: 'org', task: oc };
    const gc = code ? globByCode.get(norm(code)) : undefined;
    if (gc) return { kind: 'global', task: gc };
    const on = sameUnit(orgByName.get(norm(name)));
    if (on) return { kind: 'org', task: on };
    const gn = sameUnit(globByName.get(norm(name)));
    if (gn) return { kind: 'global', task: gn };
    return { kind: 'none' };
  };
}
