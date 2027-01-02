/**
 * Contenido de la pantalla «Ayuda»: guía para empezar, preguntas frecuentes y novedades.
 *
 * Fuente única del texto de ayuda de ObraFlow. Reemplaza al doc de Drive «ObraFlow — Guía de ayuda»
 * como lugar donde se mantiene; el doc queda como copia de lectura.
 *
 * Reglas para editar:
 * - Describir solo lo que está publicado en obraflow.net (no lo que está en vista previa).
 * - Lenguaje simple, en voseo, sin términos técnicos de programación.
 * - Nombres de botones y pantallas entre «» o en **negrita**, tal como aparecen en la app.
 * - Formato en línea admitido: **negrita**. Nada más.
 * - Cada mejora publicada suma una entrada en CHANGELOG (arriba de todo) y, si cambia cómo se usa algo,
 *   actualiza su artículo.
 *
 * Verificado contra main dd68a4f (PR #83, 09/11/2026).
 */

export type HelpBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'tip'; text: string }
  | { type: 'warn'; text: string };

export type HelpSectionId = 'primeros-pasos' | 'presupuesto' | 'obra' | 'catalogo' | 'celular';

export interface HelpSection {
  id: HelpSectionId;
  title: string;
  description: string;
}

export interface HelpArticle {
  id: string;
  section: HelpSectionId;
  title: string;
  summary: string;
  /** Pestaña de la app a la que lleva el botón «Ir a esta pantalla» (valor de activeTab). */
  tab?: string;
  keywords?: string[];
  blocks: HelpBlock[];
}

export type FaqCategory = 'cuenta' | 'presupuesto' | 'computo' | 'precios' | 'obra' | 'general';

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  /** Artículo de la guía para ampliar. */
  articleId?: string;
}

export type ChangelogTag = 'nuevo' | 'mejora' | 'corrección';

export interface ChangelogEntry {
  id: string;
  /** AAAA-MM-DD, fecha en que quedó publicado. */
  date: string;
  tag: ChangelogTag;
  title: string;
  body: string;
  articleId?: string;
}

// ---------------------------------------------------------------------------
// Secciones de la guía
// ---------------------------------------------------------------------------

export const HELP_SECTIONS: HelpSection[] = [
  { id: 'primeros-pasos', title: 'Primeros pasos', description: 'Qué es ObraFlow, la obra de ejemplo y cómo crear tu primera obra.' },
  { id: 'presupuesto', title: 'Presupuesto y cómputo', description: 'Medir, presupuestar y revisar el costo de cada tarea.' },
  { id: 'obra', title: 'Obra y reportes', description: 'Aprobar el presupuesto, planificar y sacar reportes.' },
  { id: 'catalogo', title: 'Catálogo y personal', description: 'Tareas, análisis de precio, fichas técnicas y cuadrillas.' },
  { id: 'celular', title: 'En el celular', description: 'Qué se puede hacer desde el teléfono.' },
];

export const FAQ_CATEGORIES: { id: FaqCategory; title: string }[] = [
  { id: 'general', title: 'General' },
  { id: 'cuenta', title: 'Cuenta y obras' },
  { id: 'presupuesto', title: 'Presupuesto' },
  { id: 'computo', title: 'Cómputo y medición' },
  { id: 'precios', title: 'Precios e índices' },
  { id: 'obra', title: 'Obra y reportes' },
];

// ---------------------------------------------------------------------------
// Guía para empezar
// ---------------------------------------------------------------------------

