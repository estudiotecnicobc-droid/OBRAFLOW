import { describe, it, expect } from 'vitest';
import { buildAutoPlan, suggestCrews, planNode, planOrderFor, isLoadBearing, PREVIOS_NODE, FINAL_NODE, CAPA_NODE } from '../autoPlan';
import { computeSchedule, topologicalOrder } from '../scheduleEngine';
import { LinkType } from '../../types';

let n = 0;
const id = () => `d${++n}`;

const items = [
  { id: 'mamp1', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Muro de ladrillo hueco 18' },
  { id: 'mamp2', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Tabique de ladrillo hueco 12' },
  { id: 'cai', rubro: '07 AISLACIONES EN MUROS', name: 'Capa aisladora horizontal' },
  { id: 'agua', rubro: '23 INSTALACIÓN SANITARIA', name: 'Distribución de agua fría' },
  { id: 'inod', rubro: '23 INSTALACIÓN SANITARIA', name: 'Inodoro con mochila' },
  { id: 'boca', rubro: '26 INSTALACIÓN ELÉCTRICA', name: 'Bocas de tomacorriente' },
  { id: 'rev', rubro: '08 REVOQUES', name: 'Revoque grueso interior' },
  { id: 'piso', rubro: '11 PISOS', name: 'Porcelanato' },
  { id: 'pint', rubro: '34 PINTURA', name: 'Látex interior dos manos' },
];

describe('autoPlan', () => {
  it('separa las instalaciones en gruesa y terminación', () => {
    expect(planNode(items[3])).toBe('23a');
    expect(planNode(items[4])).toBe('23b');
    expect(planNode(items[5])).toBe('26a');
    expect(planNode({ id: 'x', rubro: '23 INSTALACIÓN SANITARIA', name: 'Cámara de inspección' })).toBe('23a');
  });

  it('encadena el rubro en serie y respeta la secuencia constructiva sin ciclos', () => {
    const deps = buildAutoPlan(items, id);
    const has = (a: string, b: string, t = LinkType.FS) => deps.some(d => d.fromTaskId === a && d.toTaskId === b && d.type === t);
    expect(has('mamp1', 'mamp2')).toBe(true);
    // La capa aisladora horizontal va antes de levantar el muro.
    expect(has('cai', 'mamp1')).toBe(true);
    expect(has('mamp2', 'agua')).toBe(true);
    expect(has('agua', 'rev')).toBe(true);
    expect(has('boca', 'rev')).toBe(true);
    // 09 y 10 no están: pisos espera a revoques
    expect(has('rev', 'piso')).toBe(true);
    expect(has('piso', 'inod')).toBe(true);
    expect(has('piso', 'pint')).toBe(true);
    expect(topologicalOrder(items.map(i => i.id), deps).cyclic).toEqual([]);
  });

  it('da fechas en el orden esperado', () => {
    const deps = buildAutoPlan(items, id);
    const s = computeSchedule(
      items.map(i => ({ id: i.id, quantity: 10, dailyYield: 5, crewSize: 1 })),
      deps, '2026-11-02', [1, 2, 3, 4, 5], [],
    );
    const end = (x: string) => s.get(x)!.end;
    const start = (x: string) => s.get(x)!.start;
    expect(start('cai')).toBe('2026-11-02');
    expect(start('mamp1') > end('cai')).toBe(true);
    expect(start('rev') > end('agua')).toBe(true);
    expect(start('pint') > end('piso')).toBe(true);
    expect(start('inod') > end('piso')).toBe(true);
  });
});

describe('autoPlan con mampostería portante', () => {
  const casa = [
    { id: 'exc', rubro: '03 MOVIMIENTO DE SUELOS', name: 'Excavación de zanjas' },
    { id: 'viga', rubro: '04 FUNDACIONES', name: 'Viga de fundación de H.A.' },
    { id: 'muro', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Muro ladrillo cerámico 18' },
    { id: 'losa', rubro: '05 ESTRUCTURAS RESISTENTES', name: 'Losa maciza de H.A.' },
    { id: 'rev', rubro: '08 REVOQUES', name: 'Revoque grueso' },
    { id: 'cub', rubro: '16 CUBIERTAS', name: 'Membrana líquida' },
  ];
  const has = (deps: ReturnType<typeof buildAutoPlan>, a: string, b: string) => deps.some(d => d.fromTaskId === a && d.toTaskId === b);

  it('detecta el sistema portante', () => {
    expect(isLoadBearing({ constructionSystem: 'Tradicional (Mampostería Portante)' })).toBe(true);
    expect(isLoadBearing({ structureType: 'Muros Portantes Cerámicos' })).toBe(true);
    expect(isLoadBearing({ constructionSystem: 'Tradicional (Estructura Independiente)' })).toBe(false);
    expect(isLoadBearing({})).toBe(false);
  });

  it('levanta los muros antes de la losa y revoca después de la losa', () => {
    const deps = buildAutoPlan(casa, id, { loadBearing: true });
    expect(has(deps, 'viga', 'muro')).toBe(true);
    expect(has(deps, 'muro', 'losa')).toBe(true);
    expect(has(deps, 'losa', 'rev')).toBe(true);
    expect(has(deps, 'viga', 'losa')).toBe(false);
    expect(topologicalOrder(casa.map(i => i.id), deps).cyclic).toEqual([]);
    const s = computeSchedule(casa.map(i => ({ id: i.id, quantity: 10, dailyYield: 5, crewSize: 1 })), deps, '2026-10-19', [1, 2, 3, 4, 5], []);
    expect(s.get('losa')!.start > s.get('muro')!.end).toBe(true);
    expect(s.get('rev')!.start > s.get('losa')!.end).toBe(true);
  });

  it('con estructura independiente la losa sigue antes que los muros', () => {
    const deps = buildAutoPlan(casa, id);
    expect(has(deps, 'losa', 'muro')).toBe(true);
    expect(has(deps, 'muro', 'losa')).toBe(false);
  });

  it('el cajón hidrófugo va antes de los muros, como la capa aisladora', () => {
    expect(planNode({ id: 'c', rubro: '07 AISLACIONES EN MUROS', name: 'Cajón hidrófugo completo' })).toBe(CAPA_NODE);
    expect(planNode({ id: 'm', rubro: '07 AISLACIONES EN MUROS', name: 'Membrana drenante con geotextil' })).toBe('07');
  });

  it('los equipos nuevos de instalaciones van con las terminaciones y sus cañerías, con la obra gruesa', () => {
    const node = (rubro: string, name: string) => planNode({ id: 'x', rubro, name });
    expect(node('23 INSTALACIÓN SANITARIA', 'Mingitorio con válvula')).toBe('23b');
    expect(node('26 INSTALACIÓN ELÉCTRICA', 'Cargador de vehículo eléctrico')).toBe('26b');
    expect(node('27 INSTALACIONES ELECTROMECÁNICAS', 'Montacargas')).toBe('27b');
    expect(node('23 INSTALACIÓN SANITARIA', 'Baño completo: agua y desagües')).toBe('23a');
    expect(node('26 INSTALACIÓN ELÉCTRICA', 'Montante eléctrica')).toBe('26a');
  });

  it('los servicios de toda la obra no se encadenan y los cateos van antes de demoler', () => {
    const node = (rubro: string, name: string) => planNode({ id: 'x', rubro, name });
    expect(node('38 DOCUMENTOS CONFORME A OBRA', 'Coordinación de gremios')).toBe('gen');
    expect(node('02 TRABAJOS PRELIMINARES', 'Ensayo de probetas de hormigón')).toBe('gen');
    expect(node('02 TRABAJOS PRELIMINARES', 'Cateo de estructura existente')).toBe(PREVIOS_NODE);
  });

  it('la vista previa lista mampostería antes que estructura', () => {
    const order = planOrderFor({ loadBearing: true });
    expect(order.indexOf('06')).toBeLessThan(order.indexOf('05'));
    expect(planOrderFor().indexOf('05')).toBeLessThan(planOrderFor().indexOf('06'));
  });

  it('remodelación: protecciones y cortes antes de demoler, limpieza final al final', () => {
    const cocina = [
      { id: 'prot', rubro: '02 TRABAJOS PRELIMINARES', name: 'Protección de circulaciones y locales lindantes' },
      { id: 'gas', rubro: '02 TRABAJOS PRELIMINARES', name: 'Corte y anulación provisoria de gas' },
      { id: 'agua', rubro: '02 TRABAJOS PRELIMINARES', name: 'Corte de agua y desconexión eléctrica del local' },
      { id: 'dem', rubro: '01 DEMOLICIONES', name: 'Retiro de muebles bajo mesada' },
      { id: 'piso', rubro: '11 PISOS', name: 'Colocación de piso cerámico o porcelanato' },
      { id: 'pint', rubro: '34 PINTURA', name: 'Pintura de paredes' },
      { id: 'limp', rubro: '90 AUXILIARES', name: 'Limpieza final de obra' },
    ];
    expect(planNode(cocina[0])).toBe(PREVIOS_NODE);
    expect(planNode(cocina[6])).toBe(FINAL_NODE);
    const deps = buildAutoPlan(cocina, id);
    const has = (a: string, b: string) => deps.some(d => d.fromTaskId === a && d.toTaskId === b);
    expect(has('agua', 'dem')).toBe(true);
    expect(has('dem', 'prot')).toBe(false);
    expect(has('pint', 'limp')).toBe(true);
    const sched = computeSchedule(
      cocina.map(c => ({ id: c.id, quantity: 1, dailyYield: 1, crewSize: 1 })), deps, '2026-12-31', [1, 2, 3, 4, 5], [],
    );
    const end = (k: string) => sched.get(k)!.end;
    const start = (k: string) => sched.get(k)!.start;
    expect(start('dem') > end('agua')).toBe(true);
    for (const k of ['dem', 'piso', 'pint']) expect(start('limp') > end(k)).toBe(true);
  });

  it('el sellado de mesada (rubro 94) es un trabajo, no un gasto de todo el plazo', () => {
    const cocina = [
      { id: 'mesa', rubro: '31 AMOBLAMIENTO', name: 'Mesada de granito o cuarzo' },
      { id: 'sell', rubro: '94 SELLADORES Y JUNTAS', name: 'Sellado de mesada, bacha y revestimiento' },
      { id: 'limp', rubro: '90 AUXILIARES', name: 'Limpieza final de obra' },
    ];
    expect(planNode(cocina[1])).toBe('94');
    const deps = buildAutoPlan(cocina, id);
    const has = (a: string, b: string) => deps.some(d => d.fromTaskId === a && d.toTaskId === b);
    expect(has('mesa', 'sell')).toBe(true);
    expect(has('sell', 'limp')).toBe(true);
  });

  it('frente: relevamiento, aviso de obra y medio de acceso van antes del picado', () => {
    const frente = [
      { id: 'aviso', rubro: '02 TRABAJOS PRELIMINARES', name: 'Aviso de obra y permiso de andamio' },
      { id: 'rel', rubro: '02 TRABAJOS PRELIMINARES', name: 'Relevamiento e informe técnico' },
      { id: 'prot', rubro: '02 TRABAJOS PRELIMINARES', name: 'Protección peatonal y bandeja' },
      { id: 'sill', rubro: '02 TRABAJOS PRELIMINARES', name: 'Trabajos con silleta y anclajes' },
      { id: 'pic', rubro: '01 DEMOLICIONES', name: 'Picado de revoque flojo' },
      { id: 'obr', rubro: '02 TRABAJOS PRELIMINARES', name: 'Obrador y cartel de obra' },
    ];
    for (const k of [0, 1, 2, 3]) expect(planNode(frente[k])).toBe(PREVIOS_NODE);
    expect(planNode(frente[5])).not.toBe(PREVIOS_NODE);
    const deps = buildAutoPlan(frente, id);
    const sched = computeSchedule(
      frente.map(c => ({ id: c.id, quantity: 1, dailyYield: 1, crewSize: 1 })), deps, '2026-12-31', [1, 2, 3, 4, 5], [],
    );
    for (const k of ['aviso', 'rel', 'prot', 'sill']) expect(sched.get('pic')!.start > sched.get(k)!.end).toBe(true);
  });

  it('ampliación: relleno después de fundar, capa aisladora antes del muro, film antes del contrapiso', () => {
    const items = [
      { id: 'exc', rubro: '03 MOVIMIENTO DE SUELOS', name: 'Excavación para zapatas' },
      { id: 'rel', rubro: '03 MOVIMIENTO DE SUELOS', name: 'Relleno y compactación interior' },
      { id: 'zap', rubro: '04 FUNDACIONES', name: 'Zapatas aisladas de H°A°' },
      { id: 'capa', rubro: '07 AISLACIONES EN MUROS', name: 'Capa aisladora horizontal doble' },
      { id: 'film', rubro: '07 AISLACIONES EN MUROS', name: 'Aislación hidrófuga bajo contrapiso' },
      { id: 'col', rubro: '05 ESTRUCTURAS RESISTENTES', name: 'Columnas de H°A°' },
      { id: 'muro', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Muro de ladrillo' },
      { id: 'rev', rubro: '08 REVOQUES', name: 'Revoque grueso' },
      { id: 'cpi', rubro: '09 CONTRAPISOS', name: 'Contrapiso de cascote sobre terreno' },
    ];
    const deps = buildAutoPlan(items, id);
    const sched = computeSchedule(items.map(c => ({ id: c.id, quantity: 1, dailyYield: 1, crewSize: 1 })), deps, '2026-11-02', [1, 2, 3, 4, 5], []);
    const s = (k: string) => sched.get(k)!;
    expect(s('rel').start > s('zap').end).toBe(true);
    expect(s('muro').start > s('capa').end).toBe(true);
    expect(s('film').start > s('rel').end).toBe(true);
    expect(s('cpi').start > s('film').end).toBe(true);
  });
});

describe('autoPlan · solapes y frentes (QA obra 5)', () => {
  let n = 0;
  const id = () => `d${n++}`;
  const P = '34 PINTURA';
  const pintura = [
    { id: 'lija', rubro: P, name: 'Lijado y limpieza de paredes', days: 5 },
    { id: 'fis', rubro: P, name: 'Tratamiento de fisuras', days: 1 },
    { id: 'fij', rubro: P, name: 'Fijador sellador', days: 6 },
    { id: 'lat', rubro: P, name: 'Látex interior en paredes', days: 14 },
  ];

  it('dentro de pintura, la siguiente arranca con la anterior avanzada y termina después', () => {
    const deps = buildAutoPlan(pintura, id);
    const between = (a: string, b: string) => deps.filter(d => d.fromTaskId === a && d.toTaskId === b);
    expect(between('lija', 'fis').map(d => [d.type, d.lag])).toEqual([[LinkType.SS, 2], [LinkType.FF, 1]]);
    // Una tarea de 1 día no se solapa: la siguiente espera a que termine.
    expect(between('fis', 'fij').map(d => d.type)).toEqual([LinkType.FS]);
    expect(between('fij', 'lat').map(d => [d.type, d.lag])).toEqual([[LinkType.SS, 3], [LinkType.FF, 1]]);
  });

  it('sin solape, todo en serie como antes', () => {
    const deps = buildAutoPlan(pintura, id, { overlap: false });
    expect(deps.every(d => d.type === LinkType.FS)).toBe(true);
  });

  it('las bocas eléctricas arrancan con la primera cara del tabique', () => {
    const deps = buildAutoPlan([
      { id: 'pared', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Pared divisoria Estándar (Durlock)', days: 15 },
      { id: 'ref', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Refuerzos para colgar', days: 1 },
      { id: 'bocas', rubro: '26 INSTALACIÓN ELÉCTRICA', name: 'Bocas eléctricas en tabique', days: 3 },
    ], id);
    const toBocas = deps.filter(d => d.toTaskId === 'bocas');
    expect(toBocas).toHaveLength(1);
    expect(toBocas[0]).toMatchObject({ fromTaskId: 'pared', type: LinkType.SS, lag: 7 });
  });

  it('el solape acorta la pintura de QA · 5', () => {
    const items = pintura.map(p => ({ id: p.id, quantity: p.days, manualDuration: p.days, dailyYield: 1, crewSize: 1 }));
    const end = (deps: ReturnType<typeof buildAutoPlan>) => {
      const s = computeSchedule(items, deps, '2027-01-20', [1, 2, 3, 4, 5], []);
      return [...s.values()].reduce((m, r) => (r.end > m ? r.end : m), '');
    };
    const solapado = end(buildAutoPlan(pintura, id));
    const serie = end(buildAutoPlan(pintura, id, { overlap: false }));
    expect(solapado < serie, `${solapado} contra ${serie}`).toBe(true);
  });

  it('sugiere más frentes en tareas largas de rubros por sectores, con tope de 3', () => {
    const s = suggestCrews([
      { id: 'lat', rubro: P, name: 'Pintura látex', quantity: 334.8, dailyYield: 20 },
      { id: 'cie', rubro: '13 CIELORRASOS', name: 'Tradicional Estándar 9,5 mm (Durlock)', quantity: 120, dailyYield: 10.6 },
      { id: 'fis', rubro: P, name: 'Tratamiento de fisuras', quantity: 10, dailyYield: 25 },
      { id: 'hor', rubro: '05 ESTRUCTURAS RESISTENTES', name: 'Losa maciza', quantity: 100, dailyYield: 5 },
      { id: 'man', rubro: P, name: 'Látex', quantity: 350, dailyYield: 25, manualDuration: 4 },
    ]);
    expect(s.map(x => [x.id, x.days, x.suggestedCrews, x.suggestedDays])).toEqual([
      ['lat', 17, 3, 6],
      ['cie', 12, 3, 4],
    ]);
  });
});

describe('autoPlan · obras exteriores sin edificio (QA obra 6)', () => {
  let n = 0;
  const id = () => `x${n++}`;
  const items = [
    { id: 'dem', rubro: '01 DEMOLICIONES', name: 'Demolición de vereda existente' },
    { id: 'rep', rubro: '02 TRABAJOS PRELIMINARES', name: 'Replanteo y nivelación' },
    { id: 'col', rubro: '05 ESTRUCTURAS RESISTENTES', name: 'Columnas de H°A°' },
    { id: 'mur', rubro: '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', name: 'Muro de ladrillo cerámico hueco' },
    { id: 'ver', rubro: '35 OBRAS EXTERIORES', name: 'Vereda de hormigón con baldosa' },
  ];

  it('la vereda arranca después de la demolición y los preliminares, sin esperar al muro', () => {
    const into = buildAutoPlan(items, id).filter(d => d.toTaskId === 'ver').map(d => d.fromTaskId).sort();
    expect(into).toEqual(['dem', 'rep']);
  });

  it('en una casa (con pisos) las obras exteriores siguen esperando a la estructura y los muros', () => {
    const casa = [...items, { id: 'pis', rubro: '11 PISOS', name: 'Porcelanato' }];
    const into = buildAutoPlan(casa, id).filter(d => d.toTaskId === 'ver').map(d => d.fromTaskId).sort();
    expect(into).toEqual(['col', 'mur']);
  });
});

describe('autoPlan en el cambio de piso de un living (QA obra P1)', () => {
  const p1 = [
    { id: 'mue', rubro: '02 TRABAJOS PRELIMINARES', name: 'Retiro y reubicación de muebles', days: 1 },
    { id: 'pro', rubro: '02 TRABAJOS PRELIMINARES', name: 'Protección de locales lindantes', days: 1 },
    { id: 'rzo', rubro: '01 DEMOLICIONES', name: 'Retiro de zócalos', days: 1 },
    { id: 'ppi', rubro: '01 DEMOLICIONES', name: 'Picado de piso existente', days: 2 },
    { id: 'pco', rubro: '01 DEMOLICIONES', name: 'Picado de contrapiso', days: 3 },
    { id: 'esc', rubro: '01 DEMOLICIONES', name: 'Retiro de escombros', days: 1 },
    { id: 'con', rubro: '09 CONTRAPISOS', name: 'Contrapiso de cascote', days: 2 },
    { id: 'car', rubro: '10 CARPETAS', name: 'Carpeta de nivelación', days: 1 },
    { id: 'pis', rubro: '11 PISOS', name: 'Colocación de piso cerámico o porcelanato', days: 2 },
    { id: 'umb', rubro: '11 PISOS', name: 'Umbrales o perfiles de transición', days: 1 },
    { id: 'zoc', rubro: '12 ZOCALOS', name: 'Colocación de zócalos', days: 1 },
    { id: 'pue', rubro: '18 CARPINTERÍA DE MADERA', name: 'Rebaje y ajuste de puertas', days: 1 },
    { id: 'lim', rubro: '90 AUXILIARES', name: 'Limpieza final de obra', days: 1 },
  ];

  it('sigue el orden de obra: vaciar y proteger, demoler, contrapiso, carpeta, piso, puertas y limpieza', () => {
    const deps = buildAutoPlan(p1, id);
    const s = computeSchedule(p1.map(i => ({ id: i.id, quantity: i.days, dailyYield: 1, crewSize: 1 })), deps, '2026-12-21', [1, 2, 3, 4, 5], []);
    const start = (x: string) => s.get(x)!.start;
    const end = (x: string) => s.get(x)!.end;
    expect(planNode(p1[0])).toBe(PREVIOS_NODE);
    expect(start('mue')).toBe('2026-12-21');
    expect(end('pro') < start('rzo')).toBe(true);
    expect(end('esc') < start('con')).toBe(true);
    expect(end('con') < start('car')).toBe(true);
    expect(end('car') < start('pis')).toBe(true);
    expect(end('umb') < start('pue')).toBe(true);
    for (const x of p1.filter(i => i.id !== 'lim')) expect(end(x.id) < start('lim')).toBe(true);
  });
});
