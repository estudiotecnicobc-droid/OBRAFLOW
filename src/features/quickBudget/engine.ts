import type { QuickRow, QuickTemplate, V } from './types';

/** Superficie de la vivienda para la que están pensados los valores por defecto. */
export const DEFAULT_SURFACE = 70;

export function defaultValues(t: QuickTemplate, ctx?: { surface?: number }): V {
  const s = ctx?.surface && ctx.surface > 0 ? ctx.surface : 0;
  return Object.fromEntries(t.inputs.map(i => {
    if (!s || !i.scale || !i.default) return [i.key, i.default];
    const r = s / DEFAULT_SURFACE;
    const v = i.scale === 'area' ? i.default * r
      : i.scale === 'perimeter' ? i.default * Math.sqrt(r)
      : Math.max(1, Math.round(i.default * r));
    // Las cantidades en unidades van enteras.
    return [i.key, i.unit === 'u' ? Math.max(1, Math.round(v)) : Math.round(v * 100) / 100];
  }));
}

/** Medidas + valores calculados, en el orden en que se definen. */
export function evaluate(t: QuickTemplate, inputs: V): { values: V; labels: Record<string, string> } {
  const values: V = { ...inputs };
  const labels: Record<string, string> = {};
  for (const c of t.calcs) {
    const r = c.fn(values);
    if (typeof r === 'string') labels[c.key] = r;
    else values[c.key] = Number.isFinite(r) ? r : 0;
  }
  return { values, labels };
}

const RUBRO_FIX: Record<string, string> = {
  '05 ESTRUCTURA HA': '05 ESTRUCTURAS RESISTENTES',
  '12 ZÓCALOS': '12 ZOCALOS',
};

/** Rubro de ObraFlow donde se carga la tarea (sin la aclaración de opción). */
export function rubroCategory(rubro: string): string {
  const base = rubro.split(' · ')[0].trim();
  return RUBRO_FIX[base] ?? base;
}

const round2 =(x: number) => Math.round(x * 100) / 100;

export function buildRows(t: QuickTemplate, inputs: V): QuickRow[] {
  const { values } = evaluate(t, inputs);
  return t.rubros.flatMap(({ rubro, tasks }) =>
    tasks.map(base => {
      const task = base.pick ? { ...base, ...base.pick(values) } : base;
      const q = typeof task.qty === 'function' ? task.qty(values) : task.qty;
      const included = typeof task.include === 'function' ? task.include(values) : task.include;
      return { rubro, task, quantity: round2(Math.max(0, Number.isFinite(q) ? q : 0)), included };
    }),
  );
}

/** Tareas que ya son el techo de la obra (cubierta liviana, losa de techo o azotea). */
const ROOF = /chapa|teja|cubierta|membrana|azotea|losa de vigueta|losa maciza|capa de compresi|steel frame|perfiles galvanizados/i;

/** El primer ítem del presupuesto que ya resuelve el techo, si hay alguno. */
export function existingRoof(names: readonly string[]): string | undefined {
  return names.find(n => ROOF.test(n));
}

/**
 * Valores iniciales de un rubro con lo que ya tiene el presupuesto: si la obra ya tiene techo,
 * el rubro de estructura arranca «Sin losa» (una losa más sería otro techo, salvo un entrepiso).
 */
export function initialValues(
  t: QuickTemplate,
  ctx: { surface?: number; existingNames?: readonly string[]; /** Medidas ya calculadas para la obra, por plantilla. */ obra?: Record<string, V> } = {},
): V {
  const v = { ...defaultValues(t, ctx), ...ctx.obra?.[t.id] };
  if (t.id === 'rubro-05_estructuras_resistentes' && existingRoof(ctx.existingNames ?? [])) v.los = 3;
  return v;
}

