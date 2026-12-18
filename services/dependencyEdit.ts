import { LinkType, ProjectDependency } from '../types';

export type SetPredecessorResult =
  | { ok: true; dependencies: ProjectDependency[] }
  | { ok: false; reason: 'self' | 'cycle' };

/** true si agregar `newDep` a `deps` cierra un ciclo. */
export function createsCycle(newDep: ProjectDependency, deps: ProjectDependency[]): boolean {
  const graph = new Map<string, string[]>();
  for (const d of [...deps, newDep]) {
    if (!graph.has(d.fromTaskId)) graph.set(d.fromTaskId, []);
    graph.get(d.fromTaskId)!.push(d.toTaskId);
  }
  // Hay ciclo si desde el sucesor se puede volver al predecesor.
  const stack = [newDep.toTaskId];
  const seen = new Set<string>();
  while (stack.length) {
    const node = stack.pop()!;
    if (node === newDep.fromTaskId) return true;
    if (seen.has(node)) continue;
    seen.add(node);
    stack.push(...(graph.get(node) || []));
  }
  return false;
}

/**
 * Reemplaza todas las predecesoras de `itemId` por `predId` (o ninguna si predId está vacío)
 * y devuelve la lista final en una sola operación.
 */
export function setSinglePredecessor(
  deps: ProjectDependency[],
  itemId: string,
  predId: string,
  newId: () => string = () => crypto.randomUUID(),
): SetPredecessorResult {
  const others = deps.filter(d => d.toTaskId !== itemId);
  if (!predId) return { ok: true, dependencies: others };
  if (predId === itemId) return { ok: false, reason: 'self' };
  const dep: ProjectDependency = { id: newId(), fromTaskId: predId, toTaskId: itemId, type: LinkType.FS, lag: 0 };
  if (createsCycle(dep, others)) return { ok: false, reason: 'cycle' };
  return { ok: true, dependencies: [...others, dep] };
}
