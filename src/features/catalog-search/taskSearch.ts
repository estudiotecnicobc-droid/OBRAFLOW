/**
 * Buscador de tareas del catálogo: por palabras sueltas, en cualquier orden, sin acentos, con
 * plurales y con los sinónimos de obra. Mira el nombre, la descripción, el rubro y el código.
 */
export interface SearchableTask {
  name: string;
  code?: string;
  description?: string;
  category?: string;
}

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'para', 'por', 'y', 'o', 'a', 'al', 'un', 'una', 'cm', 'mm', 'x']);

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  // H°A°, H.A. y HA se leen «hormigón armado».
  .replace(/\bh\s*[°º.]\s*a\s*[°º.]?(?![a-z])|\bha\b/g, 'hormigon armado ')
  .replace(/\bh[ -](?=\d)/g, 'h');

const words = (s: string) => plain(s).split(/[^a-z0-9ñ]+/).filter(Boolean);

/** Raíz para comparar: «paredes» → «pared», «cerámicos» → «ceramic», «excavar» → «excav». */
function stem(w: string): string {
  if (/\d/.test(w)) return w;
  if (w.length >= 6 && /[aei]r$/.test(w)) return w.slice(0, -2);
  let s = w;
  if (s.length > 4) s = s.endsWith('es') && !/[aeiou]es$/.test(s) ? s.slice(0, -2) : s.replace(/s$/, '');
  return s.length >= 6 ? s.replace(/[aeo]$/, '') : s;
}

/** Cómo le dicen a lo mismo: raíz escrita → raíces o frases que también valen. */
const SYNONYMS: Record<string, string[]> = {
  pared: ['muro', 'tabiqu', 'mamposter'],
  muro: ['pared', 'tabiqu', 'mamposter'],
  tabiqu: ['muro', 'pared'],
  mamposter: ['muro', 'ladrillo'],
  durlock: ['placa de yeso'],
  pladur: ['placa de yeso', 'durlock'],
  yeso: ['durlock'],
  azulej: ['revestimiento ceramic', 'revestimiento de porcelanato', 'revestimiento de paredes', 'revestimiento entre mesada'],
  mosaic: ['baldosa', 'granitic'],
  enchuf: ['tomacorrient', 'toma especial', 'tomas especial'],
  tomacorrient: ['toma especial', 'tomas especial'],
  llave: ['tablero', 'griferi'],
  termic: ['termomagnetic', 'tablero'],
  disyuntor: ['tablero', 'diferencial'],
  luz: ['iluminacion', 'luminaria', 'led'],
  lampar: ['luminaria', 'aplique'],
  foco: ['luminaria'],
  cano: ['caneri'],
  canill: ['griferi'],
  griferi: ['canill'],
  bacha: ['pileta', 'lavatorio'],
  techo: ['cubierta', 'cabriada'],
  cielo: ['cielorraso'],
  raso: ['cielorraso'],
  hierro: ['acero', 'armadura'],
  acero: ['hierro', 'armadura'],
  armadur: ['acero'],
  fierro: ['acero', 'hierro'],
  escombro: ['volquete'],
  contenedor: ['volquete'],
  humedad: ['hidrofug', 'impermeab'],
  impermeabilizacion: ['membrana', 'hidrofug'],
  impermeabiliz: ['membrana', 'hidrofug'],
  ventan: ['banderola', 'puerta ventana'],
  abertur: ['ventana', 'puerta'],
  retak: ['hcca'],
  framing: ['frame'],
  cimient: ['zapata', 'fundacion'],
  fundacion: ['cimiento', 'zapata', 'platea', 'pilot'],
  tierr: ['suelo'],
  excav: ['zanj', 'pozo'],
  pint: ['latex', 'esmalte'],
  pintur: ['latex', 'esmalte'],
  parquiz: ['cesped'],
  pasto: ['cesped'],
  terraz: ['azotea', 'balcon', 'cubierta'],
  sacar: ['retiro', 'demolicion', 'picado'],
  romp: ['demolicion', 'picado'],
  quit: ['retiro', 'demolicion', 'picado'],
  picar: ['picado'],
  tirar: ['demolicion'],
  poner: ['colocacion'],
  cambi: ['reemplazo', 'recambio'],
  arregl: ['reparacion', 'ajuste'],
  roto: ['reparacion'],
  rota: ['reparacion'],
  agujer: ['perforacion', 'apertura'],
  goter: ['reparacion puntual', 'reparacion de techo'],
  salitr: ['humedad'],
  moho: ['antihongo', 'fungicida'],
  hongo: ['antihongo', 'fungicida'],
  casa: ['vivienda'],
  leca: ['arcilla expandida'],
  telgopor: ['poliestireno', 'eps'],
  quinch: ['galeria', 'parrilla'],
  zingueri: ['limahoya', 'canaleta', 'babeta'],
  cenef: ['alero'],
  alucobond: ['panel compuesto'],
  grafiti: ['antigrafiti'],
  graffiti: ['antigrafiti'],
  ciego: ['podotactil', 'absorbent'],
  plomeri: ['sanitari'],
  destapacion: ['destape'],
  cloac: ['desague'],
  grasa: ['interceptora'],
  graser: ['grasa'],
  desengrasador: ['grasa'],
  fosa: ['camara'],
  septic: ['biodigestor'],
  sanitrit: ['triturador'],
  sprinkl: ['rociador'],
  extintor: ['matafuego'],
  zeppelin: ['granel'],
  garrafon: ['granel'],
  discapacitad: ['accesib'],
  silla: ['accesib'],
  rueda: ['accesib'],
  auto: ['vehiculo'],
  jardin: ['exterior'],
  galponer: ['industrial'],
  automatic: ['automatizad', 'motor'],
  climatiz: ['bomba de calor', 'aire acondicionado'],
  loza: ['losa'],
  instal: ['colocacion'],
  wifi: ['datos', 'cableado estructurado'],
  descarg: ['puesta a tierra'],
  contain: ['contenedor'],
  blindex: ['vidrio templado', 'vidriera'],
  plegabl: ['plegadiz'],
  correder: ['corrediz'],
  gato: ['marinera'],
  alambrad: ['alambre', 'malla electrosoldada'],
  guardarrop: ['locker', 'vestidor'],
  letrer: ['cartel'],
  marquesin: ['cartel luminoso'],
  bajad: ['vado', 'rampa'],
  estacionamient: ['cochera'],
  honorari: ['direccion de obra', 'coordinacion de gremios'],
  coordinador: ['coordinacion'],
};

