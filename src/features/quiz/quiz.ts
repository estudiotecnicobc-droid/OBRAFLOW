export type Area = 'v' | 'p' | 't' | 'g';
export type Profile = Area | 'ok' | 'comitente';
export type Answers = Record<string, number>;

export interface Question {
  id: string;
  context?: string;
  text: string;
  /** Texto y puntaje: cuánto se escapa en esa área (0 a 3). */
  options: [string, number?][];
}

export const ROLES = ['oficio', 'estudio', 'constructora', 'comitente'] as const;
export const AREAS: Area[] = ['v', 'p', 't', 'g'];
export const AREA_LABEL: Record<Area, string> = { v: 'Tiempo de presupuesto', p: 'Precio desactualizado', t: 'Plazo de obra', g: 'Ganancia' };

const ROLE_QUESTION: Question = { id: 'rol',
    text: '¿Qué lugar ocupás en la obra?',
    options: [['Hago trabajos: contratista, gremio u oficio'], ['Proyecto y dirijo: estudio, arquitectura, MMO'], ['Tengo una constructora con varias obras'], ['Encargo la obra: mi casa, mi local o un consorcio']] };

const PRO_QUESTIONS: Question[] = [
  { id: 'v', context: 'Viernes, 18 h.',
    text: 'Un cliente quiere el precio de una reforma para el lunes. ¿Qué hacés?',
    options: [['Le paso un número por m² y después vemos', 3], ['Abro el Excel de otra obra y lo adapto', 2], ['Me paso el fin de semana computando', 2], ['Uso mis tareas ya analizadas y cambio las medidas', 0]] },
  { id: 'p', context: 'Pasaron cuatro meses.',
    text: 'El cliente vuelve con tu presupuesto viejo: «Dale, arrancamos». ¿Qué hacés?',
    options: [['Mantengo el precio para no perder el trabajo', 3], ['Le sumo un porcentaje a ojo', 2], ['Lo rehago entero', 1], ['Lo actualizo por índice y le muestro el cálculo', 0]] },
  { id: 't', context: 'Primer mes de obra.',
    text: 'El cliente pregunta si van bien de tiempo. ¿Con qué le contestás?',
    options: [['Con lo que veo cuando recorro la obra', 3], ['Con la plata que ya se gastó', 2], ['Con una planilla que actualizo cuando puedo', 1], ['Con el plan y el avance cargado por fecha', 0]] },
  { id: 'g', context: 'Pensá en tu última obra terminada.',
    text: '¿Te quedó la ganancia que habías calculado?',
    options: [['No, quedó bastante menos o perdí', 3], ['No sé, nunca lo medí', 3], ['Un poco menos de lo previsto', 2], ['Sí, y lo puedo mostrar con números', 0]] },
  { id: 'x', context: 'Última.',
    text: 'Si pudieras sacarte un problema de encima mañana, ¿cuál sería?',
    options: [['Las horas que me lleva cada presupuesto'], ['Los precios que quedan viejos'], ['Los atrasos y el desorden en obra'], ['No saber cuánto gano']] },
];

const CLIENT_QUESTIONS: Question[] = [
  { id: 'e', context: 'Para ubicarnos.',
    text: '¿En qué momento estás?',
    options: [['Todavía estoy pidiendo precios'], ['Tengo presupuestos y no sé cuál elegir'], ['La obra ya empezó']] },
  { id: 'd', context: 'Mirá el presupuesto que te pasaron.',
    text: '¿Qué detalle tiene?',
    options: [['Un solo número por todo', 1], ['Un precio por rubro', 1], ['Tareas con cantidades y precios', 0], ['Todavía no tengo ninguno', 1]] },
  { id: 'a', context: 'Los materiales aumentan a mitad de obra.',
    text: '¿Qué acordaste sobre los ajustes?',
    options: [['Nada, no lo hablamos', 1], ['Algo de palabra', 1], ['Está escrito, con el índice que se usa', 0]] },
];

