import { supabase } from '../../../services/supabaseClient';

/**
 * Medición de uso, registro de errores e informes de problemas (funciones log_* y report_problem de la base).
 * Mide solo en el sitio publicado; para probar en local: VITE_TRACK_DEV=true.
 * Los hechos sobre los datos (obras, ítems, precios) los registra la base con triggers, no este archivo.
 */
export type UsageEvent = 'activo' | 'pantalla' | 'reporte_exportado' | 'presupuesto_rapido' | 'origen';
export type PublicPage = 'inicio' | 'ingreso' | 'registro' | 'terminos' | 'privacidad';
type ErrorKind = 'error' | 'promesa' | 'pantalla';

const HOSTS = ['obraflow.net', 'www.obraflow.net'];
const ENABLED = typeof window !== 'undefined'
  && (HOSTS.includes(window.location.hostname) || import.meta.env.VITE_TRACK_DEV === 'true');
const VERSION = String(import.meta.env.VITE_VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7);
const CAMPAIGN_KEY = 'obraflow_origen';
const MAX_ERRORS_PER_LOAD = 10;

interface UsageContext { userId: string | null; organizationId: string | null; projectId: string | null; screen: string | null }
let ctx: UsageContext = { userId: null, organizationId: null, projectId: null, screen: null };
let lastError: string | null = null;
const sentErrors = new Set<string>();

export const setUsageContext = (next: UsageContext) => { ctx = next; };
export const getUsageContext = () => ctx;

/** Dispara y se olvida: nunca interrumpe ni avisa al usuario. */
const send = (fn: string, args: Record<string, unknown>) => {
  void supabase.rpc(fn, args).then(() => undefined, () => undefined);
};
const scope = () => ({ p_org: ctx.organizationId || null, p_project: ctx.projectId || null });

export function track(event: UsageEvent, props: Record<string, string> = {}): void {
  if (!ENABLED || !ctx.userId) return;
  send('log_event', { p_event: event, p_props: props, ...scope() });
}

/** Saca del texto de un error correos, credenciales y parámetros de direcciones. */
export const scrub = (text: string): string =>
  text
    .replace(/eyJ[\w-]+\.[\w-]+(\.[\w-]+)?/g, '[clave]')
    .replace(/[^\s@"'<>(]+@[^\s@"'<>)]+\.[a-z]{2,}/gi, '[correo]')
    .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/g, '$1');

// Avisos del navegador y de extensiones que no son fallas de ObraFlow.
const IGNORED = [/ResizeObserver loop/i, /^Script error\.?$/i, /extension:\/\//i];

export function logError(error: unknown, kind: ErrorKind): void {
  const isError = error instanceof Error;
  const message = scrub(isError ? `${error.name}: ${error.message}` : typeof error === 'string' ? error : 'Error sin detalle').slice(0, 500);
  const stack = isError && error.stack ? scrub(error.stack).slice(0, 2000) : null;
  if (IGNORED.some(r => r.test(message) || (stack && r.test(stack)))) return;
  lastError = message;
  if (!ENABLED || !ctx.userId || sentErrors.has(message) || sentErrors.size >= MAX_ERRORS_PER_LOAD) return;
  sentErrors.add(message);
  send('log_client_error', {
    p_message: message, p_kind: kind, p_stack: stack, p_screen: ctx.screen,
    p_browser: navigator.userAgent, p_version: VERSION, ...scope(),
  });
}

export function installErrorLogging(): void {
  window.addEventListener('error', e => { if (e.error || e.message) logError(e.error ?? e.message, 'error'); });
  window.addEventListener('unhandledrejection', e => logError(e.reason, 'promesa'));
}

export async function reportProblem(message: string): Promise<void> {
  const { error } = await supabase.rpc('report_problem', {
    p_message: message, p_screen: ctx.screen, p_browser: navigator.userAgent,
    p_viewport: `${window.innerWidth}x${window.innerHeight}`, p_version: VERSION, p_last_error: lastError, ...scope(),
  });
  if (error) {
    // 22023 y 54000: mensajes propios de la función, pensados para el usuario.
    throw new Error(['22023', '54000'].includes(error.code) ? error.message : 'No se pudo enviar. Probá de nuevo en un momento.');
  }
}

// ── Visitas al sitio público ────────────────────────────────────────────────

export interface Campaign { utm_source?: string; utm_medium?: string; utm_campaign?: string; ref?: string }

export function readCampaign(search: string, referrer: string, host: string): Campaign {
  const q = new URLSearchParams(search);
  const out: Campaign = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign'] as const) {
    const v = q.get(k)?.trim().toLowerCase();
    if (v) out[k] = v.slice(0, 60);
  }
  try {
    const h = new URL(referrer).hostname.replace(/^www\./, '');
    if (h && h !== host.replace(/^www\./, '')) out.ref = h.slice(0, 60);
  } catch { /* sin sitio de origen */ }
  return out;
}

/** Queda en la pestaña (sessionStorage) hasta el registro, para saber de qué campaña vino la cuenta. */
function campaign(): Campaign {
  try {
    const saved = sessionStorage.getItem(CAMPAIGN_KEY);
    if (saved) return JSON.parse(saved) as Campaign;
  } catch { /* sin almacenamiento */ }
  const c = readCampaign(window.location.search, document.referrer, window.location.hostname);
  try { if (Object.keys(c).length > 0) sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify(c)); } catch { /* sin almacenamiento */ }
  return c;
}

export function trackVisit(page: PublicPage): void {
  if (!ENABLED || navigator.webdriver) return;
  const c = campaign();
  send('log_visit', {
    p_page: page, p_ref: c.ref ?? null, p_utm_source: c.utm_source ?? null, p_utm_medium: c.utm_medium ?? null,
    p_utm_campaign: c.utm_campaign ?? null, p_mobile: window.matchMedia('(max-width: 767px)').matches,
  });
}

/** Al entrar por primera vez: la base lo guarda solo si la cuenta es de hoy y una sola vez. */
export function trackOrigin(): void {
  if (!ENABLED) return;
  let saved: string | null = null;
  try { saved = sessionStorage.getItem(CAMPAIGN_KEY); sessionStorage.removeItem(CAMPAIGN_KEY); } catch { /* sin almacenamiento */ }
  if (saved) track('origen', JSON.parse(saved));
}
