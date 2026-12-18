// ---------------------------------------------------------------------------
// Plantillas de desdoble: partes típicas en que se ejecuta un ítem del
// presupuesto. Son un punto de partida: el usuario edita nombres, porcentajes
// de costo y días antes de aplicar.
// ---------------------------------------------------------------------------
import { SplitPart } from './taskPlanEdit';

export type SplitTemplateKey = 'hormigon' | 'viguetas' | 'instalacion' | 'muros' | 'revoques' | 'sectores' | 'personalizado';

export interface SplitTemplateInput {
  /** Nombre de la tarea que se desdobla. */
  name: string;
  /** Duración actual de la tarea, en días. */
  durationDays: number;
  /** Cantidad de sectores (solo «sectores»). */
  sectors?: number;
}

export interface SplitTemplate {
  key: SplitTemplateKey;
  label: string;
  description: string;
  build: (input: SplitTemplateInput) => SplitPart[];
}

const days = (total: number, share: number) => Math.max(1, Math.round(total * share));

/** Porcentajes iguales que suman exactamente 100 (el resto va a la última parte). */
export function equalShares(n: number): number[] {
  const base = Math.floor(10000 / n) / 100;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? Math.round((100 - base * (n - 1)) * 100) / 100 : base));
}

export const SPLIT_TEMPLATES: SplitTemplate[] = [
  {
    key: 'hormigon',
    label: 'Hormigón armado',
    description: 'Encofrado, armadura, hormigonado, curado de 7 días corridos y desencofrado',
    build: ({ name, durationDays: d }) => [
      { name: `${name} — encofrado`, kind: 'work', costShare: 25, durationDays: days(d, 0.3) },
      { name: `${name} — armadura`, kind: 'work', costShare: 25, durationDays: days(d, 0.3) },
      { name: `${name} — hormigonado`, kind: 'work', costShare: 45, durationDays: days(d, 0.2) },
      { name: `${name} — curado`, kind: 'wait', costShare: 0, durationDays: 7, calendar: 'calendar' },
      { name: `${name} — desencofrado`, kind: 'work', costShare: 5, durationDays: days(d, 0.2) },
    ],
  },
  {
    key: 'viguetas',
    label: 'Losa de viguetas',
    description: 'Apuntalamiento con viguetas y ladrillos, y armadura e instalaciones. El hormigón es la capa de compresión: el curado va después de ella',
    build: ({ name, durationDays: d }) => [
      { name: `${name} — apuntalamiento, viguetas y ladrillos`, kind: 'work', costShare: 70, durationDays: days(d, 0.6) },
      { name: `${name} — armadura de repartición e instalaciones`, kind: 'work', costShare: 30, durationDays: days(d, 0.4) },
    ],
  },
  {
    key: 'instalacion',
    label: 'Instalación en dos etapas',
    description: 'Instalación gruesa (cañerías empotradas) y terminación (artefactos y conexiones)',
    build: ({ name, durationDays: d }) => [
      { name: `${name} — instalación gruesa`, kind: 'work', costShare: 60, durationDays: days(d, 0.6) },
      { name: `${name} — terminación`, kind: 'work', costShare: 40, durationDays: days(d, 0.4) },
    ],
  },
  {
    key: 'muros',
    label: 'Mampostería por etapas',
    description: 'Replanteo y primera hilada, elevación hasta el nivel de andamio y elevación sobre andamio',
    build: ({ name, durationDays: d }) => [
      { name: `${name} — replanteo y primera hilada`, kind: 'work', costShare: 10, durationDays: days(d, 0.1) },
      { name: `${name} — elevación hasta nivel de andamio`, kind: 'work', costShare: 45, durationDays: days(d, 0.4) },
      { name: `${name} — elevación sobre andamio`, kind: 'work', costShare: 45, durationDays: days(d, 0.5) },
    ],
  },
  {
    key: 'revoques',
    label: 'Revoque grueso y fino',
    description: 'Para revoques completos: grueso, oreado de 7 días corridos y fino',
    build: ({ name, durationDays: d }) => [
      { name: `${name} — grueso`, kind: 'work', costShare: 60, durationDays: days(d, 0.55) },
      { name: `${name} — oreado antes del fino`, kind: 'wait', costShare: 0, durationDays: 7, calendar: 'calendar' },
      { name: `${name} — fino`, kind: 'work', costShare: 40, durationDays: days(d, 0.45) },
    ],
  },
  {
    key: 'sectores',
    label: 'Por sectores o plantas',
    description: 'Reparte la cantidad en partes iguales (por ejemplo, planta baja y planta alta)',
    build: ({ name, durationDays: d, sectors = 2 }) => {
      const n = Math.max(2, Math.min(10, Math.round(sectors)));
      return equalShares(n).map((share, i) => ({
        name: `${name} — sector ${i + 1}`,
        kind: 'work' as const,
        costShare: share,
        durationDays: days(d, share / 100),
        shareQuantity: true,
      }));
    },
  },
  {
    key: 'personalizado',
    label: 'Partes a mano',
    description: 'Dos partes para completar a mano; se pueden sumar esperas e hitos',
    build: ({ name, durationDays: d }) => [
      { name: `${name} — parte 1`, kind: 'work', costShare: 50, durationDays: days(d, 0.5) },
      { name: `${name} — parte 2`, kind: 'work', costShare: 50, durationDays: days(d, 0.5) },
    ],
  },
];

const JOISTS = /vigueta/i;
const CONCRETE = /hormig|h[°º]\s*a[°º]?|\blosa|\bviga|\bcolumna|\bplatea|encadenado|\bbases?\b|tronco/i;
const INSTALLATION = /instalaci|cañer|sanitari|cloacal|pluvial|el[eé]ctric|\bgas\b|agua fr[ií]a|agua caliente|termofusi/i;
const MASONRY = /mamposter|\bmuros?\b|tabique|ladrillo|bloque/i;
/** Revoque que incluye grueso y fino en el mismo ítem. */
const FULL_PLASTER = /revoque.*(completo|grueso y fino|a la cal|terminad)|jaharro y enlucido/i;

/** Plantillas en orden de conveniencia para una tarea: primero las que le corresponden por nombre. */
export function suggestTemplates(name: string): SplitTemplate[] {
  const first: SplitTemplateKey[] = [];
  if (JOISTS.test(name)) first.push('viguetas');
  if (CONCRETE.test(name)) first.push('hormigon');
  if (INSTALLATION.test(name)) first.push('instalacion');
  if (MASONRY.test(name) && !CONCRETE.test(name)) first.push('muros');
  if (FULL_PLASTER.test(name)) first.push('revoques');
  const order: SplitTemplateKey[] = [...first, 'sectores', 'personalizado', 'hormigon', 'instalacion', 'muros', 'revoques'];
  // «Losa de viguetas» solo se ofrece para losas de viguetas.
  return [...new Set(order)].map(k => SPLIT_TEMPLATES.find(t => t.key === k)!);
}