export const RESULTS: Record<Area | 'ok', { name: string; lead: string; actions: string[]; solution: string }> = {
  v: {
    name: 'Presupuestás contra reloj',
    lead: 'Tu conocimiento está en la cabeza o en archivos sueltos, y cada presupuesto arranca casi de cero. Cuando falta tiempo, el número sale a ojo.',
    actions: ['Elegí los cinco trabajos que más te piden y anotá las tareas de cada uno.', 'Separá en cada tarea materiales, mano de obra y rendimiento. La próxima vez cambiás solo las medidas.', 'Si das un valor por m², mandalo como estimación y aclaralo por escrito.'],
    solution: 'El presupuesto rápido arma las tareas desde las medidas, con plantillas y análisis de precios ya cargados. Revisás, ajustás tus precios y lo entregás.' },
  p: {
    name: 'Tu precio envejece antes que la obra',
    lead: 'El trabajo está bien calculado, pero el tiempo entre que cotizás y arrancás lo pagás vos. Ejemplo: si los costos subieron 12 %, un presupuesto de $ 10.000.000 quedó $ 1.200.000 corto.',
    actions: ['Poné fecha y plazo de validez en todos tus presupuestos.', 'Escribí qué índice vas a usar para ajustar y desde qué mes.', 'Cuando actualices, mostrale la cuenta al cliente. Un aumento explicado se discute menos.'],
    solution: 'Actualizás el presupuesto por CAC, ICC del INDEC, inflación, dólar o un porcentaje fijo, y obtenés un reporte con el cálculo para presentarle al cliente.' },
  t: {
    name: 'Tu obra avanza sin reloj',
    lead: 'Sabés de obra y la ves todos los días, pero sin un plan con fechas el atraso aparece cuando ya cuesta plata: gremios que se pisan, compras tarde, gastos fijos que siguen corriendo.',
    actions: ['Escribí las diez tareas principales con inicio y fin, en orden de obra.', 'Marcá cuáles frenan a las demás. Esas se miran primero.', 'Anotá el avance un día fijo por semana, siempre con fecha.'],
    solution: 'El plan de trabajos sale del presupuesto, según el rendimiento de cada tarea. Después cargás el avance con fecha y ves si la obra viene adelantada o atrasada.' },
  g: {
    name: 'Trabajás mucho y la ganancia no se ve',
    lead: 'La obra se cobra, pero no queda claro cuánto era costo, cuánto gasto y cuánto tuyo. Ojo con una cuenta común: si al costo le sumás 20 %, tu ganancia es el 16,7 % del precio, no el 20 %.',
    actions: ['Separá en tu próximo presupuesto costo directo, gastos generales, beneficio e impuestos.', 'Poneles precio a tus horas de visita, compras y gestión.', 'Al terminar, compará lo cobrado con lo gastado. Una hoja alcanza.'],
    solution: 'El cuadro empresario separa costo directo, gastos, beneficio e impuestos, y calcula el coeficiente K que lleva tu costo al precio de venta.' },
  ok: {
    name: 'Trabajás ordenado',
    lead: 'Tenés método para cotizar, actualizar y seguir la obra. Lo que te queda por ganar es tiempo: que ese método no dependa de varias planillas ni solo de vos.',
    actions: ['Guardá los rendimientos reales de cada obra para usarlos en la siguiente.', 'Unificá nombres y unidades de tareas entre presupuestos.', 'Hacé que otra persona arme un presupuesto con tu método y fijate dónde se traba.'],
    solution: 'Presupuesto, plan, avance y actualización por índice en un mismo lugar, sobre una base de precios propia de tu empresa que crece con cada obra.' },
};

export const START_TIP = ['Empezá por una plantilla chica, como pintura, cocina o cambio de piso.', 'Empezá por la casa de ejemplo de 70 m²: está completa y la podés editar.', 'Empezá cargando una obra en curso y sumá las demás al panel de proyectos.'];

export const isClient = (a: Answers) => a.rol === 3;
export const questionsFor = (a: Answers): Question[] => [ROLE_QUESTION, ...(isClient(a) ? CLIENT_QUESTIONS : PRO_QUESTIONS)];
export const answerOf = (a: Answers, id: string) => [...PRO_QUESTIONS, ...CLIENT_QUESTIONS].find(q => q.id === id)!.options[a[id]];

/** El problema elegido en la última pregunta suma 2 y desempata. */
export function scoreOf(a: Answers) {
  const base = Object.fromEntries(AREAS.map(k => [k, answerOf(a, k)[1] ?? 0])) as Record<Area, number>;
  const favorite = AREAS[a.x];
  const scores = { ...base, [favorite]: base[favorite] + 2 };
  const top = AREAS.reduce((best, k) => (scores[k] > scores[best] ? k : best), favorite);
  const total = AREAS.reduce((sum, k) => sum + base[k], 0);
  return { scores, top, profile: (total <= 2 ? 'ok' : top) as Area | 'ok' };
}

export const profileOf = (a: Answers): Profile => (isClient(a) ? 'comitente' : scoreOf(a).profile);

export function clientActions(a: Answers): string[] {
  const out: string[] = [];
  if (answerOf(a, 'd')[1]) out.push('Pedí el presupuesto por tareas, con cantidad, unidad y precio. Con un número global no podés comparar.');
  if (answerOf(a, 'a')[1]) out.push('Acordá por escrito cómo se ajusta el precio: qué índice, desde qué mes y sobre qué parte.');
  out.push(a.e === 2
    ? 'Pedí un plan con fechas y pagá según el avance medido, no por calendario.'
    : 'Pedí que cada presupuesto diga qué no incluye. Ahí suelen estar las diferencias.');
  if (out.length < 3) out.push('Preguntá quién dirige la obra y quién responde por los trámites y los seguros.');
  return out;
}
