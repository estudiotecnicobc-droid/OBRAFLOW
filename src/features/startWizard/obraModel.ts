import { buildRows, defaultValues } from '../quickBudget/engine';
import type { QuickInput, QuickRow, QuickTemplate, V } from '../quickBudget/types';
import { REFORM_TEMPLATE } from './reformTemplate';
import { STEEL_TEMPLATE } from './steelTemplate';

/**
 * Obra completa a partir de la superficie.
 *
 * Una sola geometría (planta, perímetro, tabiques, aberturas, locales húmedos) alimenta a todas las
 * plantillas por rubro, así un cambio de superficie, de sistema constructivo o de baños llega a todo
 * el presupuesto. Los coeficientes están calibrados con la vivienda de referencia de los rubros
 * (10 × 7 m, 70 m², 2 dormitorios, 1 baño); el resto son proporciones que el usuario puede corregir.
 */

export type ObraTipo = 'casa' | 'ampliacion' | 'reforma' | 'local';
export type ObraGroup = 'medidas' | 'sistema' | 'terminaciones' | 'instalaciones' | 'alcance' | 'estimado';

export interface ObraInput extends Omit<QuickInput, 'hint' | 'scale'> {
  group: ObraGroup;
  /** Valor que se propone según lo ya cargado; reemplaza a `default`. */
  auto?: (v: V) => number;
  show?: (v: V) => boolean;
  /** Opciones válidas según lo ya elegido; si la elegida deja de serlo, se vuelve a la propuesta. */
  allowed?: (v: V) => number[];
  hint?: (v: V) => string | undefined;
}

export interface ObraType {
  id: ObraTipo;
  name: string;
  description: string;
  inputs: ObraInput[];
}

export const GROUP_LABEL: Record<ObraGroup, string> = {
  medidas: 'Medidas y ambientes',
  sistema: 'Sistema constructivo',
  terminaciones: 'Terminaciones',
  instalaciones: 'Instalaciones y equipamiento',
  alcance: 'Qué incluye',
  estimado: 'Medidas que calculamos por vos',
};

export const SYSTEM_NAME: Record<number, string> = {
  1: 'Tradicional (Estructura Independiente)',
  2: 'Tradicional (Mampostería Portante)',
  3: 'Steel Framing (Estructura de Acero)',
};
const STRUCTURE_NAME: Record<number, string> = {
  1: 'Hormigón Armado in Situ',
  2: 'Muros Portantes Cerámicos',
  3: 'Estructura Metálica',
};
const FOUNDATION_NAME: Record<number, string> = {
  1: 'Bases Aisladas y Vigas de Riostra',
  2: 'Zapata Corrida',
  3: 'Platea de Fundación',
  4: 'Pilotes con Cabezales',
};

