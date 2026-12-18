import type { ProjectPlan } from '../types';

/** Medición mínima para saber el avance vigente y la fecha de la última. */
export interface MedicionBase {
  id: string;
  measuredOn: string;
  recordedAt: string;
  cumulativePercent: number;
  supersedesEntryId?: string | null;
}

export interface ItemParaAvance {
  id: string;
  taskName: string;
  category: string;
  unit: string;
  quantity: number;
  progress: number;
  /** Costo total del ítem. 0: sin precio (su avance no pesa en la obra ni se certifica). */
  totalCost?: number;
}

export interface FilaAvance {
  tipo: 'tarea' | 'item';
  id: string;
  nombre: string;
  rubro: string;
  unidad: string;
  cantidad: number;
  porcentaje: number;
  ultimaMedicion: string | null;
  hito: boolean;
  /** Ítems del presupuesto que mueve (tareas del plan). */
  itemIds: string[];
  /** Trabajo sin precio: se puede medir, pero no suma al avance de la obra ni se certifica. */
  sinPrecio: boolean;
}

export type FiltroAvance = 'todas' | 'pendientes' | 'en_curso' | 'terminadas';

/** Última medición vigente (no corregida) por clave. */
export function ultimaMedicionPor<T extends MedicionBase>(entries: T[], clave: (e: T) => string): Map<string, T> {
  const corregidas = new Set(entries.map(e => e.supersedesEntryId).filter(Boolean) as string[]);
  const ultima = new Map<string, T>();
  for (const e of entries) {
    if (corregidas.has(e.id)) continue;
    const k = clave(e);
    const prev = ultima.get(k);
    if (!prev || `${e.measuredOn}|${e.recordedAt}` > `${prev.measuredOn}|${prev.recordedAt}`) ultima.set(k, e);
  }
  return ultima;
}

const SIN_RUBRO = 'Sin rubro';

export function filasDesdeItems(items: ItemParaAvance[], entries: (MedicionBase & { budgetItemId: string })[]): FilaAvance[] {
  const ultima = ultimaMedicionPor(entries, e => e.budgetItemId);
  return items.map(i => ({
    tipo: 'item' as const,
    id: i.id,
    nombre: i.taskName,
    rubro: i.category || SIN_RUBRO,
    unidad: i.unit,
    cantidad: i.quantity,
    porcentaje: i.progress || 0,
    ultimaMedicion: ultima.get(i.id)?.measuredOn ?? null,
    hito: false,
    itemIds: [i.id],
    sinPrecio: i.totalCost !== undefined && i.totalCost <= 0,
  }));
}

/**
 * Tareas del plan que se miden (trabajos e hitos; las esperas no) y, aparte, los ítems
 * que quedaron fuera del plan pero tienen costo, que se miden por ítem.
 */
