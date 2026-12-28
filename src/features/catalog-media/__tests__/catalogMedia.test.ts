import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { ficha3dImage, fichaImage, findFicha, rubroFicha, rubroNumber, type Ficha } from '../catalogMedia';
import fichas from '../fichas.json';

const f = (name: string, category: string) => findFicha({ name, category })?.slug ?? null;

describe('catalogMedia', () => {
  it('carga las 59 fichas', () => { expect(fichas).toHaveLength(59); });

  it('las imágenes de cada ficha existen, y veinticinco tienen vista 3D', () => {
    const con3d = (fichas as Ficha[]).filter(x => ficha3dImage(x));
    expect(con3d).toHaveLength(25);
    for (const x of fichas as Ficha[]) expect(existsSync(`public${fichaImage(x)}`)).toBe(true);
    for (const x of con3d) expect(existsSync(`public${ficha3dImage(x)}`)).toBe(true);
  });

  it('el muro portante tiene ficha propia y no toma la del ladrillo hueco', () => {
    const rubro = '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS';
    expect(f('Muro de ladrillo cerámico portante 18', rubro)).toBe('mam-por');
    expect(f('Muro de ladrillo cerámico portante 12', rubro)).toBeNull();
    expect(f('Revestimiento autoportante de placa de yeso con lana de vidrio', rubro)).toBeNull();
    expect(f('Mortero hidrófugo bajo carpeta', '10 CARPETAS')).toBeNull();
  });

  it('toma el número de rubro aunque varíe el acento', () => {
    expect(rubroNumber('06 MAMPOSTERIA, Y OTROS CERRAMIENTOS')).toBe('06');
    expect(rubroNumber('06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBe('06');
    expect(rubroNumber('INSTALACIONES')).toBeNull();
  });

  it('asigna fichas de construcción en seco', () => {
    expect(f('Pared divisoria Estándar (placa 12,5, montantes c/0,40) (Durlock)', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBe('cs-tab-70-1x12');
    expect(f('Cielorraso suspendido de placa de yeso', '13 CIELORRASOS')).toBe('cs-cie-jt-12');
    expect(f('Revoque Seco (placa pegada) (Durlock)', '14 REVESTIMIENTOS')).toBe('cs-rev-om-12');
    expect(f('Revestimiento de placa de yeso sobre muro', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBe('cs-rev-om-12');
  });

  it('asigna fichas de obra húmeda e instalaciones', () => {
    expect(f('Muro de ladrillo cerámico hueco 18', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBe('mam-hue12');
    expect(f('Revoque grueso y fino interior', '08 REVOQUES')).toBe('rev-int');
    expect(f('Revoque exterior completo', '08 REVOQUES')).toBe('rev-ext');
    expect(f('Colocación de inodoro', '23 INSTALACIÓN SANITARIA')).toBe('san-ino');
    expect(f('Pintura látex interior', '34 PINTURA')).toBe('pin-lat');
  });

  it('distingue base aislada, viga de fundación, losa con telgopor y muro de 30', () => {
    expect(f('Zapatas aisladas de H°A°', '04 FUNDACIONES')).toBe('ha-bas');
    expect(f('Zapata corrida de hormigón armado', '04 FUNDACIONES')).toBe('ha-zap');
    expect(f('Vigas de fundación de H°A°', '04 FUNDACIONES')).toBe('mam-por18');
    expect(f('Losa de viguetas y bloques de poliestireno', '05 ESTRUCTURAS RESISTENTES')).toBe('ha-eps');
    expect(f('Losa de viguetas pretensadas y ladrillo', '05 ESTRUCTURAS RESISTENTES')).toBe('ha-los');
    expect(f('Muro de ladrillo común de 30', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBe('mam-com30');
    expect(f('Muro de ladrillo común de 15', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBe('mam-com15');
  });

  it('asigna fichas a las tareas de madera', () => {
    expect(f('Estructura de wood frame para muros', '05 ESTRUCTURAS RESISTENTES')).toBe('wf-pan');
    expect(f('Entrepiso de madera', '05 ESTRUCTURAS RESISTENTES')).toBe('wf-ent');
    expect(f('Entrepiso seco en steel frame', '05 ESTRUCTURAS RESISTENTES')).toBeNull();
  });

  it('no inventa ficha si no hay coincidencia', () => {
    expect(f('Limpieza final de obra', '02 TRABAJOS PRELIMINARES')).toBeNull();
    expect(f('Pintura látex interior', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBeNull();
    expect(f('Losa alveolar pretensada', '05 ESTRUCTURAS RESISTENTES')).toBeNull();
    expect(f('Encamisado de columnas', '05 ESTRUCTURAS RESISTENTES')).toBeNull();
    expect(f('Demolición de tabique de placa de yeso', '01 DEMOLICIONES')).toBeNull();
    expect(f('Membrana de PVC o TPO', '16 CUBIERTAS')).toBeNull();
    expect(f('Contrapiso de arcilla expandida', '09 CONTRAPISOS')).toBeNull();
    expect(f('Detector de gas y monóxido', '25 INSTALACIÓN DE GAS')).toBeNull();
    expect(f('Captación de agua de lluvia', '23 INSTALACIÓN SANITARIA')).toBeNull();
    expect(f('Puerta corrediza tipo granero', '18 CARPINTERÍA DE MADERA')).toBeNull();
    expect(f('Tabique de ladrillo común de canto (panderete)', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS')).toBeNull();
  });

  it('tiene imagen representativa por rubro', () => {
    expect(rubroFicha('13 CIELORRASOS')?.slug).toBe('cs-cie-jt-12');
    expect(rubroFicha('02 TRABAJOS PRELIMINARES')).toBeNull();
  });
});
