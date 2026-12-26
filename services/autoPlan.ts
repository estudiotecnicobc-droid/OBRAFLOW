// ---------------------------------------------------------------------------
// autoPlan — arma los vínculos del plan de trabajos a partir del presupuesto.
//
// Dentro de cada rubro las tareas se encadenan Fin-Comienzo en el orden del
// presupuesto (una cuadrilla por rubro). Entre rubros se usa una secuencia
// constructiva típica: el primer ítem de un rubro empieza cuando terminan los
// rubros que lo preceden. Las instalaciones se parten en dos etapas: la gruesa
// (cañerías, cableado, conductos) antes de los revoques y la de terminación
// (artefactos, griferías, tableros, equipos, pruebas) después de pisos y
// revestimientos. Con mampostería portante los muros van antes que la
// estructura de H.A. (losa), y los revoques esperan a la losa.
// En remodelaciones, las protecciones, el vaciado del ambiente y los cortes de
// servicios (rubro 02) van antes de demoler; el rebaje de puertas, después del
// piso nuevo; la limpieza final va al final de todo.
// ---------------------------------------------------------------------------
import { LinkType, ProjectDependency } from '../types';

export interface AutoPlanItem {
  id: string;
  /** Rubro oficial, por ejemplo "23 INSTALACIÓN SANITARIA". */
  rubro: string;
  name: string;
  /** Días hábiles de trabajo (con los frentes elegidos). Sin dato, la tarea no se solapa. */
  days?: number;
}

type Pred = string | [string, LinkType, number];

/** Trabajos previos: protecciones y cortes de servicios que van antes de demoler. */
export const PREVIOS_NODE = '00';
/** Cierre de obra: va después de todo lo demás. */
export const FINAL_NODE = 'fin';
const PREVIOS = /protecci[oó]n|retiro y reubicaci[oó]n de muebles|vaciado del ambiente|corte (?:y anulaci[oó]n )?(?:provisori[oa] )?de (?:gas|agua|luz|energ)|anulaci[oó]n provisoria|desconexi[oó]n|apuntalamiento|vallado|cerco perimetral|relevamiento|informe t[eé]cnico|aviso de obra|permiso|silleta|cateo|anclaje|l[ií]nea de vida|andamio/i;
const FINAL = /limpieza final|retiro de protecciones|entrega de obra/i;
/** Relleno interior: va después de las fundaciones, aunque sea del rubro 03. */
export const RELLENO_NODE = '03r';
const RELLENO = /relleno/i;
/** Capa aisladora horizontal: antes de levantar los muros. */
export const CAPA_NODE = '07h';
const CAPA = /capa aisladora|aislaci[oó]n horizontal|caj[oó]n hidr[oó]fugo/i;
/** Aislación bajo contrapiso: antes del contrapiso. */
export const BAJO_CONTRAPISO_NODE = '07c';
const BAJO_CONTRAPISO = /bajo (?:el )?(?:contrapiso|piso)/i;
/** Rebaje y ajuste de puertas por el piso nuevo: después de colocar el piso. */
export const AJUSTE_PUERTAS_NODE = '18p';
const AJUSTE_PUERTAS = /rebaje|ajuste de puertas/i;

const INST = ['22', '23', '24', '25', '26', '27', '28', '29', '36', '37'];
const INST_A = INST.map(r => r + 'a');

