import { CurvePoint, CurveSummary, addCivilDays, parseCivil } from './evmCurve';

/** Diferencia (en puntos de obra) dentro de la cual se considera que la obra va al día. */
export const TOLERANCIA_PUNTOS = 2;

export type EstadoObra = 'sin_datos' | 'sin_inicio' | 'al_dia' | 'atrasada' | 'adelantada' | 'terminada';

export interface ResumenObra {
  estado: EstadoObra;
  /** % de la obra que el plan preveía terminado a hoy. */
  deberia: number;
  /** % de la obra efectivamente hecho (valorizado a costo presupuestado). */
  hecho: number;
  /** hecho − deberia, en puntos. */
  diferencia: number;
  /** Fecha del plan que corresponde a lo hecho (cuándo el plan preveía este avance). */
  fechaEquivalente: string | null;
  /** Días corridos entre hoy y la fecha equivalente (positivo = atraso). */
  diasDeAtraso: number | null;
  titulo: string;
  detalle: string;
}

export interface PuntoPorcentaje {
  semana: string;
  fecha: string;
  /** Fecha en milisegundos, para el eje de tiempo. */
  t: number;
  /** % que debería estar hecho a esa fecha. */
  plan: number;
  /** % hecho a esa fecha (null en el futuro). */
  hecho: number | null;
}

const redondear1 = (v: number) => Math.round(v * 10) / 10;
const fmtPct = (v: number) => `${Math.round(v).toLocaleString('es-AR')} %`;
const fmtFecha = (s: string) => s.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
const diasEntre = (desde: string, hasta: string) =>
  Math.round((parseCivil(hasta).getTime() - parseCivil(desde).getTime()) / 86400000);

/**
 * Curva en % de la obra, para usuarios no técnicos. Si se da `hoy` y cae dentro del plan,
 * se agrega ese punto para que la línea de lo hecho llegue hasta hoy.
 */
export function curvaEnPorcentaje(points: CurvePoint[], bac: number, hoy?: { fecha: string; plan: number; hecho: number }): PuntoPorcentaje[] {
  if (!(bac > 0)) return [];
  const out: PuntoPorcentaje[] = points.map(p => ({
    semana: p.label,
    fecha: p.date,
    t: parseCivil(p.date).getTime(),
    plan: redondear1((p.PV / bac) * 100),
    hecho: p.EV == null ? null : redondear1((p.EV / bac) * 100),
  }));
  if (hoy && out.length > 0 && hoy.fecha > out[0].fecha && hoy.fecha <= out[out.length - 1].fecha) {
    const i = out.findIndex(p => p.fecha >= hoy.fecha);
    const punto = { semana: 'Hoy', fecha: hoy.fecha, t: parseCivil(hoy.fecha).getTime(), plan: redondear1(hoy.plan), hecho: redondear1(hoy.hecho) };
    if (out[i].fecha === hoy.fecha) out[i] = { ...out[i], plan: punto.plan, hecho: punto.hecho };
    else out.splice(i, 0, punto);
  }
  return out;
}

/** Fecha en que el plan acumulado alcanza `objetivo` (en $), interpolando entre semanas. */
export function fechaEnQueElPlanLlega(points: CurvePoint[], objetivo: number): string | null {
  if (points.length === 0) return null;
  if (objetivo <= points[0].PV) return points[0].date;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (b.PV >= objetivo) {
      const tramo = b.PV - a.PV;
      const frac = tramo > 0 ? (objetivo - a.PV) / tramo : 1;
      return addCivilDays(a.date, Math.round(frac * diasEntre(a.date, b.date)));
    }
  }
  return points[points.length - 1].date;
}

export function resumirObra(params: { points: CurvePoint[]; summary: CurveSummary; today: string }): ResumenObra {
  const { points, summary, today } = params;
  const deberia = redondear1(summary.plannedPercent);
  const hecho = redondear1(summary.physicalPercent);
  const diferencia = redondear1(hecho - deberia);
  const base = { deberia, hecho, diferencia, fechaEquivalente: null, diasDeAtraso: null };

  if (!(summary.bac > 0) || points.length === 0) {
    return { ...base, estado: 'sin_datos', titulo: 'Todavía no hay plan para comparar',
      detalle: 'Armá el plan de trabajos en Planificación para ver cómo va la obra.' };
  }
  if (hecho >= 99.95) {
    return { ...base, estado: 'terminada', titulo: 'La obra está terminada', detalle: 'Todo lo presupuestado figura como hecho.' };
  }
  const inicio = points[0].date;
  // Antes de la fecha de inicio la obra no empezó, aunque se haya cargado algo de avance antes.
  if (inicio > today || (deberia <= 0 && hecho <= 0)) {
    const previo = hecho > 0
      ? ` Ya hay ${hecho.toLocaleString('es-AR', { maximumFractionDigits: 1 })} % de la obra cargado antes del inicio.`
      : '';
    return { ...base, estado: 'sin_inicio', titulo: 'La obra todavía no empezó según el plan',
      detalle: (inicio > today ? `El plan arranca el ${fmtFecha(inicio)}.` : 'No hay trabajos previstos ni avance cargado a hoy.') + previo };
  }

  const fechaEquivalente = fechaEnQueElPlanLlega(points, summary.evToday);
  const diasDeAtraso = fechaEquivalente ? diasEntre(fechaEquivalente, today) : null;
  const comparacion = `Hoy debería estar hecho el ${fmtPct(deberia)} de la obra y está hecho el ${fmtPct(hecho)}.`;

  if (Math.abs(diferencia) < TOLERANCIA_PUNTOS) {
    return { ...base, fechaEquivalente, diasDeAtraso, estado: 'al_dia', titulo: 'La obra va al día', detalle: comparacion };
  }
  const puntos = Math.round(Math.abs(diferencia));
  const unidad = puntos === 1 ? 'punto' : 'puntos';
  if (diferencia < 0) {
    const dias = diasDeAtraso != null && diasDeAtraso > 0
      ? ` Lo hecho es lo que el plan preveía para el ${fmtFecha(fechaEquivalente!)}: unos ${diasDeAtraso} días de atraso.`
      : '';
    return { ...base, fechaEquivalente, diasDeAtraso, estado: 'atrasada',
      titulo: `La obra va ${puntos} ${unidad} atrasada`, detalle: comparacion + dias };
  }
  const dias = diasDeAtraso != null && diasDeAtraso < 0
    ? ` Lo hecho es lo que el plan preveía para el ${fmtFecha(fechaEquivalente!)}: unos ${-diasDeAtraso} días de adelanto.`
    : '';
  return { ...base, fechaEquivalente, diasDeAtraso, estado: 'adelantada',
    titulo: `La obra va ${puntos} ${unidad} adelantada`, detalle: comparacion + dias };
}
