import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, limit } = vi.hoisted(() => ({ rpc: vi.fn(), limit: vi.fn() }));
vi.mock('../supabaseClient', () => ({
  supabase: { rpc, from: () => ({ select: () => ({ eq: () => ({ limit }) }) }) },
}));

import { authService, orgSlug } from '../authSupabaseService';
import { createNonce } from '../googleIdentity';

beforeEach(() => { rpc.mockReset(); limit.mockReset(); });

describe('alta de la empresa', () => {
  it('arma el identificador sin tildes ni signos', () => {
    expect(orgSlug('  Construcción & Ñandú S.A. ')).toBe('construccion-nandu-s-a');
  });

  it('si el identificador ya existe, reintenta una vez con sufijo y conserva el nombre', async () => {
    rpc.mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate' } }).mockResolvedValueOnce({ error: null });
    await authService.bootstrapNewUser('u', 'a@b.co', 'Ana', 'Estudio Sur');
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1][1].org_name).toBe('Estudio Sur');
    expect(rpc.mock.calls[1][1].org_slug).toMatch(/^estudio-sur-[0-9a-f]{8}$/);
  });

  it('otros errores no se reintentan', async () => {
    rpc.mockResolvedValue({ error: { code: '42501', message: 'denegado' } });
    await expect(authService.bootstrapNewUser('u', 'a@b.co', '', 'X')).rejects.toThrow('denegado');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('un fallo de la consulta no se toma como «sin empresa»', async () => {
    limit.mockResolvedValue({ data: null, error: { message: 'sin red' } });
    await expect(authService.hasOrganization('u')).rejects.toThrow('sin red');
  });
});

describe('nonce de Google', () => {
  it('el hash es el SHA-256 en hexadecimal del valor original y cambia en cada intento', async () => {
    const { createHash } = await import('node:crypto');
    const [a, b] = [await createNonce(), await createNonce()];
    expect(a.hashed).toBe(createHash('sha256').update(a.raw).digest('hex'));
    expect(a.raw).not.toBe(b.raw);
  });
});