/** Rubros (o etapas de instalación) que deben terminar antes de empezar cada rubro. */
const PREDECESSORS: Record<string, Pred[]> = {
  '01': [PREVIOS_NODE],
  '02': ['01'],
  '03': ['02'],
  '04': ['03'],
  '05': ['04'],
  [RELLENO_NODE]: ['04'],
  [CAPA_NODE]: ['04'],
  [BAJO_CONTRAPISO_NODE]: [RELLENO_NODE],
  '06': ['05', CAPA_NODE],
  '07': [['06', LinkType.SS, 1]],
  '16': ['05', '06'],
  '19': ['06'],
  ...Object.fromEntries(INST_A.map(r => [r, ['06']])),
  '08': ['06', '07', ...INST_A],
  '15': ['06', '26a'],
  '13': ['16', '22a', '23a', '26a', '28a', '29a'],
  '09': ['08', BAJO_CONTRAPISO_NODE],
  '10': ['09'],
  '17': ['08'],
  '18': ['08'],
  [AJUSTE_PUERTAS_NODE]: ['11'],
  '20': ['17'],
  '21': ['18'],
  '14': ['10'],
  '11': ['10'],
  '12': ['11'],
  '32': ['11'],
  '33': ['17', '18'],
  '34': ['11', '13', '14', '15'],
  ...Object.fromEntries(INST.map(r => [r + 'b', [r + 'a', '11', '14']])),
  '30': ['14', '23b'],
  '31': ['14'],
  '35': ['16'],
  '38': ['34', '35', ...INST.map(r => r + 'b')],
  // Rubros de apoyo que también son trabajos: mezclas y hormigones con la estructura,
  // membranas con la cubierta, sellados al final, después de colocar muebles y artefactos.
  '91': ['04'],
  '92': ['04'],
  '93': ['16', '06'],
  '94': ['14', '30', '31', ...INST.map(r => r + 'b')],
};

/** Cambios a la secuencia cuando los muros son portantes: muros → losa → revoques. */
const LOAD_BEARING_PREDECESSORS: Record<string, Pred[]> = {
  '06': ['04', CAPA_NODE],
  '05': ['06'],
  '08': ['05', '06', '07', ...INST_A],
};

export interface AutoPlanOptions {
  /** Mampostería portante: los muros se levantan antes de la losa. */
  loadBearing?: boolean;
  /**
   * Solapar tareas que se hacen por sectores (por defecto, sí): dentro de esos rubros la tarea
   * siguiente arranca cuando la anterior avanzó un tercio y no termina antes que ella, y la
   * instalación gruesa arranca con la primera cara de los tabiques.
   */
  overlap?: boolean;
}

/**
 * Rubros que se trabajan por sectores: mampostería y tabiques, revoques, contrapisos, carpetas,
 * pisos, cielorrasos, revestimientos y pintura.
 */
export const OVERLAP_NODES = new Set(['06', '08', '09', '10', '11', '13', '14', '34']);

/**
 * Rubros que admiten más de un frente (cuadrilla) a la vez: los que se hacen por sectores y las
 * instalaciones. La estructura, las fundaciones y las demoliciones no.
 */
export const CREW_NODES = new Set([...OVERLAP_NODES, '12', '15', '07', ...INST.flatMap(r => [r + 'a', r + 'b'])]);

/**
 * Días corridos que espera la tarea siguiente desde que empieza la anterior: un tercio de su
 * duración en días hábiles. Con menos de 3 días no conviene solapar (null: va en serie).
 */
export function overlapLag(days?: number): number | null {
  if (!days || days < 3) return null;
  return Math.max(1, Math.round((days / 3) * 7 / 5));
}

/** Arranque con la tarea anterior: la instalación gruesa con la primera cara de los tabiques. */
const AUTO_LAG = -1;
const OVERLAP_PREDECESSORS: Record<string, Pred[]> = Object.fromEntries(INST_A.map(r => [r, [['06', LinkType.SS, AUTO_LAG]]]));

/** Sistema constructivo o tipo de estructura de muros portantes. */
export const isLoadBearing = (project: { constructionSystem?: string; structureType?: string }): boolean =>
  /portante/i.test(project.constructionSystem ?? '') || /portante/i.test(project.structureType ?? '');

/** Orden en que se listan los rubros en la vista previa. */
export const PLAN_ORDER = [
  PREVIOS_NODE, '01', '02', '03', '04', RELLENO_NODE, CAPA_NODE, BAJO_CONTRAPISO_NODE, '05', '06', '07', '16', '19', ...INST_A, '08', '15', '13', '09', '10', '17', '18', '20',
  '21', '14', '11', '12', AJUSTE_PUERTAS_NODE, '32', '33', '34', ...INST.map(r => r + 'b'), '30', '31', '35', '38', '90', '91', '92', '93', '94', '95', FINAL_NODE,
];

