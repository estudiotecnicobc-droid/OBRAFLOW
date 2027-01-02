import { expect, it, vi } from 'vitest';

vi.mock('../../../services/supabaseClient', () => ({ supabase: {} }));
import { mfaStateFrom } from './mfaService';

it('pide el código solo si hay un factor activo y la sesión no lo usó', () => {
  expect(mfaStateFrom(0, 'aal1')).toBe('sin_activar');
  expect(mfaStateFrom(1, 'aal1')).toBe('codigo');
  expect(mfaStateFrom(1, null)).toBe('codigo');
  expect(mfaStateFrom(2, 'aal2')).toBe('abierto');
});
