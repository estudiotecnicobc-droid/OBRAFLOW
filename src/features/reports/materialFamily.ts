// Tipo de material para agrupar el pedido de cotización y la lista de compras.
// Si el material tiene categoría cargada se respeta; si no (los que llegan del Catálogo ObraFlow
// vienen sin categoría), se deduce del nombre, como los agruparía un corralón o un proveedor.

export const OTROS_MATERIALES = 'Otros materiales';
/** Trámites, tasas y derechos: van en el presupuesto pero no se le piden a un proveedor. */
export const TRAMITES_Y_TASAS = 'Trámites y tasas';
/** Alquileres de equipos y servicios (volquete, flete): se contratan, no se compran en el corralón. */
export const ALQUILERES = 'Alquileres y servicios';

const sinAcentos = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const FAMILIAS: [string, RegExp][] = [
  [TRAMITES_Y_TASAS, /aviso de obra|\btasas?\b|derechos? de|permiso municipal|sellado|honorarios?|matricula|visado|seguro de/],
  [ALQUILERES, /alquiler|volquete|contenedor|flete|acarreo/],
  ['Gas', /\bgas\b|epoxi|regulador|cano de gas|llave de paso de gas|flexible de gas|accesorios de gas/],
  ['Conductos y ventilación', /\bconductos?\b|rejilla|sombrerete|campana|extractor|aspirador eolico/],
  ['Equipos y artefactos', /bomba|caldera|calefactor|calefon|split|radiador|termotanque|horno|anafe|cocina a gas|estufa|grupo electrogeno|panel calefactor|ventilador|motor|termostato|soporte de unidad|fotovoltaic/],
  ['Seguridad, alarmas y datos', /camara ip|alarma|detector|central de|sensor|portero|control de acceso|cerradura electronica|rack|punto de acceso|grabador|domotica|timbre|matafuego|gabinete de incendio|cartel|cerco electrico/],
  ['Electricidad', /cable|caja (?:de )?(?:luz|rectangular|octogonal|mignon|estanca)|puesta a tierra|jabalina|pilar de acometida|tomacorriente|\btoma\b|interruptor|termomagnetic|disyuntor|diferencial|cano corrugado|corrugad|tablero|gabinete para \d+ modulos|\bled\b|luminaria|luz de emergencia|portalampara|ficha|borne|conector/],
  ['Sanitarios y agua', /termofusion|polipropileno|\bppr?\b|\bpex\b|multicapa|\bcano\b|caneria|codo|\btee\b|cupla|sifon|desague|pluvial|pileta|bacha|griferia|canilla|llave de paso|inodoro|bidet|lavatorio|ducha|banera|mampara|accesorios de bano|deposito|mochila|flexible|valvula|colector|tanque|camara de inspeccion|tapon|pvc/],
  ['Áridos, cementos y cales', /arena|piedra|canto rodado|cascote|tosca|cemento|\bcal\b|hidrofug|plasticor|hormigon|mortero|concreto|ceresita|aditivo|revoque|base coat|impermeabilizante|pasivante|desencofrante/],
  ['Ladrillos y premoldeados', /ladrillo|bloque|ticholo|retak|vigueta|viga pretensada|bovedilla|dintel|premoldead/],
  ['Cubiertas', /teja|cumbrera|canaleta|zingueria|chapa plegada|chapa prepintada|trapezoidal|sinusoidal|panel sandwich|policarbonato|claraboya|domo/],
  ['Placas, perfilería y siding', /\bplaca\b|durlock|montante|solera|masilla|cinta|yeso|cantonera|buna|larguero|travesano|cedral|siding|acustic|\bpg[cuo]\b|perfil omega|perfil perimetral|perfil buna|perfil pgo|perfileria t|perfil galvanizado|malla de fibra|malla fv|cielorraso/],
  ['Hierros y aceros', /hierro|acero|alambre|malla|clavo|estribo|perfil|varilla|planchuela|angulo|chapa|metal desplegado|fleje|baranda|escalera metalica|pergola|electrodo|puntal|anclaje metalico|separador|armadura|reja/],
  ['Pisos, revestimientos y pegamentos', /ceramic|porcelanato|azulejo|revestimiento|baldosa|adoquin|mosaico|venecita|\bpiso|escalon|zocalo|guardacanto|pastina|adhesivo|pegamento|klaukol|nivelador|autonivelante|endurecedor|plastificado|papel/],
  ['Pinturas', /pintura|latex|esmalte|barniz|enduido|fijador|imprimacion|convertidor|antioxido|rodillo|pincel|lija|diluyente|aguarras|estuco|fungicida|removedor/],
  ['Aislaciones y membranas', /membrana|aislante|aislacion|telgopor|poliestireno|placa de poliestireno|lana de vidrio|lana mineral|barrera|film|nylon|polietileno/],
  ['Maderas, muebles y mesadas', /madera|tirante|tabla|fenolico|placa osb|\bosb\b|melamina|mdf|mueble|placard|alacena|bajo mesada|mesada|granito|marmol|cuarzo|herraje|bisagra|corredera|machimbre|clavadera|estante|\bpino\b/],
  ['Fijaciones y selladores', /tarugo|tornillo|bulon|tuerca|arandela|fijacion|grampa|silicona|sellador|espuma|poliuretan|resina/],
  ['Aberturas y vidrios', /puerta|hoja de puerta|ventana|banderola|ventiluz|marco|vidri|espejo|dvh|burlete|cortina|cinta y enrollador|persiana|mosquitero|porton|cerradura|barral|falleba|pasador|cierrapuertas|tope de puerta|tapa de inspeccion/],
  ['Parquización', /cesped|semilla|tierra negra|planta|arbusto|riego|geotextil/],
  ['Insumos de obra', /bolsa|proteccion personal|herramienta|carton|cinta de embalar/],
];

/**
 * Familia del material. Gana la palabra que aparece primero en el nombre (el sustantivo
 * principal: «Pintura para piletas» es pintura, «Pileta de patio con rejilla» es sanitario);
 * si dos empiezan en el mismo lugar, la más específica (la coincidencia más larga).
 */
export function materialFamily(mat: { name: string; category?: string | null }): string {
  const cat = mat.category?.trim();
  if (cat) return cat;
  const name = sinAcentos(mat.name || '');
  let best: { family: string; index: number; length: number } | null = null;
  for (const [family, re] of FAMILIAS) {
    const all = [...name.matchAll(new RegExp(re.source, 'g'))];
    for (const m of all) {
      const index = m.index ?? 0;
      const length = m[0].length;
      if (!best || index < best.index || (index === best.index && length > best.length)) best = { family, index, length };
    }
  }
  return best?.family ?? OTROS_MATERIALES;
}