/** Sistema del modelo que corresponde al texto guardado en la obra. */
export function systemFromName(name?: string): number {
  if (/steel/i.test(name ?? '')) return 3;
  return /portante/i.test(name ?? '') ? 2 : 1;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const up = Math.ceil;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const div = (a: number, b: number) => (b > 0 ? a / b : 0);

// ── Entradas ────────────────────────────────────────────────────────────────

const num = (key: string, label: string, unit: string, group: ObraGroup, def: number | ((v: V) => number), extra: Partial<ObraInput> = {}): ObraInput =>
  ({ key, label, unit, group, kind: 'number', default: typeof def === 'number' ? def : 0, auto: typeof def === 'function' ? def : undefined, ...extra });
const opt = (key: string, label: string, group: ObraGroup, def: number | ((v: V) => number), options: [number, string][], extra: Partial<ObraInput> = {}): ObraInput =>
  ({ key, label, unit: '', group, kind: 'option', default: typeof def === 'number' ? def : options[0][0], auto: typeof def === 'function' ? def : undefined, options: options.map(([value, l]) => ({ value, label: l })), ...extra });
const yes = (key: string, label: string, group: ObraGroup, def: 0 | 1, extra: Partial<ObraInput> = {}): ObraInput =>
  ({ key, label, unit: '', group, kind: 'bool', default: def, ...extra });

const dormBySurface = (v: V) => (v.sup < 45 ? 1 : v.sup < 90 ? 2 : v.sup < 160 ? 3 : v.sup < 260 ? 4 : 5);
const bathBySurface = (v: V) => (v.sup < 100 ? 1 : v.sup < 190 ? 2 : 3);
const heavyRoof = (v: V) => v.tcu <= 2;

const PISOS: [number, string][] = [[1, 'Cerámico'], [2, 'Porcelanato'], [3, 'Porcelanato de gran formato'], [4, 'Flotante'], [6, 'Vinílico SPC'], [7, 'Madera'], [8, 'Granítico']];
const VENTANAS: [number, string][] = [[1, 'Aluminio línea media'], [2, 'Aluminio línea alta con DVH'], [3, 'PVC con DVH']];
const CIELOS: [number, string][] = [[1, 'Aplicado bajo losa'], [3, 'Suspendido de placa de yeso'], [4, 'Desmontable'], [5, 'Machimbre']];
const REVEST: [number, string][] = [[1, 'Cerámico'], [2, 'Porcelanato'], [3, 'Venecitas']];
const CORTINAS: [number, string][] = [[0, 'Sin cortinas'], [1, 'De enrollar, PVC'], [2, 'De enrollar, aluminio']];
const GAS: [number, string][] = [[1, 'Red de gas natural'], [2, 'Gas envasado'], [3, 'Sin gas']];
const AGUA: [number, string][] = [[1, 'Termotanque eléctrico'], [2, 'Termotanque a gas'], [3, 'Calefón'], [4, 'Termotanque solar']];
const CALEFACCION: [number, string][] = [[0, 'Sin calefacción'], [1, 'Calefactores de tiro balanceado'], [2, 'Caldera con radiadores'], [3, 'Caldera con losa radiante']];
const AIRE: [number, string][] = [[0, 'Sin aire acondicionado'], [1, 'Solo preinstalación'], [2, 'Preinstalación y equipos split']];
const TABIQUES: [number, string][] = [[1, 'Placa de yeso'], [2, 'Ladrillo hueco de 12'], [3, 'Ladrillo hueco de 8'], [4, 'Ladrillo común de 15']];

const altura = num('h', 'Altura de piso a techo', 'm', 'medidas', 2.8);
const banos = num('ban', 'Baños completos', 'u', 'medidas', bathBySurface, { note: 'Con inodoro, bidet, lavatorio y ducha.' });
const toilettes = num('toi', 'Toilettes', 'u', 'medidas', 0, { note: 'Con inodoro y lavatorio.' });
const dormitorios = num('dorm', 'Dormitorios', 'u', 'medidas', dormBySurface);

/** Planta rectangular: con el frente y la superficie sale el fondo. */
const planta = (v: V) => div(v.sup, v.pl ?? 1);
const frenteFondo: ObraInput[] = [
  num('fr', 'Frente de la construcción', 'm', 'medidas', v => r1(Math.sqrt(planta(v) * 10 / 7)), { note: 'Si lo dejás como está, se supone una planta rectangular.' }),
  num('fo', 'Fondo de la construcción', 'm', 'medidas', v => r2(div(planta(v), v.fr)), {
    hint: v => {
      const p = planta(v), m = v.fr * v.fo;
      return p > 0 && Math.abs(m - p) / p > 0.05
        ? `Frente por fondo da ${r1(m).toLocaleString('es-AR')} m² y la superficie por planta es ${r1(p).toLocaleString('es-AR')} m². Si la planta no es rectangular, corregí el perímetro más abajo.`
        : undefined;
    },
  }),
];

const sistema: ObraInput[] = [
  opt('sis', 'Sistema constructivo', 'sistema', 1, [
    [1, 'Estructura independiente de hormigón'], [2, 'Muros portantes de ladrillo'], [3, 'Steel frame'],
  ]),
  opt('fun', 'Fundación', 'sistema', v => (v.sis === 1 ? 1 : v.sis === 2 ? 2 : 3),
    [[1, 'Bases aisladas con vigas'], [2, 'Zapata corrida'], [3, 'Platea'], [4, 'Pilotines con cabezales']],
    { allowed: v => (v.sis === 1 ? [1, 3, 4] : [2, 3, 4]), show: v => v.ubic !== 2, note: 'La define el estudio de suelos y el cálculo estructural.' }),
  opt('mext', 'Muros exteriores', 'sistema', v => (v.sis === 2 ? 2 : 1),
    [[1, 'Ladrillo hueco de 18'], [2, 'Ladrillo portante de 18'], [3, 'Ladrillo común de 30'], [4, 'Ladrillo común de 15'], [5, 'Bloque de hormigón de 20'], [6, 'Ladrillo común a la vista']],
    { show: v => v.sis !== 3, allowed: v => (v.sis === 2 ? [2, 3, 5] : [1, 2, 3, 4, 5, 6]) }),
  opt('mint', 'Muros interiores', 'sistema', v => (v.sis === 3 ? 1 : 2), TABIQUES, { allowed: v => (v.sis === 3 ? [1] : [1, 2, 3, 4]) }),
  opt('tcu', 'Techo', 'sistema', v => (v.sis === 3 ? 3 : 1),
    [[1, 'Losa plana con membrana asfáltica'], [2, 'Losa plana con membrana líquida'], [3, 'Chapa'], [4, 'Teja cerámica'], [5, 'Teja de hormigón'], [6, 'Panel sándwich']],
    { allowed: v => (v.sis === 3 ? [3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]) }),
  opt('est', 'Estructura del techo', 'sistema', 1, [[1, 'Perfiles galvanizados'], [2, 'Tirantes de madera']],
    { show: v => !heavyRoof(v), allowed: v => (v.sis === 3 ? [1] : [1, 2]) }),
  opt('los', 'Losas', 'sistema', 1, [[1, 'Viguetas pretensadas'], [2, 'Losa maciza de H°A°']],
    { show: v => v.sis !== 3 && (heavyRoof(v) || v.pl > 1) }),
  yes('ter', 'Aislación térmica en muros exteriores', 'sistema', 0, { show: v => v.sis !== 3, note: 'Placas de poliestireno. En steel frame ya viene incluida la lana de vidrio.' }),
];

const terminaciones: ObraInput[] = [
  opt('tex', 'Terminación exterior', 'terminaciones', 1,
    [[1, 'Revoque fino y látex'], [2, 'Revestimiento texturado'], [3, 'Símil piedra'], [4, 'Monocapa proyectado']],
    { show: v => v.sis !== 3 && v.mext !== 6 }),
  opt('tes', 'Terminación exterior', 'terminaciones', 1,
    [[1, 'EIFS con revestimiento texturado'], [2, 'Placa cementicia pintada'], [3, 'Siding cementicio']], { show: v => v.sis === 3 }),
  opt('tin', 'Revoque interior', 'terminaciones', 1, [[1, 'Grueso y fino a la cal'], [2, 'Grueso con enlucido de yeso'], [3, 'Yeso completo']], { show: v => v.sis !== 3 }),
  opt('tp', 'Piso', 'terminaciones', 1, PISOS),
  opt('tr', 'Revestimiento de baños', 'terminaciones', 1, REVEST),
  opt('tci', 'Cielorraso', 'terminaciones', v => (v.sis !== 3 && heavyRoof(v) ? 1 : 3), CIELOS,
    { allowed: v => (v.sis !== 3 && heavyRoof(v) ? [1, 3, 4, 5] : [3, 4, 5]) }),
  opt('tv', 'Ventanas', 'terminaciones', 1, VENTANAS),
  opt('cor', 'Cortinas', 'terminaciones', 1, CORTINAS),
  yes('rej', 'Rejas en ventanas', 'terminaciones', 1),
];

const agua = opt('tac', 'Agua caliente', 'instalaciones', v => (v.gas === 3 ? 1 : 2), AGUA, { allowed: v => (v.gas === 3 ? [1, 4] : [1, 2, 3, 4]) });
const aire = opt('aa', 'Aire acondicionado', 'instalaciones', 1, AIRE);
const calefaccion = opt('cal', 'Calefacción', 'instalaciones', 0, CALEFACCION, { allowed: v => (v.gas === 3 ? [0] : [0, 1, 2, 3]) });

/** Medidas derivadas: se muestran ya calculadas y se pueden corregir. */
const est = {
  per: num('per', 'Perímetro exterior', 'ml', 'estimado', v => r2(2 * (v.fr + v.fo) - (v.apoyo ?? 0))),
  lint: num('lint', 'Muros interiores por planta', 'ml', 'estimado', v => r1(div(0.08 * v.sup + 3.2 * v.dorm + 4 * (v.ban + v.toi * 0.6), v.pl ?? 1)), { note: 'Según la superficie, los dormitorios y los baños.' }),
  nven: num('nven', 'Ventanas', 'u', 'estimado', v => v.dorm + v.ban + (v.coc === 0 ? 0 : 1) + (v.dorm + v.ban > 0 ? 2 : 1)),
  sven: num('sven', 'Superficie de ventanas', 'm²', 'estimado', v => r2(v.sup * 0.1086), { note: 'Un 11 % de la superficie cubierta.' }),
  pint: num('pint', 'Puertas interiores', 'u', 'estimado', v => v.dorm + v.ban + v.toi),
  pext: num('pext', 'Puertas exteriores', 'u', 'estimado', 2),
  mes: num('mes', 'Plazo de obra', 'meses', 'estimado', v => clamp(Math.round((5.5 + v.sup / 28) * (v.sis === 3 ? 0.65 : 1)), 3, 30), { note: 'Para seguros, baño químico y gastos por mes.' }),
};

export const OBRA_TYPES: ObraType[] = [
  {
    id: 'casa',
    name: 'Casa nueva',
    description: 'Una o dos plantas, desde el replanteo hasta el final de obra.',
    inputs: [
      num('sup', 'Superficie cubierta total', 'm²', 'medidas', 70),
      opt('pl', 'Plantas', 'medidas', 1, [[1, 'Una planta'], [2, 'Dos plantas']]),
      ...frenteFondo, altura, dormitorios, banos, toilettes,
      ...sistema, ...terminaciones,
      opt('gas', 'Gas', 'instalaciones', 1, GAS),
      yes('clo', 'Hay red cloacal', 'instalaciones', 1, { note: 'Si no hay, se suma cámara séptica y pozo absorbente.' }),
      agua, calefaccion, aire,
      yes('coc', 'Muebles y artefactos de cocina', 'alcance', 1),
      yes('pla', 'Placares', 'alcance', 1),
      yes('tram', 'Trámites y planos municipales', 'alcance', 1),
      yes('ext', 'Vereda y exteriores', 'alcance', 1),
      num('ta', 'Frente del terreno', 'm', 'alcance', v => Math.max(8.66, r1(v.fr))),
      num('tl', 'Fondo del terreno', 'm', 'alcance', v => Math.max(25, r1(v.fo + 8))),
      est.per, est.lint, est.nven, est.sven, est.pint, est.pext, est.mes,
    ],
  },
  {
    id: 'ampliacion',
    name: 'Ampliación',
    description: 'Ambientes nuevos pegados a una casa existente, en planta baja o alta.',
    inputs: [
      num('sup', 'Superficie a construir', 'm²', 'medidas', 20),
      opt('ubic', '¿Dónde se construye?', 'medidas', 1, [[1, 'Planta baja, sobre terreno'], [2, 'Planta alta, sobre una losa existente']]),
      ...frenteFondo,
      num('apoyo', 'Largo del lado pegado a la casa', 'm', 'medidas', v => v.fr, { note: 'Ese lado no lleva muro nuevo.' }),
      altura,
      num('dorm', 'Dormitorios nuevos', 'u', 'medidas', 1),
      num('ban', 'Baños completos nuevos', 'u', 'medidas', 0), toilettes,
      ...sistema, ...terminaciones, aire,
      yes('por', 'El muro que se abre para conectar es portante', 'alcance', 1, { note: 'Suma apuntalamiento y viga de refuerzo.' }),
      yes('pla', 'Placares', 'alcance', 0),
      yes('tram', 'Trámites y planos municipales', 'alcance', 1),
      est.per, { ...est.lint, auto: v => r1(v.dorm > 1 || v.ban + v.toi > 0 ? 3.2 * Math.max(0, v.dorm - 1) + 4 * (v.ban + v.toi * 0.6) : 0), note: 'Según los dormitorios y los baños.' },
      { ...est.nven, auto: v => Math.max(1, v.dorm + v.ban) }, est.sven,
      { ...est.pint, auto: v => Math.max(1, v.dorm + v.ban + v.toi) }, { ...est.pext, default: 0 },
      { ...est.mes, auto: v => clamp(Math.round((1.5 + v.sup / 15) * (v.sis === 3 ? 0.65 : 1)), 1, 12) },
    ],
  },
  {
    id: 'reforma',
    name: 'Reforma integral',
    description: 'Casa o departamento existente: elegís qué se renueva.',
    inputs: [
      num('sup', 'Superficie a reformar', 'm²', 'medidas', 60),
      altura, dormitorios, banos, toilettes,
      yes('rp', 'Pisos nuevos', 'alcance', 1), yes('rcon', 'Rehacer también el contrapiso', 'alcance', 0, { show: v => v.rp === 1 }),
      yes('rb', 'Baños a nuevo', 'alcance', 1), yes('coc', 'Cocina a nuevo', 'alcance', 1),
      yes('rs', 'Cañerías de agua y desagües', 'alcance', 1), yes('re', 'Instalación eléctrica', 'alcance', 1),
      yes('rg', 'Instalación de gas', 'alcance', 0), yes('rc', 'Cielorrasos suspendidos nuevos', 'alcance', 0),
      yes('ra', 'Puertas nuevas', 'alcance', 0), yes('rv', 'Ventanas nuevas', 'alcance', 0),
      yes('rpi', 'Pintura completa', 'alcance', 1), yes('pla', 'Placares', 'alcance', 0),
      yes('hab', 'La obra está habitada', 'alcance', 0), yes('alto', 'Es un piso alto sin acceso de carretilla', 'alcance', 0),
      num('mdem', 'Tabiques a demoler', 'ml', 'medidas', 0),
      opt('mdt', 'Los tabiques a demoler son de', 'medidas', 2, [[1, 'Placa de yeso'], [2, 'Ladrillo hueco'], [4, 'Ladrillo común']], { show: v => v.mdem > 0 }),
      num('mnue', 'Tabiques nuevos', 'ml', 'medidas', 0),
      num('vci', 'Puertas o ventanas a tapar', 'u', 'medidas', 0),
      num('vab', 'Vanos a abrir en pared común', 'u', 'medidas', 0, { note: 'Para una puerta, en una pared que no sostiene nada.' }),
      num('vpo', 'Vanos a abrir en pared portante', 'u', 'medidas', 0, { note: 'De hasta 1,50 m. Suma apuntalamiento y perfiles; los define un profesional con el cálculo.' }),
      num('hum', 'Pared con humedad de cimientos', 'm²', 'medidas', 0),
      opt('pac', 'Piso actual, el que se saca', 'terminaciones', 1, [[1, 'Cerámico, mosaico o porcelanato'], [2, 'Madera o flotante'], [3, 'Alfombra o vinílico']], { show: v => v.rp === 1 }),
      opt('mint', 'Tabiques nuevos de', 'terminaciones', 1, TABIQUES, { show: v => v.mnue > 0 }),
      opt('tp', 'Piso nuevo', 'terminaciones', 2, PISOS, { show: v => v.rp === 1 }),
      yes('rvp', 'El revestimiento de baños lo comprás vos', 'terminaciones', 0, { show: v => v.rb === 1, note: 'Queda solo la colocación.' }),
      opt('tr', 'Revestimiento de baños', 'terminaciones', 2, REVEST, { show: v => v.rb === 1 && v.rvp !== 1 }),
      yes('vcl', 'Las ventanas las comprás vos', 'terminaciones', 0, { show: v => v.rv === 1, note: 'Queda solo la colocación.' }),
      opt('tv', 'Ventanas', 'terminaciones', 1, VENTANAS, { show: v => v.rv === 1 && v.vcl !== 1 }),
      yes('cab', 'Se aprovechan los caños eléctricos', 'instalaciones', 0, { show: v => v.re === 1, note: 'Se cambian los cables sin romper paredes. Sirve si los caños están sanos y tienen lugar.' }),
      yes('tabl', 'Se mantiene el tablero eléctrico', 'instalaciones', 0, { show: v => v.re === 1, note: 'Se le agregan disyuntor y térmicas.' }),
      opt('gas', 'Gas', 'instalaciones', 1, GAS, { show: v => v.rg === 1 || v.coc === 1 }),
      { ...agua, options: [{ value: 0, label: 'Queda el actual' }, ...agua.options!], auto: () => 0, allowed: v => (v.gas === 3 ? [0, 1, 4] : [0, 1, 2, 3, 4]) },
      { ...aire, options: [...aire.options!, { value: 3, label: 'Equipos que comprás vos' }], auto: () => 0 },
      { ...est.lint, label: 'Muros interiores existentes' }, est.nven, est.sven, est.pint,
      { ...est.mes, auto: v => clamp(Math.round(1 + v.sup / 30), 1, 12) },
    ],
  },
  {
    id: 'local',
    name: 'Local u oficina',
    description: 'Acondicionamiento interior de un local, consultorio u oficina.',
    inputs: [
      num('sup', 'Superficie del local', 'm²', 'medidas', 60),
      { ...altura, default: 3 },
      num('priv', 'Privados o despachos', 'u', 'medidas', 1), { ...toilettes, auto: v => Math.max(1, Math.round(v.sup / 80)), label: 'Baños', note: 'Con inodoro y lavatorio.' },
      num('vid', 'Vidriera nueva', 'm²', 'medidas', 0),
      yes('dem', 'Retirar piso y cielorraso existentes', 'alcance', 0), yes('coc', 'Office o cocina chica', 'alcance', 1),
      yes('inc', 'Plano y aprobación de incendio', 'alcance', 0, { note: 'Consultá si la habilitación lo pide según el rubro y la superficie.' }),
      yes('dat', 'Red de datos y wifi', 'alcance', 1), yes('seg', 'Alarma y cámaras', 'alcance', 0),
      opt('mint', 'Tabiques', 'terminaciones', 1, TABIQUES),
      opt('tp', 'Piso', 'terminaciones', 2, PISOS), opt('tr', 'Revestimiento de baños', 'terminaciones', 1, REVEST),
      opt('tci', 'Cielorraso', 'terminaciones', 4, CIELOS, { allowed: () => [3, 4, 5] }),
      { ...aire, auto: () => 2 },
      { ...est.lint, auto: v => r1(6 * v.priv + 4 * v.toi), label: 'Tabiques nuevos', note: 'Según los privados y los baños.' },
      { ...est.pint, auto: v => v.priv + v.toi }, { ...est.mes, auto: v => clamp(Math.round(1 + v.sup / 60), 1, 12) },
    ],
  },
];

export const obraType = (id: ObraTipo) => OBRA_TYPES.find(t => t.id === id)!;

/** Valores completos: lo que tocó el usuario y, en lo demás, la propuesta según lo ya cargado. */
export function resolveObra(type: ObraType, touched: V): V {
  const v: V = {};
  for (const i of type.inputs) {
    const allowed = i.kind === 'option' ? (i.allowed?.(v) ?? i.options!.map(o => o.value)) : undefined;
    const t = touched[i.key];
    if (t !== undefined && Number.isFinite(t) && (!allowed || allowed.includes(t))) { v[i.key] = t; continue; }
    const a = i.auto ? i.auto(v) : i.default;
    v[i.key] = allowed && !allowed.includes(a) ? allowed[0] : Number.isFinite(a) ? a : 0;
  }
  return v;
}

// ── De los datos a cada rubro ───────────────────────────────────────────────

/** Número de rubro → valores de su plantilla. Solo aparecen los rubros que van en la obra. */
export type RubroInputs = Record<string, V>;

/** Cantidad de ejes de columnas: luces de hasta unos 4 m. */
const axes = (l: number) => Math.max(1, up(l / 4.2 - 1e-9)) + 1;

interface Wet { srBan: number; sco: number; sh: number }
const wet = (v: V, cocina: boolean): Wet => ({
  srBan: 17.1 * (v.ban ?? 0) + 6 * (v.toi ?? 0),
  sco: cocina ? 1.7 : 0,
  sh: Math.min(4 * (v.ban ?? 0) + 2 * (v.toi ?? 0) + (cocina ? 8 : 0), v.sup * 0.5),
});

const flooring = (tp: number) => ({ tc: [4, 5, 6, 7].includes(tp) ? 2 : 1, tz: tp === 8 ? 3 : [4, 5, 6, 7].includes(tp) ? 2 : 1 });

function sanitary(v: V, o: { pipes: boolean; fixtures: boolean; connections: boolean; plants: number }): V {
  const ban = v.ban ?? 0, toi = v.toi ?? 0, w = ban + toi, k = v.coc === 1 ? 1 : 0, p = o.pipes ? 1 : 0, c = o.connections ? 1 : 0, f = o.fixtures ? 1 : 0;
  return {
    tram: c, cagua: c, ccl: c * (v.clo ?? 0), lal: 15 * c, laf: p * (15 * ban + 8 * toi + 10 * k), lac: p * (8 * ban + 4 * toi + 7 * k),
    llp: p * (3 * ban + 2 * toi + 3 * k), tan: c, bpr: 0, lpr: p * (c ? 15 : 4 * w), lse: p * (7 * ban + 4 * toi + 3 * k), ppa: p * (w + k), bac: p * (c ? w : 0),
    cin: c, lpl: c * 15 * o.plants, rin: p * (w + k), dli: 0, sep: c * (v.clo === 0 ? 1 : 0),
    ino: f * w, bid: f * ban, lav: f * w, duc: f * ban, pdu: 0, mam: f * ban, plv: c, can: c * 2, acb: f * w,
  };
}

const furniture = (v: V): V => {
  const bm = r1(clamp(2.8 + 0.012 * (v.sup - 70), 2.4, 5));
  return { bm, al: r1(bm - 0.4), col: 0, mes: 1, cal: 2, bot: 0 };
};

const splits = (v: V) => {
  const pre = (v.dorm ?? 0) + 1;
  return { pre, s30: v.aa === 2 ? v.dorm ?? 0 : 0, s45: v.aa === 2 && v.sup <= 120 ? 1 : 0, s60: v.aa === 2 && v.sup > 120 ? 1 : 0, dco: 3 * pre };
};

function building(v: V): { rubros: RubroInputs; steel?: V } {
  const casa = v.ubic === undefined;
  const upper = v.ubic === 2;
  const pl = v.pl ?? 1, sp = v.sup / pl, h = v.h, per = v.per, lint = v.lint;
  const steel = v.sis === 3, loadBearing = v.sis === 2, brick = v.mint >= 2;
  const azotea = !steel && v.tcu <= 2, visto = v.mext === 6 && !steel;
  const cocina = casa && v.coc === 1;
  const nx = axes(v.fr), ny = axes(v.fo);
  const ncol = v.sis === 1 ? nx * ny : 0;
  const long = Math.max(v.fr, v.fo);
  const lvi = Math.max(0, Math.min(nx, ny) - 2) * long;
  // Steel frame: una línea portante interior cada 6 m de luz, con un 30 % de vanos.
  const lporSteel = steel ? Math.min(Math.max(0, up(Math.min(v.fr, v.fo) / 6) - 1) * long * 0.7, lint) : 0;
  const pext = v.pext, sban = r2(0.24 * (v.ban + v.toi));
  const ab = v.sven + sban + 1.355 * pext;
  const sext = Math.max(0, per * h * pl - ab);
  const linp = Math.max(0, lint - lporSteel);
  const sint = Math.max(0, linp * h * pl - v.pint * 1.6);
  const spor = lporSteel * h * pl;
  const net = r2(v.sup * 0.89);
  const w = wet(v, casa);
  const pLoc = r1(2 * lint * pl + 0.83 * per * pl);
  const srev = w.srBan + (cocina ? w.sco : 0);
  // En ampliaciones, el lado pegado a la casa ya tiene muro: se revoca y se pinta por dentro.
  const party = casa ? 0 : v.apoyo * h;
  const faces = sext + party + 2 * sint + 2 * spor;
  const paintIn = Math.max(0, faces - srev);
  const paintOut = steel ? (v.tes === 2 ? sext : 0) : !visto && v.tex === 1 ? sext : 0;
  const f = flooring(v.tp);
  const lvf = per + (v.fun === 2 ? lvi : 0);
  // Lado de base para unas 10 kN/m² por planta y 100 kPa de tensión admisible.
  const lb = Math.max(0.8, up(Math.sqrt(div(sp, ncol || 1) * pl * 0.1) * 10 - 1e-9) / 10);
  const stairs = pl - 1;
  const slabs = steel ? 0 : sp * (azotea ? pl : pl - 1);
  const sloped = r2(sp * 1.2);
  const windows = v.sven;
  const gasArt = !casa || v.gas === 3 ? 0 : (cocina ? 2 : 1) + ([2, 3].includes(v.tac) ? 1 : 0) + (v.cal === 1 ? up(v.sup / 35) : v.cal >= 2 ? 1 : 0);
  const bil = 2 * v.dorm + 2 * v.ban + v.toi + Math.max(1, Math.round(v.sup / 11.7));

  const rubros: RubroInputs = {
    '02': { ta: casa ? v.ta : v.fr, tl: casa ? v.tl : v.fo + 1, sc: v.sup, pl, mes: v.mes, lind: 1, topo: casa ? 1 : 0, suelo: upper ? 0 : 1 },
    '09': { pb: upper || v.fun === 3 ? 0 : sp, tpb: 1, pa: upper ? sp : steel ? 0 : sp * (pl - 1), az: azotea ? sp : 0, taz: 1, jp: pLoc, rep: 0 },
    '10': { sp: r2(Math.max(0, (steel ? net / pl : net) - w.sh)), tc: f.tc, sh: r2(w.sh), az: azotea ? sp : 0, cem: 0, rep: 0 },
    '11': { sp: net, tp: v.tp, ext: 0, deck: 0, pul: 0, umb: v.pint },
    '12': { per: pLoc, lrev: r1(8.8 * v.ban + 5 * v.toi), tz: f.tz },
    '13': { sc: net, tci: v.tci, sh: r2(w.sh * 0.75), lana: 0, per: pLoc, tap: v.tci === 3 ? pl : 0, mol: 0 },
    '14': { sr: r2(w.srBan), tr: v.tr, sco: cocina ? w.sco : 0, gc: 6 * v.ban + 3 * v.toi, sex: 0 },
    '15': { mas: r2((brick ? 0 : 2 * sint) + (v.tci === 3 ? net : 0) + (steel ? sext + 2 * spor : 0)), tot: 0, can: brick && !steel ? 0 : 6 * v.pint, enl: 0, ros: 0, rep: 0 },
    '16': {
      tcu: v.tcu, est: v.est, saz: azotea ? r2(sp * 1.07) : 0, paz: azotea ? per : 0, nemb: azotea ? Math.max(1, up(sp / 40)) : 0, stra: 0,
      sli: azotea ? 0 : sloped, cum: azotea ? 0 : long, zin: per + (v.apoyo ?? 0), can: 2 * long, spol: 0, dom: 0, eol: 0,
    },
    '17': { sv: windows, tv: v.tv, sban, smos: 0, lsel: 5 * (v.nven + pext), spv: 0, pch: pext, spal: 0, spor: 0, mch: 0 },
    '18': { pp: v.pint, hp: 0, pm: 0, aj: 0, tj: 10 * v.pint, fpl: v.pla ? 3 * v.dorm : 0, ipl: v.pla ? r1(1.2 * v.dorm) : 0, svm: 0, pos: 0, pas: 5 * stairs },
    '19': { rej: v.rej ? r2(windows * 0.934 / pl) : 0, bar: 4 * stairs, prj: 0, esc: steel ? stairs : 0, kg: 0, per: 0, tap: casa ? 2 : 0, alr: 0 },
    '20': { sc: v.cor ? r2(windows * 0.868) : 0, tc: v.cor || 1, sme: 0, caj: 0, mot: 0, pers: 0, rep: 0 },
    '21': { hi: v.pint, cs: pext, bis: 0, cp: 0, ap: 0, top: v.pint + pext, fal: 0, cel: 0 },
    '26': {
      con: casa ? 1 : 0, lsec: casa ? 15 : 10, tse: pl - 1, closa: Math.round(slabs * 0.571 / Math.max(1, pl)), bil,
      bto: 3 * v.dorm + v.ban + v.toi + Math.round(v.sup * 0.13), tes: Math.max(v.aa ? splits(v).pre : 0, casa ? 2 : 0), cpa: up(bil / 2), lum: bil, lue: casa ? 2 : 1, vte: 0,
    },
    '32': { ant: r1(windows / 1.1 + 0.8 * pext), umb: 0, sol: 0, esc: steel ? 0 : 16 * stairs, mic: 0, mgr: 0, pac: 0 },
    '34': {
      hab: 0, sp: net, rep: 0, enp: r1(paintIn * 0.1), pi: r2(paintIn), pc: v.tci === 1 || v.tci === 3 ? net : 0, mch: v.tci === 5 ? net : 0,
      pe: r2(paintOut), lad: visto ? r2(sext) : 0, pue: v.pint + pext, rej: v.rej ? r2(windows * 0.934 / pl) : 0, bnd: 4 * stairs,
    },
    '90': { mes: v.mes, ayu: Math.round(v.sup * 0.286), sc: v.sup, ser: 0, fle: Math.max(1, Math.round(v.sup / 11.7)), vol: Math.max(1, Math.round(v.sup / 17.5)) },
  };
  if (!upper) {
    rubros['03'] = {
      L: sp / Math.max(0.1, v.fr), A: v.fr, veg: 1, fun: Math.min(v.fun === 4 ? 1 : v.fun, 3), nb: v.fun === 1 ? ncol : 0, lb, pb: 1.2, lvf, az: 0.4, pz: 0.5, ep: 0.35,
      rel: v.fun === 3 ? 0 : sp, hrel: 0.2, sot: 0, napa: 0,
    };
    rubros['04'] = { fun: v.fun, nb: v.fun === 4 ? Math.max(ncol, up(lvf / 3)) : ncol, lb, hb: Math.max(0.4, r1(lb / 2.2)), ht: 0.4, lvf, bvf: 0.3, hvf: 0.4, azc: 0.4 * (pl > 1 ? 1.25 : 1), hzc: 0.3, sc: sp, epl: 0.2, lpi: 3, bomba: 0 };
  }
  if (!steel) {
    rubros['05'] = {
      nc: ncol, hc: h * pl, sec: 0.2, lenc: loadBearing ? 0 : per * pl, lvi: lvi * (azotea ? pl : Math.max(pl - 1, 0)), hvi: 0.4,
      los: slabs > 0 ? v.los : 3, slos: slabs, elos: 0.12, vesc: 1.15 * stairs, nvent: v.nven + pext, kgm: 0, bomba: 0,
    };
    rubros['06'] = {
      per, h, pl, ab, mext: v.mext, lint, lhum: r1(Math.min(lint, 3.9 * v.ban + 2.5 * v.toi + (cocina ? 2.5 : 0)) ), mint: v.mint, pint: v.pint, dpl: 0, lana: 1,
      enc: loadBearing ? 3 : 1, ncol, cim: 0, rpy: 0,
    };
    rubros['08'] = {
      sext: visto ? 0 : sext, sintm: sext + party, sintx: brick ? 2 * sint : 0, srev: Math.min(srev, sext + party + (brick ? 2 * sint : 0)), tex: v.tex, tin: v.tin, pl, nab: v.nven + pext, ncol: ncol * pl, h, rep: 0,
    };
  } else {
    rubros['06'] = { per: 0, h, pl, ab: 0, mext: 1, lint: linp, lhum: r1(Math.min(linp, 3.9 * v.ban + 2.5 * v.toi + (cocina ? 2.5 : 0))), mint: 1, pint: v.pint, dpl: 0, lana: 1, enc: 1, ncol: 0, cim: 0, rpy: 0 };
  }
  rubros['07'] = {
    per: upper ? 0 : per, lint: !upper && brick ? lint : 0, sext: steel || visto ? 0 : sext, sc: upper ? 0 : sp, lvf: upper || v.fun === 3 ? 0 : lvf, hvf: 0.4, pasf: 1, zoc: upper ? 0 : 0.3,
    ter: v.ter ? sext : 0, ent: 0, bq: 0, jun: 0,
  };
  const baths = v.ban + v.toi;
  if (casa || baths > 0) {
    rubros['22'] = { ext: baths, cam: cocina ? 1 : 0, rej: gasArt ? Math.max(2, gasArt - 1) : 0, cal: casa && [2, 3].includes(v.tac) ? 1 : 0, vcl: 4 * pl, chi: 0, ple: 0 };
    rubros['23'] = sanitary({ ...v, coc: casa ? 1 : 0 }, { pipes: true, fixtures: true, connections: casa, plants: pl });
    rubros['33'] = { esp: baths };
  }
  if (v.aa > 0) rubros['29'] = splits(v);
  if (casa) {
    if (v.gas !== 3) rubros['25'] = { red: v.gas === 1 ? 1 : 0, cg: 1, ltr: 12, lra: r1(gasArt * 3.75), art: gasArt };
    if (v.cal > 0) rubros['28'] = { tca: v.cal, ctb: up(v.sup / 35), rad: Math.round(v.sup * 0.571), lca: Math.round(v.sup * 0.571), slr: net, col: pl };
    if (cocina) rubros['31'] = furniture(v);
    rubros['31'] = { ...{ bm: 0, al: 0, cal: 0 }, ...rubros['31'], bot: baths };
    rubros['30'] = { ana: cocina && v.gas !== 3 ? 1 : 0, hor: cocina ? 1 : 0, coc: 0, cam: cocina ? 1 : 0, bac: cocina ? 1 : 0, lvv: 0, tac: v.tac };
    if (v.ext) rubros['35'] = { ver: r2(v.ta * 2.5), dver: 0, ram: 1, tap: 2, ces: Math.max(0, r2(v.ta * v.tl - sp)), tce: 2 };
  }
  if (v.tram) rubros['38'] = { fin: 1, man: 0 };

  return {
    rubros,
    steel: steel ? { sext: r2(sext), spor: r2(spor), sent: r2(sp * (pl - 1)), shum: r2(Math.min(sext + 2 * spor, 3 * h * v.ban + (cocina ? 2.5 * h : 0))), pl, ter: v.tes } : undefined,
  };
}

/** Superficie de una puerta o ventana que se tapa. */
const CLOSED_OPENING = 1.6;

function refurbish(v: V): { rubros: RubroInputs; reform: V; quantities: Record<string, number> } {
  const net = r2(v.sup * 0.89), h = v.h, w = wet(v, v.coc === 1);
  const per = 4.06 * Math.sqrt(v.sup), brick = v.mint >= 2;
  const lintTot = Math.max(0, v.lint - v.mdem + v.mnue);
  const srev = (v.rb ? w.srBan : 0) + (v.coc ? w.sco : 0);
  const newWall = v.mnue * h;
  const closed = v.vci * CLOSED_OPENING;
  const walls = Math.max(0, per * h - v.sven + 2 * lintTot * h - v.pint * 3.2 - w.srBan) + 2 * closed;
  const old = Math.max(0, walls - 2 * newWall - 2 * closed);
  const pLoc = r1(2 * lintTot + 0.83 * per);
  const f = flooring(v.tp);
  const wetFloor = v.rb ? 4 * v.ban + 2 * v.toi : 0;
  const floor = v.rp ? net : wetFloor;
  const baths = v.ban + v.toi;
  const rubros: RubroInputs = {
    '01': {
      sec: v.sup, mm2: r2(v.mdem * h), em: 0.15, alt: h, port: 0, slos: 0, elos: 0.12, scie: 0, srev: r2(srev), spis: floor, epis: v.rcon ? 0.12 : 0.05,
      aber: (v.ra ? v.pint : 0) + (v.rv ? v.nven : 0), artef: v.coc ? 2 : 0, alto: v.alto,
    },
    '08': { sext: 0, sintm: 0, sintx: srev + (v.mnue > 0 && brick ? 2 * newWall : 0) + 2 * closed, srev: r2(srev), tex: 1, tin: 1, pl: 1, nab: 0, ncol: 0, h, rep: r2(Math.max(0, old * 0.08 - v.hum)) },
    '10': { sp: r2(v.rp ? Math.max(0, net - w.sh) : 0), tc: f.tc, sh: r2(v.rp ? w.sh : wetFloor), az: 0, cem: 0, rep: 0 },
    '11': { sp: floor, tp: v.tp, umb: v.rp ? v.pint : 0 },
    '14': { sr: r2(v.rb ? w.srBan : 0), tr: v.tr, sco: v.coc ? w.sco : 0, gc: v.rb ? 6 * v.ban + 3 * v.toi : 0, sex: 0 },
    '90': { mes: v.mes, ayu: Math.round(v.sup * 0.286), sc: v.sup, ser: 0, fle: Math.max(1, Math.round(v.sup / 20)), vol: 0 },
  };
  if (v.rp && v.rcon) rubros['09'] = { pb: v.alto ? 0 : net, tpb: 1, pa: v.alto ? net : 0, az: 0, taz: 1, jp: pLoc, rep: 0 };
  if (v.mnue > 0) rubros['06'] = { per: 0, h, pl: 1, ab: 0, mext: 1, lint: v.mnue, lhum: 0, mint: v.mint, pint: 0, dpl: 0, lana: 1, enc: 1, ncol: 0, cim: 0, rpy: 0 };
  if (v.rp) rubros['12'] = { per: pLoc, lrev: r1(8.8 * v.ban + 5 * v.toi), tz: f.tz };
  if (v.rc) rubros['13'] = { sc: net, tci: 3, sh: r2(w.sh * 0.75), lana: 0, per: pLoc, tap: 1, mol: 0 };
  const board = (v.rc ? net : 0) + (!brick ? 2 * newWall : 0);
  if (board > 0) rubros['15'] = { mas: r2(board), tot: 0, can: 0, enl: 0, ros: 0, rep: 0 };
  if (v.rv) rubros['17'] = { sv: v.sven, tv: v.tv, sban: 0, smos: 0, lsel: 5 * v.nven, spv: 0, pch: 0, spal: 0, spor: 0, mch: 0 };
  if (v.ra || v.pla || v.rp) rubros['18'] = {
    pp: v.ra ? v.pint : 0, tj: v.ra ? 10 * v.pint : 0, aj: v.rp && !v.ra ? v.pint : 0,
    fpl: v.pla ? 3 * v.dorm : 0, ipl: v.pla ? r1(1.2 * v.dorm) : 0,
  };
  if (v.ra) rubros['21'] = { hi: v.pint, cs: 0, top: v.pint };
  if (v.rb || v.coc) rubros['22'] = { ext: v.rb ? baths : 0, cam: v.coc, rej: 0, cal: 0, vcl: 0, chi: 0, ple: 0 };
  if (v.rs || v.rb) rubros['23'] = sanitary(v, { pipes: v.rs === 1, fixtures: v.rb === 1, connections: false, plants: 0 });
  if (v.rg && v.gas !== 3) rubros['25'] = { red: v.gas === 1 ? 1 : 0, cg: 1, ltr: 8, lra: 12, art: 3 };
  if (v.re) {
    const bil = 2 * v.dorm + 2 * v.ban + v.toi + Math.max(1, Math.round(v.sup / 11.7));
    rubros['26'] = { con: 0, lsec: 10, tse: 0, closa: 0, bil, bto: 3 * v.dorm + v.ban + v.toi + Math.round(v.sup * 0.13), tes: Math.max(1, v.aa ? splits(v).pre : 0), cpa: up(bil / 2), lum: bil, lue: 0, vte: 0 };
  }
  if (v.aa > 0) rubros['29'] = splits(v);
  if (v.coc || v.tac) rubros['30'] = { ana: v.coc && v.gas !== 3 ? 1 : 0, hor: v.coc, coc: 0, cam: v.coc, bac: v.coc, lvv: 0, tac: v.tac };
  if (v.coc || v.rb) rubros['31'] = { ...(v.coc ? furniture(v) : { bm: 0, al: 0, cal: 0 }), bot: v.rb ? baths : 0 };
  if (v.rb) rubros['33'] = { esp: baths };
  if (v.rpi) {
    rubros['34'] = {
      hab: v.hab, sp: net, rep: r2(old), enp: r1(old * 0.15), fis: Math.round(v.sup / 5), pi: r2(walls), pc: net, pe: 0, pue: v.pint, rej: 0,
    };
  }
  // Retiros: el piso de los locales húmedos es siempre de piezas; en el resto, el que diga el usuario.
  const wetOut = Math.min(v.rp ? w.sh : wetFloor, floor);
  const dryOut = v.rp && v.pac !== 1 ? floor - wetOut : 0;
  const tiles = floor - dryOut;
  const wallOut = v.mdem * h;
  const solid = wallOut * (v.mdt === 1 ? 0.03 : 0.15) + tiles * (v.rcon ? 0.12 : 0.05) + dryOut * ((v.pac === 2 ? 0.015 : 0.005) + (v.rcon ? 0.07 : 0))
    + srev * 0.03 + v.vab * 0.28 + v.vpo * 0.95 + v.hum * 0.03;
  const rubble = solid * 1.5;
  const points = v.re ? rubros['26'].bil + rubros['26'].bto : 0;
  const rewire = v.re === 1 && v.cab === 1, keepBoard = v.re === 1 && v.tabl === 1;
  const ownWindows = v.rv === 1 && v.vcl === 1, ownTiles = v.rb === 1 && v.rvp === 1, ownSplits = v.aa === 3;

  // Cantidades que cambian en las tareas de los rubros; en 0, la tarea no va.
  const quantities: Record<string, number> = {
    'OF-DMT-024': rubble, 'OF-DMT-026': rubble, 'OF-DMT-027': up(rubble / 5 - 1e-9),
    'OF-DEM-006': v.rcon ? tiles : 0,
    ...(v.mdt !== 4 && { 'OF-DMT-017': 0 }),
    ...(rewire && { 'OF-ELE-005': 0, 'OF-ELE-006': 0, 'OF-ELE-107': 0 }),
    ...(keepBoard && { 'OF-ELE-103': 0, 'OF-ELE-104': 0 }),
    ...(ownWindows && { 'OF-ABE-101': 0, 'OF-ABE-102': 0, 'OF-ABE-103': 0, 'OF-SEL-002': 0 }),
    ...(ownTiles && { 'OF-RVE-101': 0, 'OF-RVE-102': 0, 'OF-RVE-103': 0 }),
    ...(ownSplits && { 'OF-VEN-002': 0 }),
  };
  const reform: V = {
    dh: v.mdt === 2 ? wallOut : 0, dy: v.mdt === 1 ? wallOut : 0,
    pc: v.rcon ? 0 : tiles, pm: v.pac === 2 ? dryOut : 0, pv: v.pac === 3 ? dryOut : 0, cp: v.rcon ? dryOut : 0,
    bn: v.rb ? baths : 0, vab: v.vab, vpo: v.vpo, sci: closed, hum: v.hum,
    rvp: ownTiles ? w.srBan : 0, vcl: ownWindows ? v.nven : 0, rec: rewire ? points : 0, tab: keepBoard ? 1 : 0, spl: ownSplits ? splits(v).pre : 0,
  };
  return { rubros, reform, quantities };
}

function commercial(v: V): { rubros: RubroInputs } {
  const net = r2(v.sup * 0.94), h = v.h, brick = v.mint >= 2;
  const w = wet({ ...v, ban: 0 }, v.coc === 1);
  const per = 4.06 * Math.sqrt(v.sup);
  const sint = Math.max(0, v.lint * h - v.pint * 1.6);
  const pLoc = r1(2 * v.lint + 0.83 * per), f = flooring(v.tp);
  const srev = w.srBan + (v.coc ? w.sco : 0);
  const walls = Math.max(0, per * h + 2 * sint - srev);
  const bil = Math.max(2, Math.round(v.sup / 8)) + v.toi;
  const s60 = v.aa === 2 ? up(v.sup / 45) : 0, units = v.aa ? up(v.sup / 45) + v.priv : 0;
  const rubros: RubroInputs = {
    '06': { per: 0, h, pl: 1, ab: 0, mext: 1, lint: v.lint, lhum: r1(4 * v.toi), mint: v.mint, pint: v.pint, dpl: 0, lana: 1, enc: 1, ncol: 0, cim: 0, rpy: 0 },
    '08': { sext: 0, sintm: 0, sintx: brick ? 2 * sint : srev, srev: r2(srev), tex: 1, tin: 1, pl: 1, nab: 0, ncol: 0, h, rep: 0 },
    '10': { sp: r2(Math.max(0, net - w.sh)), tc: f.tc, sh: r2(w.sh), az: 0, cem: 0, rep: 0 },
    '11': { sp: net, tp: v.tp, umb: v.pint },
    '12': { per: pLoc, lrev: 5 * v.toi, tz: f.tz },
    '13': { sc: net, tci: v.tci, sh: 2 * v.toi, lana: 0, per: pLoc, tap: 1, mol: 0 },
    '14': { sr: r2(w.srBan), tr: v.tr, sco: v.coc ? w.sco : 0, gc: 3 * v.toi, sex: 0 },
    '18': { pp: v.pint, tj: 10 * v.pint, fpl: 0, ipl: 0 },
    '21': { hi: v.pint, cs: 1, top: v.pint },
    '22': { ext: v.toi, cam: 0, rej: 0, cal: 0, vcl: 0, chi: 0, ple: 0 },
    '23': sanitary({ ...v, ban: 0 }, { pipes: true, fixtures: true, connections: false, plants: 0 }),
    '24': { plano: v.inc, mat: up(v.sup / 200), mco: 1, dha: 0, lem: up(v.sup / 50), cfl: up(v.sup / 50) + 1 },
    '26': { con: 0, lsec: 15, tse: 0, closa: 0, bil, bto: Math.max(4, Math.round(v.sup / 6)), tes: units, cpa: up(bil / 2), lum: bil, lue: 1, vte: 0 },
    '33': { esp: v.toi, vt: v.vid },
    '34': { hab: 0, sp: net, enp: r1(walls * 0.1), pi: r2(walls), pc: v.tci === 3 ? net : 0, mch: v.tci === 5 ? net : 0, pe: 0, pue: v.pint, rej: 0 },
    '90': { mes: v.mes, ayu: Math.round(v.sup * 0.2), sc: v.sup, ser: 0, fle: Math.max(1, Math.round(v.sup / 25)), vol: v.dem ? 0 : 1 },
  };
  const board = (brick ? 0 : 2 * sint) + (v.tci === 3 ? net : 0);
  if (board > 0) rubros['15'] = { mas: r2(board), tot: 0, can: brick ? 0 : 6 * v.pint, enl: 0, ros: 0, rep: 0 };
  if (v.dem) rubros['01'] = { sec: v.sup, mm2: 0, em: 0.15, alt: h, port: 0, slos: 0, elos: 0.12, scie: net, srev: 0, spis: net, epis: 0.05, aber: 0, artef: 0, alto: 0 };
  if (v.aa > 0) rubros['29'] = { pre: units, s30: v.aa === 2 ? v.priv : 0, s45: 0, s60, dco: 3 * units };
  if (v.coc) rubros['31'] = { bm: 1.6, al: 1.6, col: 0, mes: 1, cal: 1, bot: v.toi };
  if (v.coc) rubros['30'] = { ana: 0, hor: 0, coc: 0, cam: 0, bac: 1, lvv: 0, tac: 1 };
  if (v.dat) rubros['36'] = { dat: Math.max(2, Math.round(v.sup / 10)), tv: 0, rck: 1, wap: up(v.sup / 80), por: 0, tpo: 1, aco: 1 };
  if (v.seg) rubros['37'] = { ala: 1, sen: up(v.sup / 25), cam: Math.max(2, up(v.sup / 50)), nvr: 1, cer: 0, cac: 0, dom: 0 };
  return { rubros };
}

export function obraRubros(id: ObraTipo, v: V): { rubros: RubroInputs; steel?: V; reform?: V; quantities?: Record<string, number> } {
  if (id === 'reforma') return refurbish(v);
  if (id === 'local') return commercial(v);
  const b = building(v);
  if (id === 'ampliacion') {
    // Vano de paso en el muro existente: 0,90 × 2,10 m.
    b.rubros['01'] = { sec: 10, mm2: 1.9, em: 0.15, alt: 2.1, port: v.por, slos: 0, elos: 0.12, scie: 0, srev: 0, spis: 0, epis: 0.1, aber: 0, artef: 0, alto: v.ubic === 2 ? 1 : 0 };
  }
  return b;
}

// ── Filas del presupuesto ───────────────────────────────────────────────────

/** Tareas que las plantillas por rubro proponen siempre y no van en estas obras. */
const EXCLUDED: Record<ObraTipo, Set<string>> = {
  // El hidrolavado es de obra existente. La limpieza de pintura y el esmalte en barandas no están
  // en el Catálogo ObraFlow (ya van la limpieza final y la baranda terminada).
  casa: new Set(['OF-PIN-014', 'OF-PIN-144', 'OF-PIN-150']),
  // Una ampliación usa los servicios y el cerco de la casa.
  ampliacion: new Set(['OF-PIN-014', 'OF-PIN-144', 'OF-PIN-150', 'OF-PRE-101', 'OF-PRE-102', 'OF-PRE-103', 'OF-DMT-008', 'OF-DMT-006', 'OF-ELE-104', 'OF-ELE-105', 'OF-ELE-110', 'OF-DOC-102']),
  reforma: new Set(['OF-PIN-014', 'OF-PIN-144', 'OF-PIN-150', 'OF-ELE-110']),
  local: new Set(['OF-PIN-014', 'OF-PIN-144', 'OF-PIN-150', 'OF-ELE-110']),
};
/** Misma tarea en dos rubros con superficies distintas: se suma. En las demás, queda la primera. */
const SUMMED = new Set(['OF-DMT-027', 'OF-EXC-006', 'OF-REV-106']);
const TRAMITES = new Set(['OF-PRE-105', 'OF-PRE-104', 'OF-DOC-103']);

const rubroNumber = (t: QuickTemplate) => t.name.slice(0, 2);

/** La plantilla del rubro; el 01 de una obra completa es siempre el de demolición parcial. */
export function rubroTemplate(templates: readonly QuickTemplate[], n: string): QuickTemplate | undefined {
  return n === '01' ? templates.find(t => t.id === 'rubro-01_demoliciones-1') : templates.find(t => rubroNumber(t) === n);
}

/**
 * Todas las tareas de la obra, en el orden de los rubros. Las que no van con lo elegido llegan sin
 * incluir (con cantidad 0 o la que tendrían) para que el usuario pueda sumarlas al revisar.
 */
export function buildObraRows(id: ObraTipo, v: V, templates: readonly QuickTemplate[]): QuickRow[] {
  const { rubros, steel, reform, quantities } = obraRubros(id, v);
  const parts: { n: string; rows: QuickRow[] }[] = Object.keys(rubros).sort().flatMap(n => {
    const t = rubroTemplate(templates, n);
    return t ? [{ n, rows: buildRows(t, { ...defaultValues(t), ...rubros[n] }) }] : [];
  });
  for (const p of parts) {
    for (const r of p.rows) {
      const q = quantities?.[r.task.code ?? ''];
      if (q !== undefined) r.quantity = r2(q);
    }
  }
  const extra = steel ? buildRows(STEEL_TEMPLATE, steel) : reform ? buildRows(REFORM_TEMPLATE, reform) : [];
  if (extra.length > 0) {
    for (const r of extra) {
      const n = r.rubro.slice(0, 2);
      const at = parts.findIndex(p => p.n >= n);
      if (at < 0) parts.push({ n, rows: [r] });
      else if (parts[at].n === n) {
        // En una reforma, los retiros van antes de cargar los escombros.
        const debris = steel ? 0 : parts[at].rows.findIndex(x => /^OF-DMT-02[467]$/.test(x.task.code ?? ''));
        parts[at].rows.splice(debris < 0 ? parts[at].rows.length : debris, 0, r);
      }
      else parts.splice(at, 0, { n, rows: [r] });
    }
  }
  const excluded = EXCLUDED[id];
  const seen = new Map<string, QuickRow>();
  const out: QuickRow[] = [];
  for (const { n, rows } of parts) {
    for (const r of rows) {
      const code = r.task.code ?? r.task.name;
      const skip = excluded.has(code)
        // El andamio sale de la superficie de fachada y la limpieza final, de los auxiliares.
        || (n === '02' && code === 'OF-AUX-001')
        || (n === '01' && code === 'OF-AUX-002')
        || (n === '16' && v.tcu <= 2 && /^OF-CUB-(008|011|012|014)$/.test(code))
        || (v.tram === 0 && TRAMITES.has(code))
        || (id === 'reforma' && !v.rs && code === 'OF-SAN-006')
        || (id === 'reforma' && !v.tac && r.rubro.endsWith('Agua caliente'));
      const row = { ...r, included: r.included && r.quantity > 0 && !skip };
      if (row.included) {
        const prev = seen.get(code);
        if (prev) {
          if (SUMMED.has(code)) prev.quantity = r2(prev.quantity + row.quantity);
          continue;
        }
        seen.set(code, row);
      }
      out.push(row);
    }
  }
  // Una tarea que ya entró por otro rubro no se ofrece otra vez.
  return out.filter(r => r.included || !seen.has(r.task.code ?? r.task.name));
}

/** Medidas iniciales de cada plantilla por rubro para una obra dada (por superficie o por lo guardado). */
export function rubroValues(templates: readonly QuickTemplate[], id: ObraTipo, touched: V): Record<string, V> {
  const { rubros } = obraRubros(id, resolveObra(obraType(id), touched));
  return Object.fromEntries(Object.entries(rubros).flatMap(([n, vals]) => {
    const t = rubroTemplate(templates, n);
    return t ? [[t.id, vals]] : [];
  }));
}

/** Datos de la obra que se guardan al crearla. */
export function obraProjectData(id: ObraTipo, v: V): { surface: number; constructionSystem?: string; structureType?: string; foundationType?: string; months: number } {
  const built = id === 'casa' || id === 'ampliacion';
  return {
    surface: v.sup,
    constructionSystem: built ? SYSTEM_NAME[v.sis] : undefined,
    structureType: built ? STRUCTURE_NAME[v.sis] : undefined,
    foundationType: built && v.ubic !== 2 ? FOUNDATION_NAME[v.fun] : undefined,
    months: v.mes,
  };
}
