import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabaseClient', () => ({ supabase: {} }));

import { isValidInviteEmail, normalizeInviteEmail } from '../invitationsService';

describe('email de invitación', () => {
  it('normaliza a minúsculas y sin espacios', () => {
    expect(normalizeInviteEmail('  Juan.Perez@Empresa.COM ')).toBe('juan.perez@empresa.com');
  });

  it('acepta emails con la forma que exige la base', () => {
    expect(isValidInviteEmail('a@b.co')).toBe(true);
    expect(isValidInviteEmail(' obra@constructora.com.ar ')).toBe(true);
  });

  it('rechaza lo que la base rechazaría', () => {
    for (const e of ['', 'sin-arroba', 'a@b', '@b.com', 'a b@c.com', 'a@b .com']) {
      expect(isValidInviteEmail(e)).toBe(false);
    }
  });
});
