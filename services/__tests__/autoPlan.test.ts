import { describe, it, expect } from 'vitest';
import { buildAutoPlan, planNode, planOrderFor, isLoadBearing, PREVIOS_NODE, FINAL_NODE } from '../autoPlan';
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