const STAGE_B = /coloc|artefact|grifer|tablero|luminar|aplique|timbre|ventilador|equipo|prueba|termotanque|calef[oó]n|caldera|calefactor|estufa|termostato|split|radiador|bomba|motor|grupo electr|panel|ascensor|puesta en marcha|portero|c[aá]maras? de seguridad|sensor|central|rack|punto de acceso|grabador|dom[oó]tica|control de acceso|ensayo|habilitaci|inodoro|bidet|lavatorio|plato de ducha|ba[ñn]era|pileta de lavar|mampara|canilla|accesorios|matafuego|luz de emergencia|cartel|detector|rejilla|mingitorio|ducha accesible|sirena|cable canal|sobretensi|cargador|iluminaci[oó]n exterior|montacargas|plataforma elevadora|levadizo|cortina de aire/i;
/** Lo que se hace con la obra gruesa aunque el nombre parezca de terminación. */
const STAGE_A = /preinstalaci|conducto|ca[ñn]er[ií]a|desag[uü]e|distribuci|boca|c[aá]mara de inspecci|c[aá]mara s[eé]ptica|pozo/i;

/** Gastos que duran toda la obra: no se encadenan y se estiran a todo el plazo. */
const OVERHEAD = /seguro|seguridad e higiene|ba[ñn]o qu[ií]mico|alquiler|vigilancia|sereno|limpieza peri[oó]dica|agua y energ[ií]a|direcci[oó]n de obra|conducci[oó]n|jefe de obra|cartel de obra|obrador|coordinaci[oó]n de gremios|probetas|escalera provisoria/i;
export const OVERHEAD_NODE = 'gen';

/** Nodo del plan al que pertenece una tarea: "23a", "23b", "gen" o el número de rubro. */
export function planNode(item: AutoPlanItem): string {
  const num = item.rubro.trim().slice(0, 2);
  if (FINAL.test(item.name)) return FINAL_NODE;
  if (['01', '02'].includes(num) && PREVIOS.test(item.name)) return PREVIOS_NODE;
  if (OVERHEAD.test(item.name) || ['90', '95'].includes(num)) return OVERHEAD_NODE;
  if (!/^\d\d$/.test(num)) return 'otros';
  if (num === '03' && RELLENO.test(item.name)) return RELLENO_NODE;
  if (num === '07' && CAPA.test(item.name)) return CAPA_NODE;
  if (num === '07' && BAJO_CONTRAPISO.test(item.name)) return BAJO_CONTRAPISO_NODE;
  if (num === '18' && AJUSTE_PUERTAS.test(item.name)) return AJUSTE_PUERTAS_NODE;
  if (INST.includes(num)) return num + (STAGE_B.test(item.name) && !STAGE_A.test(item.name) ? 'b' : 'a');
  return num;
}

/** Orden de la vista previa según el sistema constructivo. */
export function planOrderFor(options: AutoPlanOptions = {}): string[] {
  if (!options.loadBearing) return PLAN_ORDER;
  const order = PLAN_ORDER.filter(n => n !== '05');
  order.splice(order.indexOf('06') + 1, 0, '05');
  return order;
}

