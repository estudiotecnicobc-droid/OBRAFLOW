import { beforeEach, describe, expect, it, vi } from 'vitest';

// Imita a PostgREST: nunca devuelve más de 1000 filas por pedido y corta sin avisar.
const API_MAX_ROWS = 1000;
let rows: Record<string, any>[] = [];
let failFrom: number | null = null;
let requests = 0;

vi.mock('../supabaseClient', () => ({
  supabase: {
    from: () => {
      let list = [...rows];
      let from = 0;
      let to = Infinity;
      const order: string[] = [];
      const q: any = {
        select: () => q,
        eq: (col: string, v: string) => { list = list.filter(r => r[col] === v); return q; },
        order: (col: string) => { order.push(col); return q; },
        range: (a: number, b: number) => { from = a; to = b; return q; },
        then: (resolve: (r: unknown) => void) => {
          requests++;
          if (failFrom !== null && from >= failFrom) return resolve({ data: null, error: { message: 'sin conexión' } });
          // Sin un orden que desempate, cada pedido puede venir ordenado distinto.
          if (order.includes('id')) {
            list.sort((a, b) => {
              const col = order.find(c => a[c] !== b[c]);
              return col ? (a[col] < b[col] ? -1 : 1) : 0;
            });
          } else if (requests % 2 === 0) list.reverse();
          return resolve({ data: list.slice(from, Math.min(to + 1, from + API_MAX_ROWS)), error: null });
        },
      };
      return q;
    },
  },
}));

import { tasksService } from '../tasksService';

const seed = (n: number, org: string) => Array.from({ length: n }, (_, i) => ({
  // Muchas tareas con la misma fecha: el asistente las crea juntas.
  id: `${org}-${String((i * 7919) % n).padStart(5, '0')}`, organization_id: org, name: `Tarea ${i}`, unit: 'm²',
  created_at: `2026-12-${String(1 + Math.floor(i / 400)).padStart(2, '0')}`,
}));

describe('tasksService.listForOrg', () => {
  beforeEach(() => { rows = []; failFrom = null; requests = 0; });

  it('trae todas las tareas de una empresa con más de 1000, sin repetidas ni faltantes', async () => {
    const mine = seed(2500, 'a');
    rows = [...mine, ...seed(300, 'b')];
    const tasks = await tasksService.listForOrg('a');
    expect(tasks).toHaveLength(2500);
    expect(new Set(tasks.map(t => t.id))).toEqual(new Set(mine.map(r => r.id)));
    expect(tasks.every(t => t.organizationId === 'a')).toBe(true);
  });

  it.each([0, 1, 999, 1000, 1001])('con %i tareas devuelve %i', async n => {
    rows = seed(n, 'a');
    expect(await tasksService.listForOrg('a')).toHaveLength(n);
  });

  it('si falla un pedido avisa, en vez de devolver una lista vacía o incompleta', async () => {
    rows = seed(2500, 'a');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failFrom = 0;
    await expect(tasksService.listForOrg('a')).rejects.toThrow('sin conexión');
    failFrom = 1000;
    await expect(tasksService.listForOrg('a')).rejects.toThrow('sin conexión');
  });
});
