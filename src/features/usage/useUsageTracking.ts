import { useEffect } from 'react';
import { PublicPage, setUsageContext, track, trackOrigin, trackVisit } from './usage';

const TICK_MS = 5 * 60_000;

interface Params {
  userId: string | null;
  organizationId: string | null;
  projectId: string | null;
  screen: string | null;
  publicPage: PublicPage | null;
}

/** Pantallas vistas, minutos de uso (pestaña a la vista y con actividad) y visitas al sitio público. */
export function useUsageTracking({ userId, organizationId, projectId, screen, publicPage }: Params): void {
  setUsageContext({ userId, organizationId, projectId, screen });

  useEffect(() => { if (publicPage) trackVisit(publicPage); }, [publicPage]);

  useEffect(() => { if (userId) trackOrigin(); }, [userId]);

  useEffect(() => {
    if (!userId || !screen) return;
    const t = setTimeout(() => track('pantalla', { detalle: screen }), 2000);
    return () => clearTimeout(t);
  }, [userId, screen, projectId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const mark = () => { active = true; };
    const names = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    names.forEach(n => window.addEventListener(n, mark, { passive: true }));
    const id = setInterval(() => {
      if (active && document.visibilityState === 'visible') track('activo');
      active = false;
    }, TICK_MS);
    return () => { clearInterval(id); names.forEach(n => window.removeEventListener(n, mark)); };
  }, [userId]);
}