export function buildAutoPlan(items: AutoPlanItem[], newId: () => string, options: AutoPlanOptions = {}): ProjectDependency[] {
  const overlap = options.overlap !== false;
  const predecessors = {
    ...PREDECESSORS,
    ...(options.loadBearing ? LOAD_BEARING_PREDECESSORS : {}),
    ...(overlap ? OVERLAP_PREDECESSORS : {}),
  };
  const groups = new Map<string, AutoPlanItem[]>();
  for (const it of items) {
    const n = planNode(it);
    if (!groups.has(n)) groups.set(n, []);
    groups.get(n)!.push(it);
  }
  // Sin edificio (ni cubierta, contrapisos, carpetas, pisos, cielorrasos ni revestimientos), las
  // obras exteriores son un frente aparte: una vereda no espera al muro de la misma obra (QA obra 6).
  if (!['09', '10', '11', '13', '14', '16'].some(n => groups.has(n))) predecessors['35'] = ['01', '02'];

  const deps: ProjectDependency[] = [];
  const link = (from: string, to: string, type: LinkType = LinkType.FS, lag = 0) =>
    deps.push({ id: newId(), fromTaskId: from, toTaskId: to, type, lag });

  groups.delete(OVERHEAD_NODE);

  // 1. Dentro de cada rubro, en serie; en los que se hacen por sectores, solapadas.
  groups.forEach((list, node) => {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      const lag = overlap && OVERLAP_NODES.has(node) ? overlapLag(a.days) : null;
      if (lag === null) { link(a.id, b.id); continue; }
      link(a.id, b.id, LinkType.SS, lag);
      // Y no termina antes que la anterior: no se pinta el látex de un sector sin fijador.
      link(a.id, b.id, LinkType.FF, 1);
    }
  });

  // 2. Entre rubros. Si un rubro predecesor no está en el presupuesto, se usan sus propios predecesores.
  const resolve = (pred: Pred, seen: Set<string>): [string, LinkType, number][] => {
    const [node, type, lag] = typeof pred === 'string' ? [pred, LinkType.FS, 0] : pred;
    if (groups.has(node)) return [[node, type, lag]];
    if (seen.has(node)) return [];
    seen.add(node);
    return (predecessors[node] ?? []).flatMap(p => resolve(p, seen));
  };

  groups.forEach((list, node) => {
    const first = list[0];
    const done = new Set<string>();
    for (const pred of predecessors[node] ?? []) {
      for (const [p, type, lag] of resolve(pred, new Set([node]))) {
        if (p === node || done.has(p)) continue;
        done.add(p);
        const plist = groups.get(p)!;
        if (lag === AUTO_LAG) {
          // Arranca cuando la primera tarea del rubro anterior avanzó un tercio; si es corta, al terminar el rubro.
          const auto = overlapLag(plist[0].days);
          if (auto === null) link(plist[plist.length - 1].id, first.id);
          else link(plist[0].id, first.id, LinkType.SS, auto);
          continue;
        }
        const from = type === LinkType.SS ? plist[0] : plist[plist.length - 1];
        link(from.id, first.id, type, lag);
      }
    }
  });

  // 3. El cierre de obra espera a que termine todo lo demás.
  const fin = groups.get(FINAL_NODE);
  if (fin) groups.forEach((list, node) => { if (node !== FINAL_NODE) link(list[list.length - 1].id, fin[0].id); });

  return deps;
}

export interface CrewSuggestion {
  id: string;
  name: string;
  node: string;
  crews: number;
  days: number;
  suggestedCrews: number;
  suggestedDays: number;
}

/** Días hábiles con los que una tarea conviene partirse en más frentes. */
export const CREW_TARGET_DAYS = 5;
/** Máximo de frentes que se sugiere para una tarea. */
export const MAX_SUGGESTED_CREWS = 3;

/**
 * Tareas largas de rubros que admiten varios frentes: cuántos frentes harían falta para bajar a
 * `CREW_TARGET_DAYS` días, con un tope de `MAX_SUGGESTED_CREWS`. Las tareas con duración a mano
 * no se tocan.
 */
export function suggestCrews(
  items: { id: string; rubro: string; name: string; quantity: number; dailyYield?: number; crews?: number; manualDuration?: number }[],
): CrewSuggestion[] {
  const out: CrewSuggestion[] = [];
  for (const it of items) {
    if (it.manualDuration || !(it.dailyYield && it.dailyYield > 0) || !(it.quantity > 0)) continue;
    const node = planNode(it);
    if (!CREW_NODES.has(node)) continue;
    const crews = Math.max(1, it.crews || 1);
    const days = Math.ceil(it.quantity / (it.dailyYield * crews));
    if (days <= CREW_TARGET_DAYS) continue;
    const perCrew = Math.ceil(it.quantity / it.dailyYield);
    const suggestedCrews = Math.min(MAX_SUGGESTED_CREWS, Math.ceil(perCrew / CREW_TARGET_DAYS));
    if (suggestedCrews <= crews) continue;
    out.push({ id: it.id, name: it.name, node, crews, days, suggestedCrews, suggestedDays: Math.ceil(it.quantity / (it.dailyYield * suggestedCrews)) });
  }
  return out;
}
