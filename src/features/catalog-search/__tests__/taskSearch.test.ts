import { describe, it, expect } from 'vitest';
import { searchTasks } from '../taskSearch';
import { REPEATED_TASKS, withoutRepeated } from '../../quickBudget/taskFamilies';

const T = (code: string, name: string, category: string, description = '') => ({ code, name, category, description });
const CATALOGO = [
  T('OF-CUB-010', 'Chapa prepintada trapezoidal o sinusoidal', '16 CUBIERTAS', 'Chapa atornillada a la estructura.'),
  T('OF-CUB-104', 'Teja cerámica', '16 CUBIERTAS'),
  T('OF-CUB-108', 'Cumbrera de teja', '16 CUBIERTAS', 'Cumbreras de teja tomadas con mezcla.'),
  T('OF-DEM-007', 'Picado de piso existente', '01 DEMOLICIONES', 'Levantar el piso viejo.'),
  T('OF-DEM-013', 'Retiro de escombros', '01 DEMOLICIONES', 'Embolsar, bajar y llevar el escombro en volquete.'),
  T('OF-ELE-004', 'Tablero seccional', '26 INSTALACIÓN ELÉCTRICA', 'Gabinete con disyuntor y térmicas.'),
  T('OF-ELE-005', 'Bocas de tomacorriente', '26 INSTALACIÓN ELÉCTRICA', 'Caja, caño, cable y tomacorriente en cada punto.'),
  T('OF-EST-001', 'Columnas de H°A°', '05 ESTRUCTURAS RESISTENTES'),
  T('OF-EST-201', 'Tabique de H°A° de 15 cm', '05 ESTRUCTURAS RESISTENTES', 'Tabique de hormigón armado encofrado a dos caras.'),
  T('OF-FUN-201', 'Submuración de muro medianero en hormigón armado', '04 FUNDACIONES'),
  T('OF-MAM-002', 'Muro de ladrillo cerámico hueco 18', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS'),
  T('OF-MAM-105', 'Muro de ladrillo cerámico hueco 12', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS'),
  T('OF-MAM-206', 'Muro de ladrillo HCCA de 15', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Pared de hormigón celular de 15 cm.'),
  T('OF-RVE-101', 'Revestimiento cerámico (provisión y colocación)', '14 REVESTIMIENTOS'),
  T('OF-PIN-009', 'Látex interior en paredes', '34 PINTURA'),
  T('OF-DEM-208', 'Retiro de inodoro, bidet y lavatorio', '01 DEMOLICIONES', 'Sacar los tres artefactos. No incluye bañera ni retiro de cañerías.'),
  T('OF-CUB-201', 'Reparación puntual de membrana', '16 CUBIERTAS'),
  T('OF-CUB-210', 'Techo de galería de madera completo', '16 CUBIERTAS'),
  T('OF-PIN-207', 'Protección antigrafiti', '34 PINTURA'),
  T('OF-SAN-206', 'Cámara interceptora de grasa', '23 INSTALACIÓN SANITARIA'),
  T('OF-SAN-210', 'Inodoro y barrales accesibles', '23 INSTALACIÓN SANITARIA', 'Barral fijo y barral rebatible para baño accesible.'),
  T('OF-INC-201', 'Rociadores automáticos', '24 INSTALACIÓN CONTRA INCENDIO'),
  T('OF-ELE-211', 'Cargador de vehículo eléctrico', '26 INSTALACIÓN ELÉCTRICA'),
  T('OF-PRE-203', 'Casilla o contenedor obrador en alquiler', '02 TRABAJOS PRELIMINARES'),
  T('OF-CMA-203', 'Puerta plegadiza', '18 CARPINTERÍA DE MADERA'),
  T('OF-EQU-206', 'Lockers metálicos', '30 EQUIPAMIENTO'),
];
const codes = (q: string) => searchTasks(CATALOGO, q).map(t => t.code);

describe('buscador de tareas', () => {
  it('sin texto devuelve la lista igual', () => {
    expect(searchTasks(CATALOGO, '  ')).toEqual(CATALOGO);
  });

  it('acepta palabras sueltas en cualquier orden', () => {
    expect(codes('muro hueco 18')).toEqual(['OF-MAM-002']);
    expect(codes('18 hueco muro')).toEqual(['OF-MAM-002']);
  });

  it('entiende los nombres de obra', () => {
    expect(codes('pared de ladrillo')).toEqual(expect.arrayContaining(['OF-MAM-002', 'OF-MAM-105', 'OF-MAM-206']));
    expect(codes('azulejo')).toEqual(['OF-RVE-101']);
    expect(codes('enchufe')).toEqual(['OF-ELE-005']);
    expect(codes('disyuntor')[0]).toBe('OF-ELE-004');
    expect(codes('llave térmica')[0]).toBe('OF-ELE-004');
    expect(codes('techo de chapa')).toEqual(['OF-CUB-010']);
    expect(codes('retak')).toEqual(['OF-MAM-206']);
    expect(codes('pintar paredes')).toEqual(['OF-PIN-009']);
    expect(codes('sacar escombros')).toEqual(['OF-DEM-013']);
    expect(codes('picar piso')).toEqual(['OF-DEM-007']);
  });

  it('H°A°, H.A. y HA son hormigón armado', () => {
    for (const q of ['tabique H°A°', 'tabique H.A.', 'tabique ha', 'tabique hormigon armado']) expect(codes(q)[0]).toBe('OF-EST-201');
    expect(codes('columna h°a°')).toEqual(['OF-EST-001']);
  });

  it('un número no encuentra otro que lo contiene', () => {
    expect(codes('muro 1')).toEqual([]);
    expect(codes('muro 12')).toEqual(['OF-MAM-105']);
  });

  it('entiende los pedidos de una refacción', () => {
    expect(codes('goteras')).toEqual(['OF-CUB-201']);
    expect(codes('techo quincho')).toEqual(['OF-CUB-210']);
    expect(codes('grafiti')).toEqual(['OF-PIN-207']);
    expect(codes('sacar inodoro')).toEqual(['OF-DEM-208']);
  });

  it('entiende los pedidos de instalaciones', () => {
    expect(codes('grasera')).toEqual(['OF-SAN-206']);
    expect(codes('baño discapacitados')).toEqual(['OF-SAN-210']);
    expect(codes('sprinkler')).toEqual(['OF-INC-201']);
    expect(codes('cargador auto')).toEqual(['OF-ELE-211']);
  });

  it('entiende los pedidos de locales y edificios', () => {
    expect(codes('container obra')).toEqual(['OF-PRE-203']);
    expect(codes('puerta plegable')).toEqual(['OF-CMA-203']);
    expect(codes('guardarropa')).toEqual(['OF-EQU-206']);
  });

  it('lo que la tarea dice que no incluye no cuenta como coincidencia', () => {
    expect(codes('bañera')).toEqual([]);
  });

  it('busca por código y no inventa resultados', () => {
    expect(codes('of-est-201')).toEqual(['OF-EST-201']);
    expect(codes('ascensor')).toEqual([]);
    expect(codes('muro ascensor')).toEqual([]);
  });
});

describe('tareas repetidas', () => {
  it('oculta la repetida solo si está su equivalente', () => {
    const a = T('OF-MAM-001', 'Muro de ladrillo cerámico hueco', '06'), b = T('OF-MAM-002', 'Muro de ladrillo cerámico hueco 18', '06');
    expect(withoutRepeated([a, b])).toEqual([b]);
    expect(withoutRepeated([a])).toEqual([a]);
  });

  it('ninguna equivalente está a su vez oculta', () => {
    expect(Object.values(REPEATED_TASKS).filter(c => c in REPEATED_TASKS)).toEqual([]);
  });
});
