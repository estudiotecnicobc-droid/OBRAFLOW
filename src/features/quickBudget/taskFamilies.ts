/**
 * Tareas que hacen el mismo trabajo aunque tengan otro código o nombre: dos ítems de una misma
 * familia en un presupuesto cobran dos veces lo mismo. Una tarea puede estar en varias familias
 * («Pintura látex» ya trae el fijador y el látex de paredes y de cielorraso).
 */
export interface TaskFamily {
  id: string;
  label: string;
  codes: string[];
}

export const TASK_FAMILIES: TaskFamily[] = [
  { id: 'limpieza-final', label: 'limpieza final de obra', codes: ['OF-AUX-002', 'OF-AUX-003'] },
  { id: 'latex-paredes', label: 'látex en paredes interiores', codes: ['OF-PIN-002', 'OF-PIN-004', 'OF-PIN-009'] },
  { id: 'latex-cielorraso', label: 'látex en cielorrasos', codes: ['OF-PIN-001', 'OF-PIN-004', 'OF-PIN-010'] },
  { id: 'fijador', label: 'fijador antes del látex', codes: ['OF-PIN-004', 'OF-PIN-008'] },
];

/**
 * Tareas repetidas del Catálogo ObraFlow: mismo trabajo y mismo análisis con otro nombre. Siguen
 * activas porque las plantillas las usan, pero para elegir a mano se ofrece solo la de la derecha.
 */
export const REPEATED_TASKS: Record<string, string> = {
  'OF-MAM-001': 'OF-MAM-002',
  'OF-DEM-009': 'OF-DEM-008',
  'OF-DEM-014': 'OF-DEM-013',
  'OF-PRE-012': 'OF-PRE-011',
  'OF-REV-003': 'OF-REV-010',
  'OF-REV-004': 'OF-REV-005',
  'OF-REV-013': 'OF-PIN-014',
  'OF-PIS-002': 'OF-PIS-001',
  'OF-ZOC-001': 'OF-ZOC-102',
  'OF-ZOC-002': 'OF-ZOC-102',
  'OF-ELE-009': 'OF-ELE-010',
  'OF-PIN-002': 'OF-PIN-004',
  'OF-PIN-003': 'OF-PIN-012',
  'OF-PIN-011': 'OF-PIN-001',
  'OF-PIN-015': 'OF-PIN-017',
  'OF-PIN-016': 'OF-PIN-017',
};

/** Saca de la lista las repetidas cuya equivalente también está. */
export function withoutRepeated<T extends { code?: string }>(tasks: readonly T[]): T[] {
  const codes = new Set(tasks.map(t => t.code?.trim().toUpperCase()));
  return tasks.filter(t => {
    const keep = REPEATED_TASKS[t.code?.trim().toUpperCase() ?? ''];
    return !keep || !codes.has(keep);
  });
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Nombre sin aclaraciones entre paréntesis: «Limpieza final de obra (global)» → «limpieza final de obra». */
export function baseName(name: string): string {
  return norm(name.replace(/\([^)]*\)/g, ' ')).replace(/\s+/g, ' ').trim();
}

export function familiesOf(code?: string): TaskFamily[] {
  if (!code) return [];
  const c = code.trim().toUpperCase();
  return TASK_FAMILIES.filter(f => f.codes.includes(c));
}

export interface FamilyTask {
  name: string;
  code?: string;
}

/** La familia que comparten dos tareas, o undefined. */
export function sharedFamily(a: FamilyTask, b: FamilyTask): TaskFamily | undefined {
  const fb = new Set(familiesOf(b.code).map(f => f.id));
  return familiesOf(a.code).find(f => fb.has(f.id));
}

/**
 * Hacen el mismo trabajo: mismo código, mismo nombre (sin lo que va entre paréntesis) o la misma
 * familia. Devuelve el motivo para mostrarlo.
 */
export function sameWork(a: FamilyTask, b: FamilyTask): string | undefined {
  if (a.code && b.code && a.code.trim().toUpperCase() === b.code.trim().toUpperCase()) return 'misma tarea';
  if (baseName(a.name) && baseName(a.name) === baseName(b.name)) return 'misma tarea';
  const f = sharedFamily(a, b);
  return f ? f.label : undefined;
}

/** La primera tarea de la lista que hace el mismo trabajo que `task`. */
export function findSameWork<T extends FamilyTask>(task: FamilyTask, list: readonly T[]): { match: T; reason: string } | undefined {
  for (const match of list) {
    const reason = sameWork(task, match);
    if (reason) return { match, reason };
  }
  return undefined;
}
