import { describe, expect, it } from 'vitest';
import { LinkType, ProjectDependency } from '../../types';
import { createsCycle, setSinglePredecessor } from '../dependencyEdit';

const dep = (id: string, from: string, to: string): ProjectDependency => ({ id, fromTaskId: from, toTaskId: to, type: LinkType.FS, lag: 0 });
let n = 0;
const nextId = () => `new-${++n}`;

describe('setSinglePredecessor', () => {
  it('reemplaza la predecesora anterior sin duplicar', () => {
    const r = setSinglePredecessor([dep('1', 'A', 'C'), dep('2', 'B', 'D')], 'C', 'B', nextId);
    expect(r.ok).toBe(true);
    if (r.ok === false) return;
    expect(r.dependencies.filter(d => d.toTaskId === 'C')).toHaveLength(1);
    expect(r.dependencies.find(d => d.toTaskId === 'C')!.fromTaskId).toBe('B');
    expect(r.dependencies.find(d => d.id === '2')).toBeTruthy();
  });

  it('quita todas las predecesoras de la tarea si se elige «Inicio»', () => {
    const r = setSinglePredecessor([dep('1', 'A', 'C'), dep('2', 'B', 'C'), dep('3', 'A', 'B')], 'C', '', nextId);
    expect(r).toEqual({ ok: true, dependencies: [dep('3', 'A', 'B')] });
  });

  it('rechaza la propia tarea y los ciclos', () => {
    expect(setSinglePredecessor([], 'A', 'A', nextId)).toEqual({ ok: false, reason: 'self' });
    expect(setSinglePredecessor([dep('1', 'A', 'B'), dep('2', 'B', 'C')], 'A', 'C', nextId)).toEqual({ ok: false, reason: 'cycle' });
  });

  it('evalúa el ciclo sin los vínculos que se reemplazan', () => {
    const base = [dep('1', 'A', 'B'), dep('2', 'B', 'C')];
    expect(createsCycle(dep('x', 'C', 'A'), base)).toBe(true);
    // C pasa de depender de B a depender de A: A→B y A→C, sin ciclo.
    const r = setSinglePredecessor(base, 'C', 'A', nextId);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dependencies.map(d => `${d.fromTaskId}>${d.toTaskId}`).sort()).toEqual(['A>B', 'A>C']);
  });
});
