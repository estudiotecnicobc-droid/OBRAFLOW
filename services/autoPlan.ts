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
// En remodelaciones, las protecciones y los cortes de servicios (rubro 02) van
// antes de demoler; la limpieza final va al final de todo.
// ---------------------------------------------------------------------------
import { LinkType, ProjectDependency } from '../types';

export interface AutoPlanItem {
  id: string;
  /** Rubro oficial, por ejemplo "23 INSTALACIÓN SANITARIA". */
  rubro: string;
  name: string;
}

type Pred = string | [string, LinkType, number];

/** Trabajos previos: protecciones y cortes de servicios que van antes de demoler. */
export const PREVIOS_NODE = '00';
/** Cierre de obra: va después de todo lo demás. */
export const FINAL_NODE = 'fin';
const PREVIOS = /protecci[oó]n|corte (?:y anulaci[oó]n )?(?:provisori[oa] )?de (?:gas|agua|luz|energ)|anulaci[oó]n provisoria|desconexi[oó]n|apuntalamiento|vallado|cerco perimetral|relevamiento|informe t[eé]cnico|aviso de obra|permiso|silleta|anclaje|l[ií]nea de vida|andamio/i;
const FINAL = /limpieza final|retiro de protecciones|entrega de obra/i;
/** Relleno interior: va después de las fundaciones, aunque sea del rubro 03. */
export const RELLENO_NODE = '03r';
const RELLENO = /relleno/i;
/** Capa aisladora horizontal: antes de levantar los muros. */
export const CAPA_NODE = '07h';
const CAPA = /capa aisladora|aislaci[oó]n horizontal/i;
/** Aislación bajo contrapiso: antes del contrapiso. */
export const BAJO_CONTRAPISO_NODE = '07c';
const BAJO_CONTRAPISO = /bajo (?:el )?(?:contrapiso|piso)/i;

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
}

/** Sistema constructivo o tipo de estructura de muros portantes. */
export const isLoadBearing = (project: { constructionSystem?: string; structureType?: string }): boolean =>
  /portante/i.test(project.constructionSystem ?? '') || /portante/i.test(project.structureType ?? '');

/** Orden en que se listan los rubros en la vista previa. */
export const PLAN_ORDER = [
  PREVIOS_NODE, '01', '02', '03', '04', RELLENO_NODE, CAPA_NODE, BAJO_CONTRAPISO_NODE, '05', '06', '07', '16', '19', ...INST_A, '08', '15', '13', '09', '10', '17', '18', '20',
  '21', '14', '11', '12', '32', '33', '34', ...INST.map(r => r + 'b'), '30', '31', '35', '38', '90', '91', '92', '93', '94', '95', FINAL_NODE,
];

const STAGE_B = /coloc|artefact|grifer|tablero|luminar|aplique|timbre|ventilador|equipo|prueba|termotanque|calef[oó]n|caldera|calefactor|estufa|termostato|split|radiador|bomba|motor|grupo electr|panel|ascensor|puesta en marcha|portero|c[aá]maras? de seguridad|sensor|central|rack|punto de acceso|grabador|dom[oó]tica|control de acceso|ensayo|habilitaci|inodoro|bidet|lavatorio|plato de ducha|ba[ñn]era|pileta de lavar|mampara|canilla|accesorios|matafuego|luz de emergencia|cartel|detector|rejilla/i;
/** Lo que se hace con la obra gruesa aunque el nombre parezca de terminación. */
const STAGE_A = /preinstalaci|conducto|ca[ñn]er[ií]a|desag[uü]e|distribuci|boca|c[aá]mara de inspecci|c[aá]mara s[eé]ptica|pozo/i;

/** Gastos que duran toda la obra: no se encadenan y se estiran a todo el plazo. */
const OVERHEAD = /seguro|seguridad e higiene|ba[ñn]o qu[ií]mico|alquiler|vigilancia|sereno|limpieza peri[oó]dica|agua y energ[ií]a|direcci[oó]n de obra|conducci[oó]n|jefe de obra|cartel de obra|obrador/i;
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
  const predecessors = options.loadBearing ? { ...PREDECESSORS, ...LOAD_BEARING_PREDECESSORS } : PREDECESSORS;
  const groups = new Map<string, AutoPlanItem[]>();
  for (const it of items) {
    const n = planNode(it);
    if (!groups.has(n)) groups.set(n, []);
    groups.get(n)!.push(it);
  }

  const deps: ProjectDependency[] = [];
  const link = (from: string, to: string, type: LinkType = LinkType.FS, lag = 0) =>
    deps.push({ id: newId(), fromTaskId: from, toTaskId: to, type, lag });

  groups.delete(OVERHEAD_NODE);

  // 1. Dentro de cada rubro, en serie.
  groups.forEach(list => {
    for (let i = 1; i < list.length; i++) link(list[i - 1].id, list[i].id);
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