interface Haystack { name: string; nameWords: string[]; rest: string; restWords: string[]; cat: string[]; code: string }
const cache = new WeakMap<SearchableTask, Haystack>();

function haystack(t: SearchableTask): Haystack {
  let h = cache.get(t);
  if (!h) {
    // Lo que la tarea aclara que no incluye no cuenta como coincidencia.
    const nameWords = words(t.name), restWords = words((t.description ?? '').replace(/no incluye[^.]*/gi, ''));
    h = { name: nameWords.join(' '), nameWords, rest: restWords.join(' '), restWords, cat: words(t.category ?? ''), code: plain(t.code ?? '') };
    cache.set(t, h);
  }
  return h;
}

/** Un número tiene que coincidir entero («18» no encuentra «180», pero sí «18x18x33»). */
const startsAny = (list: string[], term: string) =>
  list.some(w => (/^\d+$/.test(term) ? w === term || w.startsWith(term + 'x') : w.startsWith(term)));

const inName = (h: Haystack, term: string) => (term.includes(' ') ? h.name.includes(term) : startsAny(h.nameWords, term));
const inRest = (h: Haystack, term: string) => (term.includes(' ') ? h.rest.includes(term) : startsAny(h.restWords, term));

function tokenScore(h: Haystack, token: string): number {
  const alt = SYNONYMS[token] ?? [];
  if (inName(h, token)) return 8;
  if (alt.some(a => inName(h, a))) return 5;
  if (inRest(h, token)) return 3;
  if (startsAny(h.cat, token)) return 2;
  if (alt.some(a => inRest(h, a) || startsAny(h.cat, a))) return 1;
  return 0;
}

export type TaskMatcher = (t: SearchableTask) => number;

/** Devuelve el puntaje de cada tarea para lo que se escribió; 0 si no corresponde. */
export function taskMatcher(query: string): TaskMatcher {
  const code = plain(query).trim();
  const all = words(query);
  const useful = all.filter(w => !STOP.has(w));
  const tokens = (useful.length ? useful : all).map(stem);
  if (!code) return () => 1;
  return t => {
    const h = haystack(t);
    if (h.code && (h.code === code || (code.length >= 3 && h.code.includes(code)))) return 1000;
    if (!tokens.length) return 0;
    let total = 0;
    for (const token of tokens) {
      const s = tokenScore(h, token);
      if (!s) return 0;
      total += s;
    }
    // A igual coincidencia, primero el nombre más corto: suele ser la tarea más general.
    return total / tokens.length + 1 / (10 + h.nameWords.length);
  };
}

/** Tareas que corresponden a lo escrito, de la más parecida a la menos. Sin texto, la lista igual. */
export function searchTasks<T extends SearchableTask>(tasks: readonly T[], query: string): T[] {
  if (!query.trim()) return [...tasks];
  const score = taskMatcher(query);
  return tasks.map(t => ({ t, s: score(t) })).filter(r => r.s > 0).sort((a, b) => b.s - a.s).map(r => r.t);
}
