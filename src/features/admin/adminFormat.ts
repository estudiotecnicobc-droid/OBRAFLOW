const TZ = 'America/Argentina/Buenos_Aires';

export const fmtFecha = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleDateString('es-AR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export const fmtFechaHora = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleString('es-AR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

/** «hoy», «hace 3 días», «hace 2 meses»… */
export function haceCuanto(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return 'nunca';
  const dias = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 30) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? 'hace 1 mes' : `hace ${meses} meses`;
  const anios = Math.floor(meses / 12);
  return anios === 1 ? 'hace 1 año' : `hace ${anios} años`;
}

export const pct = (parte: number, total: number): string =>
  total > 0 ? `${Math.round((parte / total) * 100)} %` : '—';

export type EstadoSuscripcion = { label: string; tone: 'ok' | 'warn' | 'bad' | 'muted' };

export function estadoSuscripcion(status: string | null, trialEndsAt: string | null, trialVencido: boolean): EstadoSuscripcion {
  if (!status) return { label: 'Sin suscripción', tone: 'muted' };
  if (status === 'active') return { label: 'Paga', tone: 'ok' };
  if (status === 'trialing') {
    return trialVencido
      ? { label: 'Prueba vencida', tone: 'warn' }
      : { label: `En prueba hasta ${fmtFecha(trialEndsAt)}`, tone: 'ok' };
  }
  if (status === 'canceled') return { label: 'Cancelada', tone: 'bad' };
  if (status === 'past_due') return { label: 'Pago pendiente', tone: 'bad' };
  return { label: status, tone: 'muted' };
}

export const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