export function filasDesdePlan(
  plan: ProjectPlan,
  items: ItemParaAvance[],
  taskEntries: (MedicionBase & { taskId: string })[],
  itemEntries: (MedicionBase & { budgetItemId: string })[],
): FilaAvance[] {
  const ultima = ultimaMedicionPor(taskEntries, e => e.taskId);
  // Mediciones por ítem cargadas antes de guardar el plan de tareas: si la tarea es el ítem
  // entero (una tarea, un ítem), su avance es el del ítem hasta que se mida la tarea.
  const ultimaItem = ultimaMedicionPor(itemEntries, e => e.budgetItemId);
  const tareasPorItem = new Map<string, number>();
  plan.allocations.forEach(a => tareasPorItem.set(a.budgetItemId, (tareasPorItem.get(a.budgetItemId) ?? 0) + 1));
  const itemsPorId = new Map(items.map(i => [i.id, i]));
  const porTarea = new Map<string, string[]>();
  plan.allocations.forEach(a => porTarea.set(a.taskId, [...(porTarea.get(a.taskId) ?? []), a.budgetItemId]));

  const tareas: FilaAvance[] = [...plan.tasks]
    .filter(t => t.kind !== 'wait')
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(t => {
      const ids = porTarea.get(t.id) ?? [];
      const primerItem = ids.length ? itemsPorId.get(ids[0]) : undefined;
      const u = ultima.get(t.id)
        ?? (ids.length === 1 && tareasPorItem.get(ids[0]) === 1 ? ultimaItem.get(ids[0]) : undefined);
      return {
        tipo: 'tarea' as const,
        id: t.id,
        nombre: t.name,
        rubro: t.rubro || primerItem?.category || SIN_RUBRO,
        unidad: t.workUnit ?? '',
        cantidad: t.kind === 'work' ? t.workQuantity ?? 0 : 0,
        porcentaje: u?.cumulativePercent ?? 0,
        ultimaMedicion: u?.measuredOn ?? null,
        hito: t.kind === 'milestone',
        itemIds: ids,
        sinPrecio: t.kind === 'work' && ids.length > 0
          && ids.every(id => { const c = itemsPorId.get(id)?.totalCost; return c !== undefined && c <= 0; }),
      };
    });

  const excluidos = new Set(plan.exclusions.map(e => e.budgetItemId));
  const fuera = filasDesdeItems(items.filter(i => excluidos.has(i.id)), itemEntries)
    .map(f => ({ ...f, rubro: `${f.rubro} · fuera del plan` }));
  return [...tareas, ...fuera];
}

/** Minúsculas y sin acentos: «latex» encuentra «Látex». */
export const normalizarBusqueda = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

export function filtrarFilas(filas: FilaAvance[], filtro: FiltroAvance, texto: string): FilaAvance[] {
  const q = normalizarBusqueda(texto.trim());
  return filas.filter(f => {
    if (filtro === 'pendientes' && f.porcentaje > 0) return false;
    if (filtro === 'en_curso' && (f.porcentaje <= 0 || f.porcentaje >= 100)) return false;
    if (filtro === 'terminadas' && f.porcentaje < 100) return false;
    return !q || normalizarBusqueda(f.nombre).includes(q) || normalizarBusqueda(f.rubro).includes(q);
  });
}

export function agruparPorRubro(filas: FilaAvance[]): [string, FilaAvance[]][] {
  const grupos = new Map<string, FilaAvance[]>();
  filas.forEach(f => grupos.set(f.rubro, [...(grupos.get(f.rubro) ?? []), f]));
  return [...grupos];
}

/**
 * Mediciones que ya no cuentan: las corregidas explícitamente y las que tienen otra posterior
 * con la misma fecha de medición (la última registrada manda, igual que en la base). Pasa con el
 * avance que se deriva al ítem al corregir la medición de una tarea.
 */
export function medicionesReemplazadas(entries: MedicionBase[]): Map<string, 'corregida' | 'reemplazada'> {
  const out = new Map<string, 'corregida' | 'reemplazada'>();
  entries.forEach(e => { if (e.supersedesEntryId) out.set(e.supersedesEntryId, 'corregida'); });
  const vigentes = entries.filter(e => !out.has(e.id));
  for (const e of vigentes) {
    if (vigentes.some(o => o.id !== e.id && o.measuredOn === e.measuredOn && o.recordedAt > e.recordedAt)) {
      out.set(e.id, 'reemplazada');
    }
  }
  return out;
}

/**
 * Ítems cuyo avance no tiene respaldo en el historial con fecha: se cargó en la tabla
 * (antes de que existiera el registro con fecha) y no aparece en la curva.
 */
export function avanceSinFecha(items: ItemParaAvance[], entries: (MedicionBase & { budgetItemId: string })[]): ItemParaAvance[] {
  const ultima = ultimaMedicionPor(entries, e => e.budgetItemId);
  return items.filter(i => {
    const p = i.progress || 0;
    if (p <= 0) return false;
    // Un ítem sin costo no mueve la curva ni se certifica: avisar de él confunde.
    if (i.totalCost !== undefined && !(i.totalCost > 0)) return false;
    const u = ultima.get(i.id);
    return !u || Math.abs(u.cumulativePercent - p) > 0.005;
  });
}
