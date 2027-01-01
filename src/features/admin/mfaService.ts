import { supabase } from '../../../services/supabaseClient';

export interface MfaFactor { id: string; name: string; createdAt: string }
/** abierto: el panel responde. codigo: falta ingresar el código. sin_activar: la cuenta no tiene segundo factor. */
export type MfaState = 'abierto' | 'codigo' | 'sin_activar';
export interface MfaEnrollment { factorId: string; qr: string; secret: string; uri: string }

const MENSAJES: Record<string, string> = {
  mfa_verification_failed: 'El código no es correcto o ya venció. Probá con el que muestra ahora la aplicación.',
  mfa_challenge_expired: 'El código venció. Probá con el que muestra ahora la aplicación.',
  mfa_totp_enroll_not_enabled: 'El segundo factor está apagado en Supabase (Authentication › Multi-Factor).',
  mfa_totp_verify_not_enabled: 'El segundo factor está apagado en Supabase (Authentication › Multi-Factor).',
  over_request_rate_limit: 'Demasiados intentos. Esperá un momento y probá de nuevo.',
  insufficient_aal: 'Ingresá primero el código de tu segundo factor actual.',
};
const fail = (error: { code?: string; message: string }): never => {
  throw new Error(MENSAJES[error.code ?? ''] ?? 'No se pudo completar. Revisá tu conexión y probá de nuevo.');
};

export const mfaStateFrom = (verifiedFactors: number, level: string | null): MfaState =>
  verifiedFactors === 0 ? 'sin_activar' : level === 'aal2' ? 'abierto' : 'codigo';

export const mfaService = {
  async listFactors(): Promise<MfaFactor[]> {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) fail(error);
    return (data?.totp ?? []).map(f => ({ id: f.id, name: f.friendly_name || 'Aplicación de códigos', createdAt: f.created_at }));
  },

  async state(): Promise<MfaState> {
    const factors = await mfaService.listFactors();
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) fail(error);
    return mfaStateFrom(factors.length, data?.currentLevel ?? null);
  },

  async enroll(name: string): Promise<MfaEnrollment> {
    // Un intento anterior sin terminar ocupa el nombre: se descarta.
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of list?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: name, issuer: 'ObraFlow' });
    if (error) return fail(error);
    return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri };
  },

  async verify(factorId: string, code: string): Promise<void> {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) fail(error);
  },

  /** Prueba el código contra cada factor activo (puede haber más de un teléfono). */
  async verifyAny(code: string): Promise<void> {
    let last: unknown = new Error('La cuenta no tiene segundo factor.');
    for (const f of await mfaService.listFactors()) {
      try { await mfaService.verify(f.id, code); return; } catch (e) { last = e; }
    }
    throw last;
  },

  async remove(factorId: string): Promise<void> {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) fail(error);
    await supabase.auth.refreshSession();
  },
};
