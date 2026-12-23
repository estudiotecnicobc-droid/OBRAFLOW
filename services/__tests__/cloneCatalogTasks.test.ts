import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabaseClient', () => ({ supabase: { rpc: vi.fn() } }));

import { cloneCatalogTasks, type CloneRpc } from '../cloneCatalogTasks';

const tick = () => new Promise(r => setTimeout(r, 0));

/**
 * Base simulada con las mismas restricciones únicas que producción: un solo catálogo privado por
 * empresa y un recurso por (catálogo, código). Si dos copias crean lo mismo a la vez, una falla.
 */
function fakeDb(recursos: Record<string, string[]>) {
  let catalogo: 'no' | 'creando' | 'si' = 'no';
  const enCurso = new Set<string>();
  const creados = new Set<string>();
  const copiadas = new Set<string>();
  const rpc: CloneRpc = async id => {
    await tick();
    if (catalogo === 'creando') return { error: { message: 'duplicate key catalogs_org_name_uidx' } };
    if (catalogo === 'no') { catalogo = 'creando'; await tick(); catalogo = 'si'; }
    for (const r of recursos[id] ?? []) {
      if (creados.has(r)) continue;
      if (enCurso.has(r)) return { error: { message: 'duplicate key resources_catalog_code_unique' } };
      enCurso.add(r); await tick(); enCurso.delete(r); creados.add(r);
    }
    copiadas.add(id);
    return { error: null };
  };
  return { rpc, copiadas };
}

// Las 13 tareas de «Cambio de piso de un ambiente»: casi todas comparten el Ayudante.
const P1: Record<string, string[]> = {
  muebles: ['AY'], proteccion: ['AY', 'POL', 'CIN'], retiroZocalos: ['AY'], picadoPiso: ['OF', 'AY', 'BOL'],
  picadoContrapiso: ['OF', 'AY', 'BOL'], escombros: ['AY', 'VOL'], contrapiso: ['OF', 'AY', 'CEM', 'CAL', 'ARG', 'CAS'],
  carpeta: ['OF', 'AY', 'CEM', 'ARG', 'HID'], piso: ['OF', 'AY', 'ADC', 'PAS'], zocalos: ['OF', 'AY', 'ZOC', 'ADC'],
  umbrales: ['OF', 'AY', 'PER', 'FIJ'], puertas: ['OF', 'LIJ'], limpieza: ['AY', 'BOL'],
};

describe('cloneCatalogTasks', () => {
  it('la copia en paralelo sin reintento pierde tareas (lo que pasó en la QA obra P1)', async () => {
    const { rpc } = fakeDb(P1);
    const ids = Object.keys(P1);
    const fallidas: string[] = [];
    for (let i = 0; i < ids.length; i += 6) {
      await Promise.all(ids.slice(i, i + 6).map(async id => { if ((await rpc(id, 'org')).error) fallidas.push(id); }));
    }
    expect(fallidas.length).toBeGreaterThan(0);
  });

  it('copia todas las APU de la plantilla aunque compartan recursos', async () => {
    const { rpc, copiadas } = fakeDb(P1);
    const fallidas = await cloneCatalogTasks(Object.keys(P1), 'org', undefined, rpc);
    expect([...fallidas]).toEqual([]);
    expect(copiadas.size).toBe(13);
  });

  it('avisa un intento por tarea y no repite ids', async () => {
    const { rpc } = fakeDb(P1);
    let intentos = 0;
    await cloneCatalogTasks(['piso', 'piso', 'zocalos'], 'org', () => intentos++, rpc);
    expect(intentos).toBe(2);
  });

  it('devuelve las que siguen fallando después del reintento', async () => {
    const rpc: CloneRpc = async id => ({ error: id === 'rota' ? { message: 'APU no encontrado' } : null });
    expect([...(await cloneCatalogTasks(['ok', 'rota'], 'org', undefined, rpc))]).toEqual(['rota']);
  });
});