export const HELP_ARTICLES: HelpArticle[] = [
  // --- Primeros pasos -------------------------------------------------------
  {
    id: 'como-se-trabaja',
    section: 'primeros-pasos',
    title: 'Cómo se trabaja en ObraFlow',
    summary: 'El recorrido de una obra: medir, presupuestar, aprobar y seguir la obra.',
    keywords: ['flujo', 'etapas', 'empezar', 'qué es'],
    blocks: [
      { type: 'p', text: 'ObraFlow acompaña una obra en dos etapas:' },
      {
        type: 'ol',
        items: [
          '**Presupuesto:** medís las tareas, ObraFlow calcula materiales, mano de obra y equipos con su análisis de precio, y armás el presupuesto con sus totales.',
          '**Obra:** cuando el cliente aprueba, tocás **«Aprobar y pasar a obra»**. Se guarda la línea base y se habilitan la planificación, el avance y el control.',
        ],
      },
      { type: 'p', text: 'Mientras la obra está en presupuesto, las opciones de **Obra** de la barra lateral aparecen con un candado: se habilitan al aprobar.' },
      { type: 'tip', text: 'Si es la primera vez que entrás, empezá por la obra de ejemplo: tiene todo cargado y podés cambiar lo que quieras.' },
    ],
  },
  {
    id: 'obra-de-ejemplo',
    section: 'primeros-pasos',
    title: 'La obra de ejemplo',
    summary: 'Una vivienda de 70 m² ya presupuestada para recorrer y probar.',
    tab: 'settings',
    keywords: ['ejemplo', 'demo', 'reiniciar', 'borrar', 'casa 70'],
    blocks: [
      { type: 'p', text: 'Cuando entrás por primera vez, ObraFlow arma una obra de ejemplo: una vivienda en planta baja de 70 m² (10 × 7 m), de ladrillo con losa, en un lote de 10 × 30 m. Tarda uno o dos minutos y se arma en segundo plano: abajo a la derecha aparece un indicador chico con el porcentaje (tocalo para ver el detalle) y, mientras tanto, podés recorrer ObraFlow. No cierres la pestaña hasta que termine. Al terminar, aparece un aviso que te ofrece ir al presupuesto.' },
      {
        type: 'ul',
        items: [
          'Tiene 162 tareas con su cantidad, su análisis de precio y los rubros oficiales.',
          'Algunas cantidades salen de una planilla de medición (por ejemplo, la losa y el porcelanato): tienen la etiqueta **Medido**.',
          'Podés cambiar todo lo que quieras para probar.',
        ],
      },
      { type: 'p', text: '**Para volver a empezar:** en **Ajustes de la obra**, tocá **Reiniciar**. La obra vuelve a armarse como al principio y se pierden los cambios.' },
      { type: 'p', text: '**Para borrarla:** en **Ajustes de la obra**, tocá **Borrar**. No se vuelve a crear sola. Si después la querés de nuevo, en **Mis proyectos** tocá **Obra de ejemplo** (o **Explorá la obra de ejemplo** si no tenés obras).' },
      { type: 'tip', text: 'Las tareas de la obra de ejemplo quedan copiadas en tu **Catálogo maestro**, así las podés usar en tus obras.' },
    ],
  },
  {
    id: 'crear-obra',
    section: 'primeros-pasos',
    title: 'Crear tu primera obra',
    summary: 'Desde Mis proyectos: la obra y su presupuesto en el mismo asistente.',
    keywords: ['nuevo proyecto', 'nueva obra', 'asistente', 'crear', 'superficie', 'sistema constructivo'],
    blocks: [
      {
        type: 'ol',
        items: [
          'En **Mis proyectos**, tocá **Nuevo Proyecto** (o **Crear mi obra** si todavía no tenés ninguna).',
          'Poné el nombre de la obra. El cliente y la dirección son opcionales.',
          'Elegí qué vas a presupuestar: una obra completa (casa nueva, ampliación, reforma integral, o local u oficina), un trabajo puntual o uno o varios rubros.',
          'Cargá las medidas y elegí las opciones. En la obra completa, el costo directo estimado y las cantidades principales cambian con cada dato.',
          'Revisá las tareas y tocá **Crear la obra**. El presupuesto se carga solo en uno o dos minutos; mientras tanto podés recorrer la obra, sin cerrar la pestaña.',
        ],
      },
      { type: 'p', text: 'En una obra completa, la superficie, la planta, los dormitorios, los baños y el sistema constructivo definen las cantidades de todos los rubros. En **Medidas que calculamos por vos** están el perímetro, los muros interiores, las aberturas y el plazo: si tenés el plano, corregilos ahí y se recalcula todo.' },
      { type: 'p', text: 'En algunas opciones de fundación, muros, losas y techo aparece **Ver detalle**: abre el detalle constructivo en **Corte** o en **3D**. Es ilustrativo y no cambia lo que elegiste. Si el presupuesto no incluye alguna capa del dibujo, lo vas a ver en un aviso.' },
      { type: 'warn', text: 'Es un anteproyecto. Las fundaciones y la estructura se estiman con proporciones habituales: ajustalas con el cálculo estructural y el estudio de suelos.' },
      { type: 'p', text: 'Si preferís arrancar de cero, tocá **Crear la obra sin presupuesto**. Después podés cargarla desde **Presupuesto rápido**.' },
      { type: 'tip', text: 'Cargá la superficie de la obra en sus datos: ObraFlow la usa para avisarte si alguna cantidad es excesiva para el tamaño de la obra.' },
    ],
  },
  {
    id: 'barra-lateral',
    section: 'primeros-pasos',
    title: 'Cómo moverte por la app',
    summary: 'Qué hay en cada parte de la barra lateral.',
    keywords: ['menú', 'barra lateral', 'navegar', 'secciones'],
    blocks: [
      {
        type: 'ul',
        items: [
          '**Inicio:** el resumen de la obra abierta: total, plazo, curva de avance y próximos pasos.',
          '**Presupuesto:** cómputo, ítems y análisis de costos. Es donde vas a pasar la mayor parte del tiempo.',
          '**Obra:** planificación, avance y control, personal y máquinas de la obra, reportes y ajustes. Planificación y avance se habilitan al aprobar el presupuesto.',
          '**Más herramientas:** subcontratistas, recepción de remitos, control de calidad y documentación.',
          '**Empresa:** lo que vale para todas tus obras: **Mano de obra**, **Mis máquinas**, **Catálogo maestro**, **Equipo y permisos** y **Configuración**.',
        ],
      },
      { type: 'p', text: 'Arriba de la barra está la obra abierta: tocala para cambiar de obra. Abajo está **Cerrar sesión**.' },
      { type: 'tip', text: 'Podés achicar la barra para ganar espacio. Si la achicás, pasá el mouse por cada ícono para ver su nombre.' },
    ],
  },

  // --- Presupuesto y cómputo ------------------------------------------------
  {
    id: 'presupuesto-organizacion',
    section: 'presupuesto',
    title: 'Cómo está organizado el presupuesto',
    summary: 'Las tres pestañas: Cómputo, Ítems y presupuesto, Análisis de costos.',
    tab: 'budget',
    keywords: ['pestañas', 'cómputo', 'ítems', 'análisis', 'rubros'],
    blocks: [
      { type: 'p', text: 'El presupuesto de cada obra tiene tres pestañas, en el orden en que se trabaja:' },
      {
        type: 'ol',
        items: [
          '**Cómputo:** medís por dimensiones (por ejemplo, un muro de 6 × 2,6 m) y ObraFlow calcula la cantidad y los materiales.',
          '**Ítems y presupuesto:** la lista de tareas de la obra, con su cantidad, su costo y su precio. Es la pantalla principal.',
          '**Análisis de costos:** el detalle de cada tarea: cuánto es material, cuánto mano de obra y cuánto equipos.',
        ],
      },
      { type: 'p', text: 'Podés empezar por cualquiera. Lo que cargues en una se refleja en las otras.' },
      { type: 'p', text: 'En **Ítems y presupuesto**, a la izquierda está el índice de rubros, con el costo directo y el botón **Agregar rubro**. A la derecha, la lista de ítems, con los totales y el cuadro empresario al pie (gastos generales, beneficio e impuestos).' },
      { type: 'p', text: '**Cómo cargar números:** los decimales van con coma (2,5) o con punto (2.5). Para subir o bajar un valor de a poco, usá las flechitas del campo o las teclas ↑ y ↓.' },
    ],
  },
  {
    id: 'presupuesto-rapido',
    section: 'presupuesto',
    title: 'Presupuesto rápido',
    summary: 'Armar la lista de tareas de una obra, un trabajo o un rubro con pocas medidas.',
    tab: 'budget',
    keywords: ['rápido', 'plantillas', 'durlock', 'pintura', 'cocina'],
    blocks: [
      {
        type: 'ol',
        items: [
          'En **Ítems y presupuesto**, tocá **Presupuesto rápido** (en pantallas chicas es el botón ⚡).',
          'Elegí una obra completa, un trabajo puntual o uno o varios rubros: hay desde demolición hasta instalaciones, y sistemas en seco tipo Durlock.',
          'Cargá las medidas que te pide.',
          'Revisá las tareas que propone y agregalas al presupuesto.',
        ],
      },
      { type: 'p', text: 'Las medidas iniciales de cada rubro salen de lo que cargaste al crear la obra o, si no, de su superficie. Sin superficie, son las de una vivienda tipo de 70 m².' },
      { type: 'p', text: 'Cada tarea llega con su análisis de precio. Después las podés editar como cualquier otro ítem.' },
      { type: 'p', text: 'Si el presupuesto ya tiene una tarea que hace el mismo trabajo, la propuesta llega destildada con la etiqueta **Ya incluida** y dice cuál es: por ejemplo, la limpieza final de otra plantilla, o el látex de paredes cuando ya está la «Pintura látex» de Durlock, que trae fijador y látex. Si cargás dos plantillas juntas, la segunda no repite lo que ya trae la primera (**Repetida en esta carga**).' },
      { type: 'p', text: 'En Durlock, si pedís lana de vidrio y el sistema de tabique elegido ya la trae, te lo avisa y no la agrega aparte. Los refuerzos para colgar se cargan por cantidad de muebles o TV: cada uno se computa como 1,2 ml. La plantilla de pintura toma la superficie de la obra, arranca sin exterior y acepta los m² de paredes medidos en lugar del cálculo estimado.' },
      { type: 'tip', text: 'También podés sumar tareas del Catálogo ObraFlow o del Presupuesto rápido desde cada rubro, con **Agregar Nueva Tarea**.' },
    ],
  },
  {
    id: 'agregar-tarea-apu',
    section: 'presupuesto',
    title: 'Agregar una tarea y leer su análisis de precio (APU)',
    summary: 'Qué lleva cada unidad de una tarea y cuánto cuesta.',
    tab: 'budget',
    keywords: ['APU', 'análisis de precio', 'agregar tarea', 'composición', 'cuadrilla', 'h-h'],
    blocks: [
      {
        type: 'ol',
        items: [
          'En **Ítems y presupuesto**, tocá **Agregar Nueva Tarea** al final de un rubro.',
          'Buscá la tarea o elegila de la lista.',
          'Abajo aparece la **Composición del APU**: todo lo que lleva una unidad de esa tarea (por ejemplo, 1 m³ de base) y cuánto cuesta.',
          'Cargá la cantidad y tocá **Agregar ítem**.',
        ],
      },
      {
        type: 'ul',
        items: [
          '**Materiales:** cada material con su cantidad por unidad y su costo.',
          '**Mano de obra:** la cuadrilla (por ejemplo, «1 Oficial + 1,5 Ayudante»), cuánto rinde por día y, por cada oficio, las horas-hombre por unidad y su costo.',
          '**Equipos y otros costos:** horas de equipo por unidad y montos fijos.',
        ],
      },
      { type: 'warn', text: 'Si algo aparece en ámbar («Sin precio», «Oficio no encontrado»), a ese recurso le falta el precio y el costo de la tarea queda por debajo del real. Cargalo en **Mano de obra → Oficios y cuadrillas** (oficios) o en el **Catálogo maestro** (materiales y equipos).' },
    ],
  },
  {
    id: 'etiquetas-cantidad',
    section: 'presupuesto',
    title: 'De dónde sale cada cantidad',
    summary: 'Las etiquetas Manual, Medido, Calculador y Medido ≠.',
    tab: 'budget',
    keywords: ['etiqueta', 'manual', 'medido', 'calculador', 'origen'],
    blocks: [
      { type: 'p', text: 'Debajo de cada cantidad hay una etiqueta que dice de dónde sale ese número:' },
      {
        type: 'ul',
        items: [
          '**Manual:** lo escribiste a mano.',
          '**Medido:** sale de la planilla de medición del ítem.',
          '**Calculador:** lo cargó el cómputo por dimensiones.',
          '**Medido ≠** (en ámbar): el ítem tiene planilla, pero la cantidad no coincide con lo que suma la planilla. Abrila para revisar; con **Usar la planilla** vuelve al total medido.',
        ],
      },
    ],
  },
  {
    id: 'planilla-medicion',
    section: 'presupuesto',
    title: 'Medir un ítem con la planilla de medición',
    summary: 'Una línea por sector; el total pasa solo al presupuesto.',
    tab: 'budget',
    keywords: ['planilla', 'medición', 'medir', 'descontar', 'vanos'],
    blocks: [
      {
        type: 'ol',
        items: [
          'En **Ítems y presupuesto**, hacé clic en la etiqueta de la cantidad del ítem (por ejemplo, «Manual»). También se abre con doble clic en la cantidad.',
          'Se abre un panel a la derecha. Tocá **Agregar línea de medición**. La primera línea arranca con la cantidad que ya tenía el ítem, así no perdés nada.',
          'Agregá una línea por cada sector: descripción (por ejemplo, «Muro eje A»), las medidas y cuántas veces se repite. La planilla pide solo las medidas que corresponden a la unidad del ítem (en m² no pide alto, en ml solo largo).',
          'El total se calcula solo y la cantidad del ítem se actualiza al instante. No hace falta guardar.',
          'Cerrá el panel con la ✕, con Esc o haciendo clic afuera.',
        ],
      },
      { type: 'p', text: '**Para descontar** (por ejemplo, un vano en un muro), marcá esa línea para que reste. Si los descuentos superan lo medido, el total queda en 0 hasta que lo corrijas.' },
      { type: 'tip', text: 'Si una línea no es una multiplicación de medidas, escribí directamente el subtotal en la última columna.' },
      { type: 'warn', text: 'Por ahora la planilla se guarda en la computadora donde la cargaste. Pronto se va a ver desde cualquier dispositivo.' },
    ],
  },
  {
    id: 'computo-por-dimensiones',
    section: 'presupuesto',
    title: 'Usar el cómputo por dimensiones y mandarlo al presupuesto',
    summary: 'Medís la tarea y ObraFlow calcula cantidad, materiales y precio.',
    tab: 'budget',
    keywords: ['cómputo', 'dimensiones', 'calculador', 'enviar al presupuesto', 'materiales'],
    blocks: [
      {
        type: 'ol',
        items: [
          'Entrá a la pestaña **Cómputo** → **Por dimensiones**.',
          'Elegí la tarea (por ejemplo, «Excavación a cielo abierto») y cargá las medidas.',
          'Para elementos que se repiten, usá los paneles de elementos iguales (muros, pisos, hormigón armado) y de aberturas.',
          'Repetí con todas las tareas que quieras computar. A la derecha ves el listado y los materiales.',
          'Tocá **Enviar al presupuesto**: las tareas nuevas se agregan como ítems y las que ya estaban actualizan su cantidad, sin duplicarse.',
          'Tocá **Ver en presupuesto →**. Te lleva a la lista y resalta lo que se agregó o cambió.',
        ],
      },
      { type: 'warn', text: 'Si aparece un aviso en ámbar («… está 3 veces»), esa tarea está repetida en tu presupuesto y ObraFlow no adivina cuál actualizar. Dejá una sola o corregí la cantidad a mano.' },
    ],
  },
  {
    id: 'computo-esquema-condiciones',
    section: 'presupuesto',
    title: 'El esquema y las condiciones de cada tarea del cómputo',
    summary: 'Qué mide la tarea, qué incluye y qué no.',
    tab: 'budget',
    keywords: ['esquema', 'incluye', 'no incluye', 'cómo se mide', 'corte'],
    blocks: [
      { type: 'p', text: 'Al elegir una tarea en **Cómputo → Por dimensiones**:' },
      {
        type: 'ul',
        items: [
          '**El esquema** muestra la tarea en corte o en vista (el muro con su pieza, el revoque con sus capas, la viga con su sección). Se ajusta a las medidas que cargás.',
          'Lo que la tarea computa está en azul. Lo que no incluye está punteado y dice «aparte» (por ejemplo, el encofrado de una losa hecha en obra).',
          '**Cómo se mide:** qué medida se carga (superficie, volumen en banco, longitud, en proyección).',
          '**Incluye:** qué materiales y trabajos entran en la tarea.',
          '**No incluye:** lo que se computa en otra tarea. Revisalo para no olvidarte nada en el presupuesto.',
        ],
      },
    ],
  },
  {
    id: 'precios-computo',
    section: 'presupuesto',
    title: 'De dónde salen los precios del cómputo',
    summary: 'Precio de referencia ObraFlow o el de tu empresa.',
    tab: 'budget',
    keywords: ['precio', 'referencia', 'tu empresa', 'sin precio', 'parcial'],
    blocks: [
      {
        type: 'ul',
        items: [
          'Cada material del cómputo toma el **precio de referencia del Catálogo ObraFlow** (AMBA, octubre 2026). Debajo del precio dice **ObraFlow**.',
          'Si en tu empresa tenés **ese mismo material** con un precio cargado, se usa el tuyo. Debajo del precio dice **tu empresa**.',
          'Si un material no tiene precio, aparece en ámbar con «sin precio» y el subtotal dice «(parcial)». Al enviar al presupuesto, te avisa cuántos materiales quedaron sin precio.',
          'Las tareas de excavación y relleno no llevan materiales: su costo es de mano de obra y equipo.',
          'Al **Enviar al presupuesto**, cada tarea usa el APU de tu empresa. Si no tenés uno, se copia el del **Catálogo ObraFlow** con su mano de obra y rendimiento. Si la tarea todavía no tiene APU en el catálogo, entra sin precio y el aviso te dice cuál es.',
        ],
      },
    ],
  },
  {
    id: 'salud-presupuesto',
    section: 'presupuesto',
    title: 'Los avisos de «Salud del presupuesto»',
    summary: 'ObraFlow revisa el presupuesto mientras trabajás.',
    tab: 'budget',
    keywords: ['salud', 'avisos', 'errores', 'revisión', 'ignorar'],
    blocks: [
      { type: 'p', text: 'Arriba de la lista de ítems hay una franja que revisa el presupuesto: **verde** si no encontró problemas, **ámbar** si hay cosas para revisar y **roja** si hay al menos un error que afecta el total.' },
      { type: 'p', text: 'Cada aviso tiene un botón **Ver**: abre el rubro, te lleva al ítem y lo marca. Tocá **Ver** de nuevo para pasar al siguiente.' },
      {
        type: 'ul',
        items: [
          '**Ítems sin precio:** la tarea suma $0. Revisá su análisis de precio.',
          '**Cantidad multiplicada por 10, 100 o 1000:** casi siempre es un decimal mal cargado (25 en lugar de 2,5). Se compara con la planilla de medición o, si no hay planilla, con la cantidad que propuso el presupuesto rápido.',
          '**Cantidad 0:** el ítem está pero no suma.',
          '**Recursos sin precio en su análisis:** el costo queda por debajo del real.',
          '**Cantidad que no coincide con su planilla:** abrí la planilla y tocá **Usar la planilla**.',
          '**Un ítem concentra más de la mitad del costo:** puede estar bien, pero conviene revisarlo.',
          '**Cantidad excesiva para la superficie de la obra:** aparece si cargaste la superficie en los datos de la obra.',
          '**Ítem en planta más grande que la obra:** una losa, capa de compresión, contrapiso, carpeta, piso o cielorraso de más de 1,5 veces la superficie de la obra (2 veces para cubiertas, por aleros y pendiente). Es un error: corregí la cantidad o la superficie de la obra.',
          '**Precio unitario muy distinto de ítems similares:** más de 5 veces mayor o menor que los del mismo rubro y la misma unidad.',
          '**Tarea repetida:** si es a propósito (por sector), cambiale el nombre a cada una.',
          '**Ítems que hacen el mismo trabajo:** dos tareas distintas que cobran lo mismo, como dos limpiezas finales o la pintura látex de Durlock junto con el látex de paredes de la plantilla de pintura. Dejá una sola, o ignoralo si son sectores distintos.',
          '**Sin mano de obra:** la tarea lleva varios materiales pero ninguna cuadrilla.',
        ],
      },
      { type: 'tip', text: 'Si un aviso no es un error (por ejemplo, una tarea de un subcontratista sin cuadrilla propia), llegá al ítem con **Ver** y tocá **No es un error, ignorar en este ítem**. Para volver a verlos, tocá **restablecer**. Por ahora los descartes se guardan en la computadora donde los hiciste.' },
    ],
  },
  {
    id: 'analisis-costos',
    section: 'presupuesto',
    title: 'Revisar el análisis de costos',
    summary: 'Materiales, mano de obra y equipos de cada tarea, por rubro.',
    tab: 'budget',
    keywords: ['análisis de costos', 'incidencia', 'desglose'],
    blocks: [
      {
        type: 'ol',
        items: [
          'Entrá a la pestaña **Análisis de costos**.',
          'Los ítems están agrupados por rubro, igual que en el presupuesto. Desplegá un rubro con la flecha.',
          'Cada fila muestra la cantidad (con su etiqueta), el precio unitario, el subtotal y la incidencia sobre el total.',
          'Desplegá una tarea con la flecha para ver su análisis: cada material, oficio y equipo con su cantidad y su costo por unidad.',
          'Para cambiar algo del análisis, tocá **Editar APU** debajo del desglose.',
        ],
      },
      { type: 'p', text: 'La cantidad no se edita acá. Si hacés clic en ella, se abre la planilla de medición.' },
    ],
  },
  {
    id: 'actualizar-por-indice',
    section: 'presupuesto',
    title: 'Actualizar un presupuesto por índice',
    summary: 'Llevar un presupuesto viejo a valores de hoy con CAC, ICC, inflación o dólar.',
    tab: 'budget',
    keywords: ['índice', 'CAC', 'ICC', 'inflación', 'dólar', 'actualizar'],
    blocks: [
      {
        type: 'ol',
        items: [
          'En **Ítems y presupuesto**, tocá **Actualizar presupuesto** (en pantallas chicas es el botón $).',
          'Elegí el índice: CAC, ICC INDEC, inflación (IPC), variación del dólar, o por componente (materiales y mano de obra con su índice; equipos con el dólar oficial).',
          'Revisá el coeficiente y el resultado, y guardalo como versión.',
        ],
      },
      { type: 'p', text: 'Inflación y dólar se toman de ArgentinaDatos. CAC e ICC INDEC salen de las planillas públicas de IERIC. Si un índice no tiene valores, probá **Buscar actualización ahora** o cargalos en **Configuración → Índices**.' },
      { type: 'p', text: 'El mes base es el de la fecha de inicio de la obra (si no tiene, el de creación). Se puede cambiar en la lista **Mes base**.' },
      { type: 'p', text: 'Guardar una versión no cambia el presupuesto de la obra: queda guardada para mostrarle al cliente, imprimirla y compararla con las anteriores. Los ítems, el total y lo que se aprueba siguen con los precios actuales.' },
    ],
  },
  {
    id: 'presupuestos-largos',
    section: 'presupuesto',
    title: 'Recorrer presupuestos largos',
    summary: 'Encabezado fijo, scroll horizontal y botones compactos.',
    tab: 'budget',
    keywords: ['scroll', 'encabezado', 'notebook', 'pantalla chica'],
    blocks: [
      {
        type: 'ul',
        items: [
          'Bajá con la rueda del mouse sobre la lista. La fila de títulos de columnas queda siempre visible arriba.',
          'Mientras bajás, los totales del pie se achican para no distraer. Al volver arriba recuperan su tamaño.',
          'Si la tabla no entra a lo ancho, desplazala con Shift + rueda o con el touchpad.',
          'En pantallas chicas, **Presupuesto rápido** y **Actualizar presupuesto** muestran solo su ícono (⚡ y $). Pasá el mouse por encima para ver el nombre.',
        ],
      },
    ],
  },

  // --- Obra y reportes ------------------------------------------------------
  {
    id: 'pasar-a-obra',
    section: 'obra',
    title: 'Aprobar el presupuesto y pasar a obra',
    summary: 'Qué pasa cuando el cliente aprueba.',
    tab: 'dashboard',
    keywords: ['aprobar', 'pasar a obra', 'línea base', 'plan base', 'candado'],
    blocks: [
      { type: 'p', text: 'Cuando el presupuesto está aprobado, tocá **Aprobar y pasar a obra**: está en el Inicio de la obra y también aparece si entrás a una opción con candado. Al confirmar:' },
      {
        type: 'ol',
        items: [
          'La obra pasa al estado **En obra**.',
          'Se guarda el **Plan Base**: la línea base contra la que se compara el avance y se certifica, con las fechas y los costos de cada tarea. Hasta que emitas el primer certificado o cargues el primer avance se actualiza solo cada vez que generás o guardás el plan de trabajos; después queda fijo aunque cambies el presupuesto o el cronograma.',
          'Se habilita el módulo **Obra**: planificación, avance y control.',
        ],
      },
      { type: 'tip', text: 'Antes de aprobar, revisá que la franja de Salud del presupuesto esté en verde o que los avisos que quedan sean a propósito.' },
    ],
  },
  {
    id: 'plan-de-trabajos',
    section: 'obra',
    title: 'Plan de trabajos y Gantt',
    summary: 'Generar el plan desde el presupuesto y verlo en diagrama.',
    tab: 'planning',
    keywords: ['plan', 'gantt', 'cronograma', 'planificación', 'dependencias'],
    blocks: [
      {
        type: 'ol',
        items: [
          'Entrá a **Planificación** (se habilita al pasar a obra).',
          'Tocá **Generar plan de trabajos**: ObraFlow arma las tareas en orden a partir del presupuesto, con su duración según los rendimientos.',
          'Ajustá fechas y dependencias desde la **Tabla**, y miralo en el **Gantt**.',
        ],
      },
      { type: 'p', text: 'En los rubros que se hacen por sectores (mampostería y tabiques, revoques, contrapisos, carpetas, pisos, cielorrasos, revestimientos y pintura) el plan solapa las tareas: la siguiente arranca cuando la anterior avanzó un tercio y termina después que ella. La instalación eléctrica y sanitaria gruesa arranca con la primera cara de los tabiques. Si preferís todo en serie, destildá **Solapar las tareas que se hacen por sectores**; la ventana muestra cuántos días se ganan.' },
      { type: 'p', text: 'Las tareas largas de esos rubros y de instalaciones aparecen en **Tareas largas que pueden ir con más frentes**, con los días que bajan (hasta 3 frentes, para quedar cerca de una semana). Tildá las que vas a poder cubrir con más gente: más frentes bajan la duración, no el costo.' },
      { type: 'p', text: 'Con **Editar**, la duración de cada ítem se puede escribir a mano, también después de fijar el plan: queda marcada «a mano» y con **calcular** vuelve a salir del cómputo, el rendimiento y los frentes. El plan fijado no cambia, y Cómo va la obra sigue comparando contra él. Si la obra tiene plan de tareas guardado, la duración se cambia en **Tareas**.' },
      { type: 'p', text: 'Con **Columnas** elegís qué columnas ver en la tabla; **Compacta** deja lo necesario para trabajar con el Gantt abierto. El indicador de la barra (por ejemplo, **Fin en fecha**) compara la fecha de fin contra el plan base; el avance se compara en Avance y control.' },
      { type: 'p', text: 'Durante la obra, cargá el avance real para compararlo con lo planificado.' },
      { type: 'p', text: 'Si en **Ajustes de la obra** el sistema constructivo es de mampostería portante, el plan levanta los muros antes de la losa y deja los revoques para después de la losa.' },
      { type: 'p', text: 'El orden sigue la secuencia de obra: en una remodelación, primero las protecciones y los cortes de gas, agua y luz, después la demolición, y la limpieza final al final de todo.' },
      { type: 'p', text: 'Si la obra no tiene edificio (ni cubierta, contrapisos, carpetas, pisos, cielorrasos ni revestimientos), las obras exteriores son un frente aparte: una vereda arranca después de la demolición y los preliminares, sin esperar a un muro de la misma obra. Antes de generar el plan, Inicio estima el plazo con ese mismo orden.' },
      { type: 'p', text: 'La vista **Tareas** toma el orden que arma «Generar plan». Si ya guardaste un plan de tareas, al generar te pregunta si querés rearmarlo con el orden nuevo: se pierden las tareas desdobladas, las esperas y los hitos, y lo revisás antes de guardarlo. Si alguna tarea ya tiene avance cargado, el plan de tareas no se rearma y los vínculos se ajustan a mano en Tareas.' },
      { type: 'tip', text: 'Para repartir el ancho entre la tabla y el Gantt, arrastrá el **divisor** del medio. Sus flechas llevan el divisor a un extremo: con ‹ ves más Gantt y con › ves la tabla entera. Doble clic lo vuelve al ancho inicial. Para recorrer el Gantt, arrastralo con el mouse.' },
      { type: 'tip', text: 'Para ver más Gantt, tocá el botón de **pantalla completa** (arriba a la derecha; se sale con Esc). Los colores, las capas, el cursor de fecha, el plan base y exportar están en **Opciones** (el ícono de controles), que se abre solo cuando lo necesitás.' },
      { type: 'tip', text: 'Hasta el primer certificado o el primer avance cargado, el Plan Base se actualiza solo al generar o guardar el plan. Después, si cambiás mucho el plan, podés guardar una línea base nueva con **Opciones → Plan base → Fijar**. Las anteriores quedan guardadas y las podés elegir para comparar.' },
      { type: 'tip', text: 'Para cambiarle el nombre al plan base elegido (por ejemplo, «Contrato»), tocá el lápiz al lado de **Plan base**. Cambia solo el nombre: las fechas y los costos no se tocan.' },
    ],
  },
  {
    id: 'tareas-del-plan',
    section: 'obra',
    title: 'Tareas del plan: desdoblar, juntar, esperas e hitos',
    summary: 'Planificar por tareas reales, no por ítems del presupuesto.',
    tab: 'planning',
    keywords: ['tareas', 'desdoblar', 'juntar', 'espera', 'curado', 'hito', 'ruta crítica', 'fuera del plan', 'sectores'],
    blocks: [
      { type: 'p', text: 'El presupuesto ordena costos y certificados; el cronograma, lo que se hace en obra. Un ítem puede ejecutarse en varias etapas o sectores, y hay tareas sin precio, como el curado o una inspección. Por eso Planificación tiene la vista **Tareas**.' },
      {
        type: 'ol',
        items: [
          'Entrá a **Planificación → Tareas**. Si la obra todavía no tiene plan, se arma solo: una tarea por ítem, con las mismas fechas de la tabla. Tocá **Guardar plan**.',
          'Tocá una tarea y **Desdoblar**: la plantilla de hormigón armado la parte en encofrado, armadura, hormigonado, curado (7 días corridos) y desencofrado; la de losa de viguetas, en apuntalamiento con viguetas y ladrillos, y armadura e instalaciones (el hormigón es la capa de compresión, así que el curado va después de ella); también hay instalación en dos etapas, mampostería por etapas (replanteo, elevación hasta el nivel de andamio y sobre andamio), revoque grueso y fino con 7 días de oreado, y por sectores. El costo del ítem se reparte entre las partes, sin duplicarse.',
          'Para cambiar cuánto dura una tarea, abrila y escribí la **Duración**: queda a mano. Con **calcular** vuelve a salir del rendimiento.',
          'Con **Juntar** unís varias tareas que hace la misma cuadrilla. Con **+ Espera** y **+ Hito** agregás tiempos sin trabajo y momentos clave entre dos tareas.',
          'Los ítems que tienen costo pero no tiempo propio (gastos generales, seguros, honorarios) se sacan con **Sacar del plan**. Si los dejás en el plan sin vínculos, al guardar se estiran a todo el plazo de obra. Los ítems nuevos del presupuesto aparecen en **Pendientes**.',
          'En **Gantt** ves el plan con la ruta crítica en rojo: las tareas que, si se atrasan, atrasan el fin de obra.',
        ],
      },
      { type: 'tip', text: 'Arriba se ven tres totales: lo que está en el plan, lo que queda sin tiempo y lo pendiente de planificar. Al fijar la línea base tiene que estar todo planificado o fuera del plan.' },
    ],
  },
  {
    id: 'reprogramar-plan',
    section: 'obra',
    title: 'Reprogramar el plan cuando la obra cambia',
    summary: 'Actualizar el plan con el avance real y correr tareas, sin perder la línea base.',
    tab: 'planning',
    keywords: ['reprogramar', 'atraso', 'demora', 'lluvia', 'correr', 'mover', 'fecha', 'no antes de', 'actualizar', 'gantt', 'fin de obra', 'deshacer'],
    blocks: [
      { type: 'p', text: 'En la obra el plan cambia: llueve, un material no llega, una tarea termina antes. En **Planificación → Tareas** el plan vigente se ajusta a lo que pasa, y el **Plan Base** queda como estaba, para comparar contra lo prometido.' },
      {
        type: 'ol',
        items: [
          'Con avance cargado, si el plan no coincide con lo que pasó en obra aparece un aviso con el **fin previsto**. Tocá **Actualizar el plan con lo real**: las tareas terminadas toman sus fechas reales, las que están en curso terminan según lo que les falta y las que debían haber empezado y no tienen avance arrancan hoy. Lo que depende de ellas se corre solo. Antes de confirmar ves qué cambia y cuánto se mueve el fin de obra.',
          'Para las tareas en curso elegís cómo calcular lo que falta: **al ritmo medido** (si el 60 % llevó 12 días hábiles, el total son 20) o **con la duración planeada**.',
          'Para correr tareas que todavía no empezaron, tocá **Correr**, elegilas y poné cuántos **días hábiles** más tarde empiezan, o desde qué **fecha**. También ves el impacto antes de confirmar. Si el cambio movería una tarea que ya empezó, no se aplica.',
          'Para cambiar el inicio, el fin, la duración o los frentes de una tarea, tocá su fecha o su duración en la **Tabla**, su barra en el **Gantt**, o el botón con las fechas al abrirla en **Tareas**. Cambiar el inicio mueve la tarea; cambiar el fin ajusta su duración. Ves qué se corre y cuánto se mueve el fin de obra; tocá **Aplicar al plan** y después **Guardar plan**.',
          'Si el inicio que elegís se superpone con la tarea anterior, te avisa y elegís: **permitir el solape** o **respetar el vínculo**.',
          'Si ya sabés que algo no puede empezar antes de una fecha (llega un material, una inspección), abrí la tarea y completá **No antes del**.',
          'Después de actualizar o correr tareas aparece **Deshacer**, por si te equivocaste.',
        ],
      },
      { type: 'tip', text: 'El inicio de una tarea empezada se estima con su primera medición: si el 20 % de una tarea de 10 días se midió el 5 de diciembre, empezó 2 días hábiles antes. Si en obra dos tareas se solaparon más de lo planeado, te lo avisa; los vínculos no cambian salvo que marques **Ajustar el desfasaje**.' },
      { type: 'tip', text: 'Los certificados no cambian al reprogramar: se calculan por avance, no por fechas. Y en Gantt seguís viendo la línea base debajo de cada tarea.' },
    ],
  },
  {
    id: 'avance-y-certificados',
    section: 'obra',
    title: 'Cargar el avance y ver cómo va la obra',
    summary: 'Planificación arma el plan; Avance y control registra lo hecho, compara y certifica.',
    tab: 'management',
    keywords: ['avance', 'medición', 'certificado', 'certificar', 'curva s', 'spi', 'control', 'atraso', 'seguimiento'],
    blocks: [
      { type: 'p', text: '**Planificación** es para armar el plan antes de empezar: tareas, orden, plazos y la línea base. Lo que se va haciendo en la obra se carga en **Avance y control**.' },
      {
        type: 'ol',
        items: [
          'En **Avance y control → Cargar avance**, buscá la tarea y tocá **Registrar**. Poné la **fecha de medición** y lo ejecutado: en cantidad (por ejemplo, 35 m² de 100) o en porcentaje.',
          'Cada medición queda en el **historial** de la tarea. Si te equivocaste, tocá **Corregir**: la medición original queda tachada y se guarda el motivo.',
          'En **Cómo va la obra** ves en una frase si la obra va al día, atrasada o adelantada, cuánto debería estar hecho y cuánto está hecho, y la curva semana a semana.',
          'Para certificar, tocá **Emitir certificado**, elegí el período y mirá la vista previa. Se certifica el avance medido hasta la fecha de cierre, a **precio de venta**: los precios de la línea base por el coeficiente K del presupuesto al momento de fijarla. Los emitidos están en la pestaña **Certificados**.',
        ],
      },
      { type: 'p', text: 'Cuando todo el presupuesto está medido al 100 %, Inicio dice **Obra terminada** y en Próximos pasos aparecen emitir el certificado final y **Finalizar obra**, que la pasa a Finalizada en Mis proyectos sin borrar nada.' },
      { type: 'p', text: 'Antes de la fecha de inicio, Cómo va la obra dice que la obra todavía no empezó. Se puede registrar avance con una fecha anterior al inicio (por ejemplo, un trabajo previo): aparece un aviso, se guarda igual y se informa como avance previo al inicio.' },
      { type: 'p', text: 'El avance se mide en proporción al costo: terminar la estructura mueve la obra más que terminar la limpieza. Por eso «la obra va 5 puntos atrasada» quiere decir 5 % del presupuesto.' },
      { type: 'p', text: 'Si la obra tiene plan de tareas, se mide por tarea y el avance de cada ítem del presupuesto se calcula solo, según el peso de sus tareas. Los ítems que quedaron fuera del plan se miden aparte, al final de la lista.' },
      { type: 'p', text: 'Si cargaste porcentajes en la tabla de Planificación antes de que existiera el registro con fecha, aparece un aviso: mientras tanto se cuentan como medidos hoy. Tocá **Registrar con fecha** para que la curva muestre cuándo se hicieron.' },
      { type: 'p', text: 'El **Gantt de seguimiento** muestra las barras del plan fijado debajo de las actuales, para ver qué se corrió.' },
      { type: 'p', text: 'Durante la beta los certificados son **provisionales**: un documento interno, sin validación contractual.' },
      { type: 'p', text: 'Un certificado emitido no se modifica. Si después corregís una medición, la diferencia entra en el certificado siguiente (puede ser un importe negativo), y ese certificado lista abajo de los totales qué mediciones se corrigieron, con el porcentaje anterior, el nuevo y el motivo. Un administrador puede aprobarlo o anular el último vigente: para anular uno anterior hay que anular primero los posteriores. El anulado queda en la lista con su motivo.' },
      { type: 'p', text: 'Las tareas sin precio en el presupuesto aparecen con la etiqueta **Sin precio**: se puede registrar su avance, pero no suma al avance de la obra ni entra en los certificados hasta que les cargues el precio.' },
      { type: 'p', text: 'Las tareas que agregás con la obra aprobada son **adicionales**: al agregarlas aparece un aviso, en el presupuesto llevan la etiqueta **Adicional** y se certifican aparte, a su precio actual. No cambian el contrato: el Plan Base deja de actualizarse solo. Si querés sumarlas al contrato, fijá una línea base nueva con **Fijar**.' },
      { type: 'tip', text: 'Los términos técnicos (valor ganado, SPI) están en **Detalle técnico**, debajo de la curva. El costo real, el CPI y el estimado a conclusión aparecen cuando se carguen los gastos reales de la obra.' },
    ],
  },
  {
    id: 'reportes',
    section: 'obra',
    title: 'Reportes: presupuesto, compras y mano de obra',
    summary: 'Qué reporte usar para cada cosa.',
    tab: 'reports_view',
    keywords: ['reportes', 'imprimir', 'excel', 'lista de compras', 'cotización', 'cliente'],
    blocks: [
      { type: 'p', text: 'En **Reportes** están agrupados por lo que necesitás:' },
      {
        type: 'ul',
        items: [
          '**Reporte completo:** todo junto en un documento: resumen de costos, gráficos por familia y por rubro, presupuesto, insumos y fichas APU. Elegís las secciones antes de imprimir.',
          '**Presupuesto:** para el cliente (sin el detalle de tu costo), técnico o interno.',
          '**Por rubros:** el costo de cada rubro y su incidencia.',
          '**Materiales:** la lista de compras, el pedido de cotización y la explosión de insumos.',
          '**Mano de obra:** por oficio y por rubro.',
          '**Análisis de precios:** el APU de cada tarea.',
        ],
      },
      { type: 'tip', text: 'El **pedido de cotización** se puede armar por tipo de material, por rubro o por tarea, para mandarle a cada proveedor solo lo que vende. Por tipo, usa la categoría de cada material; si no tiene, la deduce del nombre (áridos y cementos, sanitarios, electricidad, pinturas…).' },
      { type: 'p', text: 'Los alquileres de equipos y los servicios (placa vibrante, vibrador, volquete) van en su propio grupo, **Alquileres y servicios**. Las tasas y los trámites (aviso de obra, derechos) aparecen en la lista de compras como **Trámites y tasas**, pero no entran en el pedido de cotización. El cemento y la cal, si el material no tiene unidad comercial cargada, se compran en bolsas (cemento portland de 50 kg, de albañilería de 40 kg y cal de 25 kg).' },
      { type: 'p', text: 'El **reporte completo** (Reportes → Obra completa) muestra el costo directo, los indirectos con el mismo porcentaje del Cuadro Empresario, el precio de venta con su coeficiente K, el estado de la obra, el avance y lo certificado, gráficos por familia y por rubro, la planilla ordenada por número de rubro, los insumos y las fichas APU. Elegís las secciones antes de imprimir.' },
    ],
  },

  {
    id: 'maquinas-de-la-obra',
    section: 'obra',
    title: 'Máquinas: propias, alquiladas o del contratista',
    summary: 'Elegí quién pone cada máquina y el presupuesto se actualiza solo.',
    tab: 'project_equipment',
    keywords: ['equipos', 'herramientas', 'alquiler', 'hormigonera', 'andamio', 'puntales', 'desgaste', 'amortización'],
    blocks: [
      { type: 'p', text: 'En **Máquinas de la obra** aparecen las que usan las tareas de tu presupuesto, con los días que hacen falta. Se abre desde el botón **Máquinas** del presupuesto, desde el nombre de la máquina debajo de cada tarea o desde el menú. Para cada una tocás quién la pone; abajo de cada opción está lo que suma:' },
      {
        type: 'ul',
        items: [
          '**Es mía:** no se suma el alquiler, solo el desgaste.',
          '**La alquilo:** se suma el alquiler. Es lo que viene elegido si no marcaste nada.',
          '**Del contratista:** no se suma nada, porque ya está en su precio.',
        ],
      },
      { type: 'p', text: 'Para sumar una que no piden las tareas, tocá **Agregar máquina**, elegila y poné cuántos días la vas a usar. Queda como un ítem más del presupuesto, en el rubro 95. Si no está en la lista, escribís el nombre y cuánto querés cobrar por día.' },
      { type: 'p', text: '**El desgaste** es lo que conviene guardar por cada día de uso para arreglar la máquina y comprar otra cuando se rompa. No incluye combustible ni discos. Si no lo querés cobrar, destildá **Cobrar el desgaste de lo mío**.' },
      { type: 'p', text: 'En **Mis máquinas** marcás las que tenés y, si querés, cambiás su precio y cuánto te duran. Vale para las obras que crees después: las que ya cargaste no cambian solas.' },
      { type: 'tip', text: 'Los precios y la duración son de referencia. Si sabés los tuyos, cargalos: el desgaste se calcula con ellos.' },
    ],
  },

  // --- Catálogo y personal --------------------------------------------------
  {
    id: 'catalogos',
    section: 'catalogo',
    title: 'Catálogo ObraFlow y Catálogo maestro',
    summary: 'La diferencia entre el catálogo de referencia y el de tu empresa.',
    tab: 'admin_apu',
    keywords: ['catálogo', 'maestro', 'global', 'APU', 'importar', 'copiar', 'buscar', 'buscador'],
    blocks: [
      {
        type: 'ul',
        items: [
          '**Catálogo ObraFlow** (o Catálogo Global): análisis de precio de referencia preparados por ObraFlow, con precios de mercado del AMBA. Es igual para todos los usuarios.',
          '**Catálogo maestro:** el de tu empresa. Lo que copiás acá lo podés editar (rendimientos, materiales, precios) y usar en todas tus obras.',
        ],
      },
      { type: 'p', text: 'Cuando agregás al presupuesto una tarea del Catálogo ObraFlow, se copia a tu empresa con sus materiales y su mano de obra.' },
      { type: 'p', text: 'Para encontrar una tarea, escribí palabras sueltas en cualquier orden, con o sin acentos: **muro hueco 18**, **enchufe**, **techo de chapa**. El buscador mira el nombre, la descripción, el rubro y el código, y entiende los nombres de obra más comunes.' },
      { type: 'tip', text: 'Los rendimientos del catálogo son de referencia. En tareas especiales, como submuraciones, pilotes o refuerzos, revisalos con tu cuadrilla y con el cálculo estructural antes de cotizar.' },
      { type: 'tip', text: 'Si querés usar tu propio precio para un material, importalo del Catálogo ObraFlow y cambiale el precio en tu catálogo: así el cómputo reconoce que es el mismo material.' },
    ],
  },
  {
    id: 'ficha-tecnica',
    section: 'catalogo',
    title: 'Ver la ficha técnica de una tarea',
    summary: 'Esquema, datos técnicos y notas de ejecución.',
    tab: 'admin_apu',
    keywords: ['ficha técnica', 'esquema', 'detalle', 'ejecución'],
    blocks: [
      {
        type: 'ol',
        items: [
          'Entrá a **Catálogo maestro**.',
          'Buscá la tarea y tocá **Ver ficha técnica**.',
          'Si tiene ficha, arriba ves un esquema en corte (ilustrativo, sin escala), qué es la tarea, sus datos técnicos y notas de ejecución. Abajo sigue el desglose del precio.',
        ],
      },
      { type: 'p', text: 'Los datos de la ficha son valores de referencia de práctica habitual en AMBA. Ajustalos al proyecto, al proveedor y al cálculo cuando corresponda.' },
      { type: 'p', text: 'Las tareas del Catálogo Global todavía no muestran su ficha: para verla, primero copiá la tarea a tu catálogo.' },
    ],
  },
  {
    id: 'personal-cuadrillas',
    section: 'catalogo',
    title: 'Mano de obra: valores UOCRA, oficios y cuadrillas',
    summary: 'Cuánto cuesta cada oficio, con o sin cargas sociales, y de dónde lo toman los análisis de precio.',
    tab: 'company_labor_uocra',
    keywords: ['personal', 'cuadrillas', 'oficios', 'mano de obra', 'jornal', 'uocra', 'cargas sociales', 'convenio'],
    blocks: [
      { type: 'p', text: 'En **Mano de obra** (sección Empresa) se define cuánto cuesta cada oficio. Vale para todas tus obras. Tiene dos pestañas:' },
      {
        type: 'ul',
        items: [
          '**Valores UOCRA y cargas:** el costo por hora de cada categoría según la escala del mes y la zona. Elegís **Con cargas sociales**, **Sin cargas sociales** (solo el salario) o **Elegir cuáles**.',
          '**Oficios y cuadrillas:** tus oficios, cada uno con su jornal y su % de cargas, y las cuadrillas. Los análisis de precio usan estos valores.',
        ],
      },
      { type: 'p', text: 'Para que los análisis tomen la escala UOCRA, tocá **Usar estos valores en mis oficios**: elegís a qué categoría corresponde cada oficio, ves el valor de antes y el nuevo, y confirmás. Si no tenés oficios, crea los cuatro de la UOCRA.' },
      { type: 'p', text: 'Las empresas nuevas empiezan con las cuatro categorías de la UOCRA, el ayudante de hormigón y los gremios más usados (con tarifa de gremio, sin cargas). Tienen los mismos nombres que usa el Catálogo ObraFlow, así los análisis que copies los encuentran.' },
      { type: 'p', text: 'Quiénes trabajan en cada obra se carga aparte, en **Personal de la obra**. Cada cambio se guarda solo.' },
      { type: 'warn', text: 'Si un análisis muestra «Oficio no encontrado», ese oficio no está en tu lista: agregalo en **Oficios y cuadrillas** con su costo para que la tarea no quede subvaluada.' },
    ],
  },

  // --- Celular --------------------------------------------------------------
  {
    id: 'celular',
    section: 'celular',
    title: 'ObraFlow en el celular',
    summary: 'Qué funciona bien en el teléfono y qué conviene hacer en la computadora.',
    keywords: ['celular', 'móvil', 'teléfono', 'tablet'],
    blocks: [
      {
        type: 'ul',
        items: [
          'Arriba tenés una barra con **☰** (menú), el nombre de la obra y, en las pantallas que se guardan a mano, el botón de guardar. Tocá ☰ para ir a otra sección; tocá afuera para cerrarlo.',
          'En **Presupuesto**, los ítems se ven como tarjetas agrupadas por rubro. Tocá un rubro para abrirlo, tocá la cantidad para cambiarla y tocá ⋮ para ver el detalle y las demás acciones. El total queda siempre abajo: tocalo para ver materiales, mano de obra y precio de venta.',
          'El botón **Rubros** abre el índice a pantalla completa: ahí saltás a un rubro, agregás uno nuevo o cambiás el orden.',
          'Algunas tablas anchas se deslizan de costado con el dedo.',
          'En **Planificación** se ve la tabla; el botón **Gantt** cambia al diagrama, con los nombres de las tareas a la izquierda. Las opciones del Gantt están detrás del ícono de controles.',
          'Al **Registrar** avance, la carga arranca en porcentaje.',
        ],
      },
      { type: 'tip', text: 'Para armar un presupuesto grande desde cero sigue siendo más cómoda la computadora; el celular sirve bien para consultar, corregir cantidades y agregar tareas.' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Preguntas frecuentes
// ---------------------------------------------------------------------------

export const FAQ_ITEMS: FaqItem[] = [
  // General
  {
    id: 'que-es',
    category: 'general',
    question: '¿Para qué sirve ObraFlow?',
    answer: 'Para presupuestar obras de construcción midiendo cada tarea, con su análisis de precio (materiales, mano de obra y equipos), y después planificar y seguir la obra. Está pensado para profesionales y empresas constructoras de Argentina.',
    articleId: 'como-se-trabaja',
  },
  {
    id: 'cuesta',
    category: 'general',
    question: '¿Tiene costo?',
    answer: 'ObraFlow está en beta abierta y es gratis mientras dure la beta.',
  },
  {
    id: 'decimales',
    category: 'general',
    question: '¿Escribo los decimales con coma o con punto?',
    answer: 'Como prefieras: 2,5 y 2.5 dan lo mismo. Si escribís miles con punto y decimales con coma (1.250,5), también se interpreta bien.',
  },
  {
    id: 'flechitas',
    category: 'general',
    question: '¿Cómo subo o bajo un valor sin escribirlo?',
    answer: 'Con las flechitas a la derecha del campo o con las teclas ↑ y ↓. En las medidas de la planilla cada paso es de 0,1 m; en las cantidades, de 1.',
  },
  {
    id: 'guardar',
    category: 'general',
    question: '¿Tengo que tocar «Guardar»?',
    answer: 'Solo donde hay un botón para guardar: **Guardar Cambios** en Ajustes de la obra, **Guardar plan** en Planificación y **Guardar** al editar un análisis de precio. Tocalo antes de salir o de cerrar la pestaña; en Ajustes de la obra, si te olvidás, te avisa antes de salir. El presupuesto y el personal de la obra se guardan solos.',
  },
  {
    id: 'informar-problema',
    category: 'general',
    question: '¿Cómo aviso que algo no funciona?',
    answer: 'Con **Informar un problema**, en el menú o en Ayuda. Contá qué estabas haciendo y qué pasó: el informe lleva la pantalla, la obra abierta, el navegador y el último error.',
  },
  // Cuenta y obras
  {
    id: 'ingresar-google',
    category: 'cuenta',
    question: '¿Puedo entrar con mi cuenta de Google?',
    answer: 'Sí. En la pantalla de ingreso, tocá **Continuar con Google**. La primera vez solo te pedimos el nombre de tu empresa. Si ya tenías cuenta con ese mismo email, entrás a la de siempre, con tus obras.',
  },
  {
    id: 'reiniciar-ejemplo',
    category: 'cuenta',
    question: '¿Cómo vuelvo a empezar la obra de ejemplo?',
    answer: 'En **Ajustes de la obra**, tocá **Reiniciar**. Si la borraste, la podés volver a crear desde **Mis proyectos → Obra de ejemplo**.',
    articleId: 'obra-de-ejemplo',
  },
  {
    id: 'cambiar-obra',
    category: 'cuenta',
    question: '¿Cómo cambio de obra?',
    answer: 'Tocá el nombre de la obra arriba de la barra lateral: vuelve a **Mis proyectos**, donde elegís otra o creás una nueva.',
    articleId: 'barra-lateral',
  },
  {
    id: 'candado',
    category: 'cuenta',
    question: '¿Por qué Planificación y Avance tienen un candado?',
    answer: 'Porque la obra todavía está en etapa de presupuesto. Se habilitan cuando tocás **Aprobar y pasar a obra**.',
    articleId: 'pasar-a-obra',
  },
  // Presupuesto
  {
    id: 'cambiar-cantidad-calculador',
    category: 'presupuesto',
    question: '¿Puedo cambiar a mano una cantidad que vino del cómputo?',
    answer: 'Sí. Hacé doble clic en la cantidad y escribila. La etiqueta pasa a **Manual**.',
    articleId: 'etiquetas-cantidad',
  },
  {
    id: 'medido-distinto',
    category: 'presupuesto',
    question: '¿Por qué un ítem dice «Medido ≠»?',
    answer: 'Porque la cantidad del ítem cambió (por ejemplo, la actualizó el cómputo) y ya no coincide con su planilla. Abrí la planilla y tocá **Usar la planilla**, o ajustá las líneas.',
    articleId: 'etiquetas-cantidad',
  },
  {
    id: 'aviso-no-error',
    category: 'presupuesto',
    question: 'ObraFlow marca un ítem que está bien. ¿Qué hago?',
    answer: 'Llegá a ese ítem con **Ver** y tocá **No es un error, ignorar en este ítem**. Deja de contar para ese aviso.',
    articleId: 'salud-presupuesto',
  },
  {
    id: 'item-en-cero',
    category: 'presupuesto',
    question: 'Un ítem suma $0. ¿Por qué?',
    answer: 'Puede no tener cantidad o tener recursos sin precio en su análisis. La franja de Salud del presupuesto lo marca en rojo: tocá **Ver** para ir al ítem y abrí su análisis para ver qué material, oficio o equipo no tiene precio.',
    articleId: 'salud-presupuesto',
  },
  {
    id: 'costo-vs-precio',
    category: 'presupuesto',
    question: '¿Qué diferencia hay entre costo directo y precio de venta?',
    answer: 'El **costo directo** es lo que cuesta ejecutar las tareas (materiales, mano de obra y equipos). El **precio** suma el cuadro empresario: gastos generales, beneficio e impuestos. Los configurás al pie de **Ítems y presupuesto**.',
    articleId: 'presupuesto-organizacion',
  },
  {
    id: 'hh',
    category: 'presupuesto',
    question: '¿Qué son las «h-h» en la mano de obra?',
    answer: 'Horas-hombre: cuántas horas de trabajo de esa persona lleva cada unidad de la tarea. Si una cuadrilla con 1 oficial hace 3 m³ por día de 9 horas, cada m³ lleva 3 h-h de oficial.',
    articleId: 'agregar-tarea-apu',
  },
  // Cómputo
  {
    id: 'computo-sin-cambios',
    category: 'computo',
    question: 'Mandé el cómputo y no cambió nada. ¿Por qué?',
    answer: 'Si el presupuesto ya tenía esas mismas cantidades, ObraFlow avisa «Sin cambios». Si la tarea está repetida en el presupuesto, muestra un aviso en ámbar y no la actualiza.',
    articleId: 'computo-por-dimensiones',
  },
  {
    id: 'descontar-vanos',
    category: 'computo',
    question: '¿Cómo descuento un vano en la planilla de medición?',
    answer: 'Agregá una línea con las medidas del vano y marcala para que reste del total.',
    articleId: 'planilla-medicion',
  },
  {
    id: 'planilla-otra-compu',
    category: 'computo',
    question: 'No veo la planilla de medición en otra computadora. ¿Se perdió?',
    answer: 'No. Por ahora la planilla se guarda en la computadora donde la cargaste; la cantidad del ítem sí está en tu cuenta. Pronto la planilla se va a ver desde cualquier dispositivo.',
    articleId: 'planilla-medicion',
  },
  // Precios
  {
    id: 'precio-material-distinto',
    category: 'precios',
    question: '¿Por qué el precio de un material del cómputo no es el de mi catálogo?',
    answer: 'El cómputo usa tu precio solo si el material de tu catálogo es el mismo recurso del Catálogo ObraFlow. Si lo cargaste a mano con otro nombre, se usa el precio de referencia. Para usar el tuyo, importá ese material del Catálogo ObraFlow y cambiale el precio.',
    articleId: 'precios-computo',
  },
  {
    id: 'de-donde-precios',
    category: 'precios',
    question: '¿De dónde salen los precios de referencia?',
    answer: 'Del Catálogo ObraFlow, con precios de mercado relevados para el AMBA (octubre 2026). Son una referencia: para cotizar, conviene cargar los precios de tus proveedores en tu catálogo.',
    articleId: 'catalogos',
  },
  {
    id: 'presupuesto-viejo',
    category: 'precios',
    question: 'Tengo un presupuesto de hace meses. ¿Cómo lo actualizo?',
    answer: 'Con **Actualizar presupuesto → Actualizar por índice**: elegís CAC, ICC INDEC, inflación, dólar o por componente, y ObraFlow aplica el coeficiente.',
    articleId: 'actualizar-por-indice',
  },
  // Obra y reportes
  {
    id: 'reporte-cliente',
    category: 'obra',
    question: '¿Qué reporte le mando al cliente?',
    answer: 'En **Reportes → Presupuesto**, el de **Para el cliente**: muestra los ítems y el precio sin el detalle de tu costo.',
    articleId: 'reportes',
  },
  {
    id: 'pedido-cotizacion',
    category: 'obra',
    question: '¿Cómo pido precio a los corralones?',
    answer: 'En **Reportes → Materiales**, armá el **Pedido de cotización** por tipo de material, rubro o tarea, y mandale a cada proveedor la parte que le corresponde.',
    articleId: 'reportes',
  },
  {
    id: 'celular-presupuesto',
    category: 'obra',
    question: '¿Puedo presupuestar desde el celular?',
    answer: 'Se puede consultar, pero el presupuesto todavía no está adaptado a pantallas chicas. Para armarlo, usá una computadora o una tablet.',
    articleId: 'celular',
  },
];

// ---------------------------------------------------------------------------
// Novedades (de la más nueva a la más vieja)
// ---------------------------------------------------------------------------

export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2027-01-02-precios-y-uocra',
    date: '2027-01-02',
    tag: 'mejora',
    title: 'Mano de obra de enero y más precios con fuente',
    body: 'El Catálogo ObraFlow usa la escala UOCRA de enero de 2027, con 116 % de cargas sociales. Además actualizamos diez precios con valores publicados por comercios, entre ellos ladrillo común, yeso, chapa prepintada, térmica y disyuntor. Son precios sin flete. Tus presupuestos no cambian.',
  },
  {
    id: '2027-01-01-precios-referencia',
    date: '2027-01-01',
    tag: 'corrección',
    title: 'Corregimos cinco precios del Catálogo ObraFlow',
    body: 'La placa de yeso de 12,5 mm, el látex exterior, la imprimación asfáltica, la pastina y el zócalo (ahora de MDF) tenían un precio de referencia más alto que el de las tiendas. Los bajamos con precios publicados en enero de 2027, sin flete. Tus presupuestos no cambian: los materiales que ya usaste en una obra conservan su precio.',
  },
  {
    id: '2027-01-01-informar-problema',
    date: '2027-01-01',
    tag: 'nuevo',
    title: 'Informá un problema desde la app',
    body: 'En el menú y en Ayuda está **Informar un problema**: contanos qué pasó y nos llega con la pantalla en la que estabas, así lo podemos revisar. Si una pantalla falla, ahora aparece un aviso para reintentar en lugar de quedar en blanco.',
  },
  {
    id: '2026-12-31-maquinas-por-obra',
    date: '2026-12-31',
    tag: 'nuevo',
    title: 'Elegí quién pone cada máquina',
    body: 'En **Máquinas de la obra** ves qué máquinas piden tus tareas y elegís si es tuya, la alquilás o la pone el contratista, con el precio de cada opción a la vista. También podés agregar otras. Se abre con el botón **Máquinas** del presupuesto. Si es tuya, el presupuesto suma solo el desgaste en lugar del alquiler. En **Mis máquinas** marcás una vez las que tenés, para tus próximas obras.',
    articleId: 'maquinas-de-la-obra',
  },
  {
    id: '2026-12-29-editar-fechas-plan',
    date: '2026-12-29',
    tag: 'nuevo',
    title: 'Cambiá el inicio y el fin de cada tarea',
    body: 'En Planificación, tocá una fecha, una duración o una barra del Gantt para cambiar el inicio, el fin, la duración o los frentes de la tarea. Antes de aplicar ves qué tareas se corren y cuánto se mueve el fin de obra, y si se superpone con la anterior elegís si permitir el solape. Además, la Tabla y su Gantt ahora muestran las mismas fechas que Tareas, y las barras ocupan los días corridos que corresponden.',
    articleId: 'reprogramar-plan',
  },
  {
    id: '2026-12-29-personal-se-guarda-solo',
    date: '2026-12-29',
    tag: 'corrección',
    title: 'El personal de la obra se guarda solo',
    body: 'En Personal de la obra ya no hace falta tocar «Guardar Cambios»: cada cambio se guarda al momento, aunque pases a otra pantalla. En Ajustes de la obra, si salís con cambios sin guardar, te preguntamos antes de perderlos.',
    articleId: 'personal-cuadrillas',
  },
  {
    id: '2026-12-29-sin-simulador-aceleracion',
    date: '2026-12-29',
    tag: 'mejora',
    title: 'Avance y control, más simple',
    body: 'Sacamos el «Simulador de Aceleración» del resumen de Avance y control: era un cálculo aparte, que no cambiaba el plan de la obra. Tus datos, tu plan y tus certificados siguen igual.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-29-ingreso-google',
    date: '2026-12-29',
    tag: 'nuevo',
    title: 'Entrá con tu cuenta de Google',
    body: 'Ahora podés registrarte e ingresar con «Continuar con Google», sin crear una contraseña. La primera vez solo te pedimos el nombre de tu empresa. Si ya tenías cuenta con ese mismo email, entrás a la de siempre. El ingreso con email y contraseña sigue igual.',
  },
  {
    id: '2026-12-26-aislacion-y-zapata',
    date: '2026-12-26',
    tag: 'mejora',
    title: 'El asistente suma la aislación del techo plano y la zapata armada',
    body: 'En una obra completa con losa plana, el presupuesto ahora incluye la aislación térmica y la barrera de vapor. La zapata corrida se presupuesta de hormigón armado, con hormigón de limpieza abajo. Las dos vienen incluidas: podés pasarlas a «No» en «Sistema constructivo» o destildar las tareas al revisar. Los presupuestos que ya tenés no cambian.',
    articleId: 'crear-obra',
  },
  {
    id: '2026-12-26-detalles-constructivos',
    date: '2026-12-26',
    tag: 'nuevo',
    title: 'Detalles constructivos en corte y en 3D',
    body: 'En el asistente de una obra completa, tocá «Ver detalle» debajo de una fundación, un muro, una losa o un techo para ver cómo se construye, capa por capa, con sus notas de obra. Si el presupuesto no incluye algo que muestra el dibujo, te lo avisa. Están en las opciones que ya tienen detalle propio. También corregimos esquemas que tenían errores constructivos.',
    articleId: 'crear-obra',
  },
  {
    id: '2026-12-26-desglose-costos',
    date: '2026-12-26',
    tag: 'corrección',
    title: 'Análisis de costos: el desglose de cada tarea se vuelve a abrir',
    body: 'Desplegás una tarea y ves cada material, oficio y equipo con su cantidad y su costo por unidad. Desde ahí podés entrar a editar su APU. Además, con la tablet acostada o en una ventana angosta, el presupuesto se ve en tarjetas y el índice de rubros se abre con un botón.',
    articleId: 'analisis-costos',
  },
  {
    id: '2026-12-26-botones-ordenados',
    date: '2026-12-26',
    tag: 'mejora',
    title: 'Menos botones y cada uno en su lugar',
    body: 'En Inicio, el botón de al lado del nombre ahora abre Ajustes de la obra. Los usuarios y sus permisos tienen su propia pantalla: Empresa → Equipo y permisos. El presupuesto vacío muestra dos formas de empezar y deja el resto en Más opciones. Eliminar obra pasó al pie de Ajustes, lejos de Guardar. Se quitaron el botón Guardar de la barra lateral, que casi siempre estaba apagado, y de Configuración los de restaurar, restablecer y cargar datos de prueba. La descarga de una copia de tus datos sigue ahí.',
  },
  {
    id: '2026-12-26-inicio-y-reporte-completo',
    date: '2026-12-26',
    tag: 'mejora',
    title: 'Inicio más simple y reporte completo en Reportes',
    body: 'Inicio muestra lo que importa de la obra: el total, el plazo, la curva de avance y los próximos pasos. Las estadísticas de costos, la lista de materiales y las fichas pasaron a Reportes → Obra completa → Reporte completo, que se abre ahí mismo, con vista previa y elección de secciones.',
    articleId: 'reportes',
  },
  {
    id: '2026-12-26-asistente-celular',
    date: '2026-12-26',
    tag: 'mejora',
    title: 'El asistente de presupuesto, más cómodo en el celular',
    body: 'En el teléfono, el asistente ocupa toda la pantalla. Las medidas y opciones se cargan de a una sección, y las que cerrás muestran un resumen de lo que elegiste. Al revisar, las tareas aparecen juntas por rubro con su total. Los botones y las casillas son más grandes.',
    articleId: 'crear-obra',
  },
  {
    id: '2026-12-26-celular-mas-pantallas',
    date: '2026-12-26',
    tag: 'mejora',
    title: 'Más pantallas que entran completas en el celular',
    body: 'Inicio, Ajustes de la obra, Catálogo maestro, Índices y Ayuda ya no se cortan a la derecha, y la actualización del presupuesto por índice muestra cada rubro en una ficha. Con el celular acostado, el menú se abre con el botón de arriba y deja toda la pantalla para trabajar.',
    articleId: 'celular',
  },
  {
    id: '2026-12-25-presupuesto-celular',
    date: '2026-12-25',
    tag: 'mejora',
    title: 'El presupuesto, adaptado al celular',
    body: 'En el teléfono, los ítems del presupuesto se ven como tarjetas por rubro, sin deslizar de costado. Tocás la cantidad para cambiarla y ⋮ para ver materiales, mano de obra y las demás acciones. El total queda siempre a la vista abajo. También entran completos el índice de rubros, Análisis de costos, la planilla de medición, el editor de APU y la hoja para imprimir.',
    articleId: 'celular',
  },
  {
    id: '2026-12-23-invitaciones-email',
    date: '2026-12-23',
    tag: 'mejora',
    title: 'Invitaciones solo para el email invitado',
    body: 'Para invitar a alguien a tu empresa ahora hay que poner su email, y solo una cuenta con ese email puede aceptar la invitación. Si el link llega a otra persona, no puede usarlo. Si abrís el link con otra cuenta, ObraFlow te avisa y te ofrece cerrar sesión para entrar con la correcta.',
  },
  {
    id: '2026-12-23-mano-de-obra-en-empresa',
    date: '2026-12-23',
    tag: 'nuevo',
    title: 'Mano de obra: valores UOCRA, con o sin cargas sociales, en un solo lugar',
    body: 'En Empresa, «Personal y cuadrillas» pasa a llamarse Mano de obra. Su primera pestaña, Valores UOCRA y cargas, muestra el costo por hora de cada categoría según la escala del mes y la zona, con cargas sociales, sin cargas o eligiendo cuáles, y con Usar estos valores en mis oficios los pasás a tus oficios para que los tomen los análisis de precio. La segunda pestaña son tus oficios y cuadrillas, como antes. Personal de la obra queda solo con quiénes trabajan en esa obra, y Ajustes de la obra deja de repetirlo. En Análisis de costos se ve de dónde sale la mano de obra. Las empresas nuevas empiezan con las cuatro categorías de la UOCRA, el ayudante de hormigón y los gremios más usados (pintor, gasista y electricista matriculados, durlero, plomero sanitarista y otros), con los mismos nombres que usa el Catálogo ObraFlow. Importar desde Excel, la plantilla JSON y la auditoría quedan en el menú Más.',
    articleId: 'personal-cuadrillas',
  },
  {
    id: '2026-12-22-locales-edificios',
    date: '2026-12-22',
    tag: 'nuevo',
    title: 'Más tareas para locales, edificios y exteriores',
    body: 'El Catálogo ObraFlow suma 47 tareas con su análisis de precio: silletas, pantallas de fachada y obrador en alquiler, vidrieras y cerramientos de balcón, puertas corredizas y plegadizas, escaleras de incendio, galpones y cercos, equipamiento de baños públicos y cocinas comerciales, toldos, carteles, quincho completo, pavimento de cochera, rampas accesibles, muro perimetral y mensura, entre otras. El buscador también entiende pedidos como «container», «blindex», «puerta plegable» o «guardarropa». Los precios sin fuente comercial figuran como estimados: revisalos con tu proveedor.',
    articleId: 'catalogos',
  },
  {
    id: '2026-12-22-instalaciones',
    date: '2026-12-22',
    tag: 'nuevo',
    title: 'Más tareas de instalaciones',
    body: 'El Catálogo ObraFlow suma 61 tareas con su análisis de precio: baño y cocina completos, montantes de edificio, artefactos accesibles, destapes y pérdidas, rociadores y bomba de incendio, tablero trifásico, recableado, cargador de auto eléctrico, ascensores y plataformas, bomba de calor, colocación y servicio de split, y cableado de red, entre otras. El buscador también entiende pedidos como «grasera», «sprinkler», «baño discapacitados» o «cargador auto». Los precios sin fuente comercial figuran como estimados: revisalos con tu proveedor.',
    articleId: 'catalogos',
  },
  {
    id: '2026-12-22-refacciones',
    date: '2026-12-22',
    tag: 'nuevo',
    title: 'Más tareas para refacciones y terminaciones',
    body: 'El Catálogo ObraFlow suma 63 tareas con su análisis de precio: demolición de tabiques y retiros, revoques completos, contrapisos livianos, pisos de goma, alfombra, parquet y calcáreo, gargantas y cajones de placa de yeso, subway y piedra natural, reparaciones de techo, cubiertas completas y pintura de vivienda habitada, entre otras. El buscador también entiende pedidos como «goteras», «cambiar chapas» o «arreglar piso».',
    articleId: 'catalogos',
  },
  {
    id: '2026-12-22-obra-gruesa',
    date: '2026-12-22',
    tag: 'nuevo',
    title: 'Más tareas de obra gruesa y un buscador que entiende los nombres de obra',
    body: 'El Catálogo ObraFlow suma 70 tareas con su análisis de precio: submuración, pilotes, tabiques, losas especiales, refuerzos estructurales, bloques de hormigón, HCCA, cajón hidrófugo y drenajes, entre otras. El buscador de tareas acepta palabras sueltas en cualquier orden y sinónimos: «muro hueco 18», «enchufe», «azulejo», «columna HA», y también busca en la descripción. Las tareas repetidas del catálogo se muestran una sola vez. Los presupuestos y los catálogos de cada empresa no cambian.',
    articleId: 'catalogos',
  },
  {
    id: '2026-12-22-asistente-imagenes',
    date: '2026-12-22',
    tag: 'mejora',
    title: 'Imágenes para elegir sin ser del rubro',
    body: 'Al crear una obra, cada opción de sistema constructivo, fundación, paredes, techo, pisos, ventanas, gas o calefacción muestra su imagen y una explicación en una línea. En las medidas, una casa marca en naranja qué es el frente, el fondo, la altura, la superficie o los tabiques. Los trabajos puntuales de Presupuesto rápido también tienen imágenes nuevas.',
    articleId: 'crear-obra',
  },
  {
    id: '2026-12-22-insumos-apu',
    date: '2026-12-22',
    tag: 'corrección',
    title: 'Tres tareas del catálogo tenían un insumo equivocado',
    body: 'En el Catálogo ObraFlow, «Puerta placa con marco», «Canaleta y bajada pluvial» y «Cajas de pase» ahora llevan la puerta, la canaleta y la caja que corresponden, con su precio. Los presupuestos ya cargados no cambian. También se corrigieron las copias de las empresas que las usaban sin cambios. Si modificaste alguna de estas tareas en tu catálogo, quedó como la dejaste: revisá sus insumos.',
    articleId: 'catalogos',
  },
  {
    id: '2026-12-21-asistente-inicio',
    date: '2026-12-21',
    tag: 'nuevo',
    title: 'La obra se crea con su presupuesto',
    body: 'El asistente de Nuevo Proyecto ahora incluye el presupuesto rápido. Para una casa nueva, una ampliación, una reforma integral o un local, cargás la superficie, los ambientes, el sistema constructivo y las terminaciones, y se calculan las cantidades de todos los rubros, con el costo directo estimado a la vista mientras elegís. Antes de crear la obra revisás cada tarea. Los rubros que agregues después parten de esas mismas medidas, y no de una vivienda tipo de 70 m². También se corrigió que, en empresas con muchas tareas en su catálogo, algunas llegaran sin insumos.',
    articleId: 'crear-obra',
  },
  {
    id: '2026-12-20-presupuesto-rapido-completo',
    date: '2026-12-20',
    tag: 'corrección',
    title: 'El presupuesto rápido trae el análisis de precio de todas las tareas',
    body: 'Al agregar una plantilla de Presupuesto rápido, algunas tareas podían llegar en $ 0 con el aviso «No se pudieron copiar del catálogo general». Ahora todas llegan con su análisis de precio, también al enviar el cómputo al presupuesto. En Generar plan de trabajos, el retiro y la reubicación de muebles van antes de demoler, junto con las protecciones, y el rebaje de puertas va después de colocar el piso nuevo.',
  },
  {
    id: '2026-12-18-reprogramar-plan',
    date: '2026-12-18',
    tag: 'nuevo',
    title: 'Reprogramar el plan cuando la obra cambia',
    body: 'En Planificación → Tareas, si el avance cargado no coincide con el plan, un aviso muestra el fin previsto y con «Actualizar el plan con lo real» las tareas toman sus fechas reales y lo que sigue se corre solo. Con «Correr» movés tareas unos días o desde una fecha, y cada tarea tiene «No antes del». Antes de confirmar ves qué cambia y cuánto se mueve el fin de obra, y después lo podés deshacer. El Plan Base no cambia: desde el primer avance cargado ya no se actualiza solo.',
    articleId: 'reprogramar-plan',
  },
  {
    id: '2026-12-18-divisor-gantt',
    date: '2026-12-18',
    tag: 'mejora',
    title: 'Tabla y Gantt del ancho que quieras',
    body: 'En Planificación, el divisor entre la tabla y el Gantt ahora se ve y se agarra fácil, y la tabla puede ocupar casi toda la pantalla para ver todas sus columnas sin barra de desplazamiento. Las flechas del divisor lo llevan a un extremo y el doble clic lo vuelve al ancho inicial. El Gantt también se mueve arrastrándolo con el mouse.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-18-detalles-qa-plan',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'Detalles de planificación y avance',
    body: 'Sin plan de trabajos, la Curva S de Inicio ya no muestra una línea planeada falsa. El selector de líneas base muestra la última versión de cada una. En el historial de avance, una medición que otra del mismo día reemplazó queda tachada. El aviso de avance sin fecha no cuenta ítems sin costo. Con cambios sin guardar en Tareas, el fin del encabezado es el de ese plan. Y una obra sin línea base ofrece fijarla desde Avance y control.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-18-detalles-obra-6',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'Reporte ejecutivo con precio de venta y estado, compras en bolsas y obra terminada',
    body: 'El reporte ejecutivo muestra los indirectos con el porcentaje del Cuadro Empresario (decía 15 % y cobraba 18 %), el precio de venta con su K, el estado de la obra, el avance y lo certificado, y ordena la planilla por rubro. En la lista de compras y el pedido de cotización, los alquileres de equipos y servicios tienen su grupo, las tasas y los trámites no se le piden al proveedor, y el cemento y la cal salen en bolsas; la explosión de insumos completa la cantidad de compra. Con todo medido al 100 %, Inicio dice «Obra terminada» y propone el certificado final y finalizar la obra. Una vereda ya no espera a un muro en obras sin edificio, y el plazo estimado antes del plan usa el mismo orden. En el presupuesto rápido las medidas aceptan punto o coma decimal, y una obra nueva abre en el presupuesto.',
    articleId: 'reportes',
  },
  {
    id: '2026-12-18-detalles-obra-5',
    date: '2026-12-18',
    tag: 'mejora',
    title: 'Plan más corto con solapes y frentes, duración a mano y tareas que no se repiten',
    body: 'Generar plan de trabajos solapa las tareas de los rubros que se hacen por sectores y sugiere más frentes para las tareas largas, con un tilde para cada una y los días que se ganan. La duración de un ítem se puede escribir a mano en la tabla (y en Tareas), también después de fijar el plan, y la tabla tiene un menú para elegir columnas. El presupuesto rápido reconoce tareas que hacen el mismo trabajo (dos limpiezas finales, la pintura de Durlock y la de la plantilla de pintura) y Salud del presupuesto las marca. En Durlock avisa cuando el sistema ya trae lana de vidrio y los refuerzos se cargan por cantidad; la plantilla de pintura toma la superficie de la obra y arranca sin exterior. El mes base de la actualización por índice es el del inicio de la obra. En el celular, Planificación muestra la tabla o el Gantt de a uno, las opciones arrancan cerradas, el Pareto y el simulador entran en la pantalla y el avance se carga en porcentaje.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-18-losa-superficie',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'Aviso de losas y pisos más grandes que la obra',
    body: 'Salud del presupuesto marca como error una losa, capa de compresión, contrapiso, carpeta, piso o cielorraso que mida más de 1,5 veces la superficie de la obra (las cubiertas, más de 2 veces), y dice cuál es. En el presupuesto rápido, si la obra ya tiene techo, el rubro de estructura arranca sin losa y lo avisa: una losa más solo va si es un entrepiso o un techo distinto.',
    articleId: 'salud-presupuesto',
  },
  {
    id: '2026-12-18-detalles-obra-4',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'Gantt de seguimiento con el plan de tareas, explosión de insumos igual al presupuesto y otros detalles',
    body: 'El Gantt de seguimiento muestra cada ítem con las fechas del plan de tareas guardado, esperas incluidas, y vuelve a dibujar debajo la línea base fijada. La explosión de insumos de la obra abierta usa sus propios APU: la mano de obra va con cargas sociales y seguro, y los totales coinciden con el presupuesto. La plantilla de ampliación tiene la opción planta alta, sin excavación ni fundaciones y con contrapiso sobre losa, y el rubro de estructura ajusta losa, vigas, columnas y ventanas a la superficie de la obra. El plan automático pone el relleno después de las fundaciones, la capa aisladora antes de los muros y la aislación bajo contrapiso antes del contrapiso, y los ítems agregados después quedan con su rubro. Hay plantilla para desdoblar losas de viguetas. Al actualizar por índice queda claro que se guarda una versión y el presupuesto de la obra no cambia; la comparación de precios entre fechas se sacó hasta tener historial de precios. El Cuadro Empresario muestra el mismo precio de venta que la lista, Inicio usa los gastos generales del Cuadro y, sin plan de trabajos, no marca atraso.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-18-detalles-obra-3',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'El fin de obra sale del plan de tareas, y otros detalles',
    body: 'Con el plan de tareas guardado, el fin de obra de Inicio y de Planificación y la comparación contra la línea base salen de ese plan. Antes de tener plan, Inicio muestra el plazo como estimado. El plan automático pone el relevamiento, el aviso de obra y el andamio o la silleta antes de las demoliciones, y los gastos generales que quedan en el plan se estiran a todo el plazo al guardar. El presupuesto rápido usa la tarea de la plantilla aunque tu catálogo tenga otra con el mismo nombre y otra unidad. Al agregar desde un rubro una tarea de otro, avisa en qué rubro queda. La fecha de hoy es la de Argentina aunque ya sea otro día en UTC. En certificados se ve el motivo de la anulación y por qué no se puede anular uno anterior; la tabla del certificado entra en la hoja, y la tecla Escape cierra la carga de avance.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-18-avance-por-item-con-plan-de-tareas',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'El avance cargado por ítem se sigue viendo al guardar el plan de tareas',
    body: 'Si medías por ítem y después guardaste el plan de tareas, Cargar avance mostraba esas tareas sin mediciones. Ahora, cuando la tarea es el ítem entero, muestra lo que ya estaba medido hasta que registres la tarea.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-18-detalles-obra-2',
    date: '2026-12-18',
    tag: 'corrección',
    title: 'Totales que cierran al centavo y otros detalles',
    body: 'El precio de venta de los reportes es la suma de los ítems que se listan, y coincide con el contrato del certificado. En Avance y control los adicionales llevan su etiqueta. El sellado de mesada y las membranas ya no se estiran a todo el plazo en el plan. El certificado y los reportes usan el nombre de tu empresa si la obra no tiene otro cargado. Además, «Ver» en Salud del presupuesto deja visible el nombre del ítem.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-18-certificados-precio-de-venta',
    date: '2026-12-18',
    tag: 'mejora',
    title: 'Certificados a precio de venta y pedido de cotización por tipo',
    body: 'Los certificados de las líneas base que se fijen desde ahora se emiten a precio de venta, con el coeficiente K del presupuesto, igual que el presupuesto que vio el cliente; las obras con líneas base anteriores siguen como estaban. El certificado dice con qué precios se calculó. El pedido de cotización por tipo de material agrupa por áridos, sanitarios, electricidad, pinturas y demás aunque el material no tenga categoría, y la vista previa de impresión del presupuesto ya no queda tapada por la barra lateral.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-18-obra-antes-del-inicio',
    date: '2026-12-18',
    tag: 'mejora',
    title: 'Obras que todavía no empezaron y orden de las remodelaciones',
    body: 'Antes de la fecha de inicio, Inicio muestra cuántos días faltan y Cómo va la obra sigue diciendo que la obra no empezó, aunque haya avance cargado (y avisa cuánto). Al registrar avance con una fecha anterior al inicio aparece un aviso. El plan de trabajos pone las protecciones y los cortes de gas, agua y luz antes de demoler, y la limpieza final al final de la obra.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-18-adicionales-y-presupuesto-rapido',
    date: '2026-12-18',
    tag: 'mejora',
    title: 'Adicionales marcados y aviso de decimal en el presupuesto rápido',
    body: 'Con la obra aprobada, al agregar una tarea aparece el aviso de que entra como adicional, y en el presupuesto queda con la etiqueta Adicional. Salud del presupuesto ahora avisa si una cantidad del presupuesto rápido se multiplicó por 10, 100 o 1000. Además, las tareas del presupuesto rápido quedan en el rubro que muestra la plantilla, el botón muestra cuántas lleva agregadas y el Catálogo ObraFlow suma el conducto de campana de cocina.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-17-plantillas-muros-revoques',
    date: '2026-12-17',
    tag: 'mejora',
    title: 'Plantillas para desdoblar muros y revoques',
    body: 'En Planificación → Tareas → Desdoblar hay dos plantillas nuevas: mampostería por etapas (replanteo y primera hilada, elevación hasta el nivel de andamio y sobre andamio) y revoque grueso y fino, con 7 días corridos de oreado en el medio. Se sugieren solas según el nombre de la tarea.',
    articleId: 'tareas-del-plan',
  },
  {
    id: '2026-12-17-totales-y-formatos',
    date: '2026-12-17',
    tag: 'corrección',
    title: 'Cada total con su nombre, y números con coma en el cómputo y los reportes',
    body: 'El presupuesto muestra «Costo directo», el Inicio «Total con indirectos» y el reporte ejecutivo detalla costo directo, costos indirectos y total con indirectos, en el resumen y en la planilla. En el cómputo por dimensiones las cantidades de compra van con coma, los ladrillos se compran por unidad entera y el hormigón en múltiplos de 0,5 m³. En las fichas del reporte, la mano de obra se expresa en jornales. Las búsquedas de tareas y materiales encuentran sin importar los acentos, y «Iniciar cómputo» lleva directo al cómputo.',
  },
  {
    id: '2026-12-17-avance-y-certificados-detalles',
    date: '2026-12-17',
    tag: 'mejora',
    title: 'Certificados con las correcciones a la vista, y avance más cómodo de cargar',
    body: 'Si corregís una medición que ya estaba certificada, el certificado siguiente lista abajo de los totales qué se corrigió, de cuánto a cuánto y por qué. En Cargar avance, las tareas sin precio llevan la etiqueta Sin precio, la búsqueda encuentra sin importar los acentos y «Medido por» arranca como lo usaste la última vez. En el Inicio, «Registrar el avance» se tilda cuando ya cargaste avance y te lleva directo a Cargar avance.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-17-tareas-con-plan-generado',
    date: '2026-12-17',
    tag: 'corrección',
    title: 'La vista Tareas usa el plan generado, y los muros portantes van antes de la losa',
    body: 'Después de tocar Generar plan de trabajos, la vista Tareas de Planificación muestra ese mismo orden y esas fechas; antes todas las tareas arrancaban el día de inicio. Si ya habías guardado un plan de tareas, ObraFlow te pregunta si querés rearmarlo con el orden nuevo. En obras de mampostería portante, el plan levanta los muros antes de la losa y hace los revoques después.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-17-ejemplo-en-segundo-plano',
    date: '2026-12-17',
    tag: 'mejora',
    title: 'La obra de ejemplo se arma sin frenarte',
    body: 'Mientras se arma la obra de ejemplo ya no aparece una ventana que tapa la pantalla: el avance se ve en un indicador chico abajo a la derecha, que se despliega al tocarlo, y podés seguir recorriendo ObraFlow. Cuando termina, aparece un aviso que te ofrece ir al presupuesto.',
    articleId: 'obra-de-ejemplo',
  },
  {
    id: '2026-12-17-plan-base',
    date: '2026-12-17',
    tag: 'mejora',
    title: 'Plan Base: se arma con tu plan y le podés cambiar el nombre',
    body: 'Al aprobar el presupuesto se guarda el Plan Base. Hasta que emitas el primer certificado se actualiza solo cada vez que generás o guardás el plan de trabajos, así el avance se compara con el plan que armaste y no con el cronograma previo. Le podés cambiar el nombre con el lápiz al lado de Plan base. Fijar una línea base, aprobar y anular certificados ahora piden los datos en una ventana de ObraFlow en lugar de la del navegador.',
    articleId: 'pasar-a-obra',
  },
  {
    id: '2026-12-17-montos-formato',
    date: '2026-12-17',
    tag: 'corrección',
    title: 'Montos y cantidades con formato argentino',
    body: 'En Presupuesto, Inicio, Avance y control, los certificados, Datos y Subcontratistas, los importes se ven siempre con punto de miles, coma decimal y dos decimales ($ 2.560.080,08), sin importar el idioma del navegador. Ya no aparecen montos con tres decimales ni sin separador de miles, y las cantidades se muestran con coma (9,6 m³).',
  },
  {
    id: '2026-12-17-computo-con-precio',
    date: '2026-12-17',
    tag: 'corrección',
    title: 'El cómputo manda los ítems al presupuesto con precio',
    body: 'Al tocar Enviar al presupuesto en Cómputo → Por dimensiones, si tu empresa no tiene un APU para la tarea se copia el del Catálogo ObraFlow, con materiales, mano de obra y rendimiento. Antes esos ítems llegaban en $ 0. Las cantidades menores a 1 (por ejemplo 0,35 m³) ya no se redondean a 1, y el aviso del envío dice qué tareas quedaron sin precio.',
    articleId: 'precios-computo',
  },
  {
    id: '2026-12-17-avance-y-control',
    date: '2026-12-17',
    tag: 'mejora',
    title: 'Avance y control, más claro',
    body: 'Planificación queda para armar el plan, y lo que se va haciendo se carga en Avance y control → Cargar avance, con fecha. La pantalla abre con una frase que dice si la obra va al día, atrasada o adelantada, cuánto debería estar hecho y cuánto está hecho, y una curva en % de obra. El Gantt de seguimiento y los certificados tienen su pestaña, y los términos técnicos quedan en Detalle técnico. La curva de Inicio ahora dibuja la línea de lo hecho con el mismo avance.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-16-avance-visible',
    date: '2026-12-16',
    tag: 'corrección',
    title: 'El avance vuelve a estar a mano en Planificación',
    body: 'Con el Gantt abierto, la columna «Avance %» había quedado escondida a la derecha de la tabla. Ahora está al lado del nombre de la tarea, junto con el estado, y alcanza con tocar el porcentaje para editarlo.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-16-tareas-del-plan',
    date: '2026-12-16',
    tag: 'nuevo',
    title: 'Planificación por tareas',
    body: 'Planificación tiene la vista Tareas: desdoblá un ítem en etapas o sectores con plantillas (hormigón armado, instalaciones, por sectores), juntá tareas, agregá esperas como el curado e hitos, y sacá del plan los ítems sin tiempo propio. El Gantt de tareas marca la ruta crítica, y el avance se carga por tarea: el de los ítems se calcula solo.',
    articleId: 'tareas-del-plan',
  },
  {
    id: '2026-12-15-gantt-compacto',
    date: '2026-12-15',
    tag: 'mejora',
    title: 'Más lugar para el Gantt',
    body: 'En Planificación, los datos de la obra entran en una sola línea, los controles en una sola barra y las opciones del Gantt se abren solo cuando las pedís. Hay un botón de pantalla completa para ver el cronograma de punta a punta. En el celular el Gantt se ve al lado de la lista de tareas, en escala semanal, y Editar y Generar plan están en Opciones.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-12-14-avance-y-certificados',
    date: '2026-12-14',
    tag: 'nuevo',
    title: 'Avance con fecha, línea base fija y certificados guardados',
    body: 'Cada medición de avance queda con su fecha y su historial, y se puede corregir sin perder la original. La línea base es una foto fija que no cambia con el presupuesto. Los certificados se guardan en tu cuenta (ya no solo en el navegador), con período, anterior, acumulado y del período. La curva de control compara lo planificado con lo ejecutado de verdad.',
    articleId: 'avance-y-certificados',
  },
  {
    id: '2026-12-14-predecesora',
    date: '2026-12-14',
    tag: 'corrección',
    title: 'Cambiar la predecesora ya no deja vínculos repetidos',
    body: 'En Planificación, al elegir otra predecesora desde la columna «Precedencia» la anterior se reemplaza. Antes quedaban las dos y había que pasar primero por «Inicio». Si la nueva predecesora formaría un ciclo, se avisa y no se guarda.',
  },
  {
    id: '2026-11-09-landing-demo',
    date: '2026-11-09',
    tag: 'nuevo',
    title: 'Probá ObraFlow sin registrarte',
    body: 'En obraflow.net podés probar el presupuesto rápido sin crear una cuenta (pintura, cambio de piso, muro, vereda y terraza) y recorrer paso a paso la casa de 70 m² de ejemplo, de la medición al plan de trabajos.',
  },
  {
    id: '2026-11-02-computo-paneles',
    date: '2026-11-02',
    tag: 'mejora',
    title: 'Cómputo: elementos iguales y aberturas más a mano',
    body: 'Los paneles de muros, pisos y hormigón armado iguales, y el de aberturas, quedan abiertos y con nombres más claros. El cómputo además reconoce los ítems de tu obra que vienen del mismo análisis de precio ObraFlow.',
    articleId: 'computo-por-dimensiones',
  },
  {
    id: '2026-11-02-computo-esquemas',
    date: '2026-11-02',
    tag: 'nuevo',
    title: 'Cada tarea del cómputo con su esquema y sus condiciones',
    body: 'Al elegir una tarea en el cómputo ves un esquema que se ajusta a tus medidas y tres líneas: cómo se mide, qué incluye y qué no incluye.',
    articleId: 'computo-esquema-condiciones',
  },
  {
    id: '2026-11-02-computo-precios',
    date: '2026-11-02',
    tag: 'nuevo',
    title: 'Precios de mercado en el cómputo, y el tuyo si lo cargaste',
    body: 'Cada material del cómputo toma el precio de referencia ObraFlow o el de tu empresa, y dice de dónde sale. Si falta un precio, te avisa en lugar de sumarlo en $0.',
    articleId: 'precios-computo',
  },
  {
    id: '2026-11-02-planilla-unidad',
    date: '2026-11-02',
    tag: 'mejora',
    title: 'La planilla de medición pide solo lo que corresponde',
    body: 'Las columnas de la planilla se adaptan a la unidad del ítem (en ml solo largo, en m² sin alto) y podés cargar líneas que descuentan, como los vanos.',
    articleId: 'planilla-medicion',
  },
  {
    id: '2026-11-02-cotizacion-grupos',
    date: '2026-11-02',
    tag: 'mejora',
    title: 'Pedido de cotización por tipo de material, rubro o tarea',
    body: 'Armá un pedido para cada proveedor con solo lo que vende.',
    articleId: 'reportes',
  },
  {
    id: '2026-11-01-salud',
    date: '2026-11-01',
    tag: 'nuevo',
    title: 'ObraFlow revisa tu presupuesto antes que tu cliente',
    body: 'Una franja arriba del presupuesto señala ítems sin precio, cantidades mal cargadas, precios que no cierran, tareas repetidas y tareas sin mano de obra. Un clic y te lleva a cada uno.',
    articleId: 'salud-presupuesto',
  },
  {
    id: '2026-11-01-obra-ejemplo',
    date: '2026-11-01',
    tag: 'nuevo',
    title: 'Una obra completa para probar desde el primer minuto',
    body: 'Las cuentas nuevas reciben una vivienda de 70 m² con cómputo, presupuesto de 162 tareas y análisis de costos. Recorrela, cambiá lo que quieras y reiniciala cuando quieras.',
    articleId: 'obra-de-ejemplo',
  },
  {
    id: '2026-11-01-medicion',
    date: '2026-11-01',
    tag: 'nuevo',
    title: 'Medís una vez y el presupuesto se actualiza solo',
    body: 'Cada ítem tiene su planilla de medición en un panel lateral. Cada cantidad dice si es manual, medida o calculada, y el cómputo actualiza los ítems existentes sin duplicarlos.',
    articleId: 'etiquetas-cantidad',
  },
  {
    id: '2026-11-01-encabezado',
    date: '2026-11-01',
    tag: 'mejora',
    title: 'Todo el presupuesto en una pantalla',
    body: 'El índice de rubros, la lista de ítems y los totales entran en una pantalla de notebook, con la fila de títulos fija al bajar.',
    articleId: 'presupuestos-largos',
  },
  {
    id: '2026-11-01-analisis',
    date: '2026-11-01',
    tag: 'corrección',
    title: 'Análisis de costos con los mismos rubros y totales que el presupuesto',
    body: 'El desglose de cada tarea suma exactamente lo mismo que el presupuesto y respeta el orden de los rubros.',
    articleId: 'analisis-costos',
  },
  {
    id: '2026-11-01-fichas',
    date: '2026-11-01',
    tag: 'nuevo',
    title: 'Fichas técnicas de las tareas',
    body: 'Las tareas del catálogo traen una ficha con esquema en corte, datos técnicos y notas de ejecución, al lado de su análisis de precio.',
    articleId: 'ficha-tecnica',
  },
  {
    id: '2026-11-01-celular',
    date: '2026-11-01',
    tag: 'mejora',
    title: 'Mejor en el celular',
    body: 'Menú compacto, tablas que se deslizan con el dedo y planificación con Gantt. El presupuesto en celular sigue en camino.',
    articleId: 'celular',
  },
  {
    id: '2026-10-31-reportes',
    date: '2026-10-31',
    tag: 'nuevo',
    title: 'Reportes unificados',
    body: 'Presupuesto para el cliente, técnico o interno, lista de compras, pedido de cotización, explosión de insumos y mano de obra, todo desde una sola pantalla.',
    articleId: 'reportes',
  },
  {
    id: '2026-10-31-durlock',
    date: '2026-10-31',
    tag: 'nuevo',
    title: 'Sistemas en seco tipo Durlock',
    body: 'Tabiques y cielorrasos en seco tipo Durlock en el catálogo y en el presupuesto rápido, con precios de referencia de sus insumos.',
    articleId: 'presupuesto-rapido',
  },
  {
    id: '2026-10-30-plan-automatico',
    date: '2026-10-30',
    tag: 'nuevo',
    title: 'Plan de trabajos automático',
    body: 'Generá el plan de trabajos a partir del presupuesto, con la duración de cada tarea según sus rendimientos.',
    articleId: 'plan-de-trabajos',
  },
  {
    id: '2026-10-30-panel-proyectos',
    date: '2026-10-30',
    tag: 'mejora',
    title: 'Mis proyectos con portadas',
    body: 'El panel de proyectos muestra cada obra con su portada y se puede ver de cuatro maneras.',
  },
  {
    id: '2026-10-26-presupuesto-rapido',
    date: '2026-10-26',
    tag: 'nuevo',
    title: 'Presupuesto rápido',
    body: 'Elegís un rubro o una plantilla, cargás unas pocas medidas y se arma la lista de tareas con su análisis de precio.',
    articleId: 'presupuesto-rapido',
  },
];

/** Fecha de la novedad más reciente, para el aviso «Nuevo» de la barra lateral. */
export const LATEST_CHANGELOG_DATE: string = CHANGELOG.reduce((max, e) => (e.date > max ? e.date : max), '');
