import { describe, expect, it } from 'vitest';
import { clientActions, profileOf, questionsFor, scoreOf } from './quiz';
import { contactEnabled, isValidContact, utmFrom } from './api';

const pro = (v: number, p: number, t: number, g: number, x: number, rol = 0) => ({ rol, v, p, t, g, x });

describe('perfil del test', () => {
  it('cada área puede ganar', () => {
    expect(profileOf(pro(0, 1, 2, 3, 0))).toBe('v');
    expect(profileOf(pro(3, 0, 3, 3, 1))).toBe('p');
    expect(profileOf(pro(3, 3, 0, 3, 2))).toBe('t');
    expect(profileOf(pro(3, 3, 3, 0, 3))).toBe('g');
  });
  it('en empate gana el problema elegido', () => {
    expect(scoreOf(pro(0, 3, 2, 3, 2)).top).toBe('t');
  });
  it('con poco para corregir, trabaja ordenado', () => {
    expect(profileOf(pro(3, 3, 3, 3, 0))).toBe('ok');
    expect(profileOf(pro(3, 2, 2, 3, 0))).toBe('ok');
  });
  it('todas las combinaciones dan un perfil', () => {
    for (let n = 0; n < 1024; n++) {
      const d = [0, 1, 2, 3, 4].map(k => (n >> (2 * k)) & 3);
      expect(['v', 'p', 't', 'g', 'ok']).toContain(profileOf(pro(d[0], d[1], d[2], d[3], d[4])));
    }
  });
  it('quien encarga la obra tiene otro recorrido y entre 2 y 3 pedidos', () => {
    expect(questionsFor({ rol: 3 })).toHaveLength(4);
    expect(questionsFor({ rol: 1 })).toHaveLength(6);
    for (let e = 0; e < 3; e++) for (let d = 0; d < 4; d++) for (let a = 0; a < 3; a++) {
      const n = clientActions({ rol: 3, e, d, a }).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(3);
    }
  });
});

describe('datos del test', () => {
  it('acepta mail o teléfono', () => {
    for (const ok of ['a@b.com', ' a@b.com ', '11 5555-0100', '+54 9 (11) 5555-0100']) expect(isValidContact(ok)).toBe(true);
    for (const bad of ['', 'hola', 'a@b', '12345', '@obra', '1155550100x']) expect(isValidContact(bad)).toBe(false);
  });
  it('toma solo los utm conocidos y los recorta', () => {
    expect(utmFrom(`?utm_source=instagram&utm_term=x&fbclid=1&utm_content=${'a'.repeat(200)}`)).toEqual({ source: 'instagram', content: 'a'.repeat(80) });
  });
  it('el contacto está apagado en producción', () => {
    expect(contactEnabled('obraflow.net')).toBe(false);
    expect(contactEnabled('www.obraflow.net')).toBe(false);
    expect(contactEnabled('obraflowapp-git-x.vercel.app')).toBe(true);
  });
});
