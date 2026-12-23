// Progreso de la carga de la obra de ejemplo o del presupuesto inicial, fuera de React: sigue aunque el usuario
// cambie de pantalla o vuelva al panel de obras, y cualquier pantalla puede mostrar su avance.

import { useSyncExternalStore } from 'react';

export type DemoPhase = 'idle' | 'start' | 'catalog' | 'items' | 'sheets' | 'done' | 'error';

export interface DemoProgressState {
  /** 'demo': obra de ejemplo. 'obra': presupuesto armado en el asistente de inicio. */
  kind: 'demo' | 'obra';
  phase: DemoPhase;
  done: number;
  total: number;
  error: string;
  /** Resumen de la carga terminada. */
  message: string;
  /** Obra que se está llenando (o que se terminó de llenar). */
  projectId: string | null;
}

let state: DemoProgressState = { kind: 'demo', phase: 'idle', done: 0, total: 0, error: '', message: '', projectId: null };
const listeners = new Set<() => void>();

const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };

export const isDemoRunning = (s: DemoProgressState = state) =>
  s.phase === 'start' || s.phase === 'catalog' || s.phase === 'items' || s.phase === 'sheets';

export const demoProgress = {
  get: () => state,
  set(patch: Partial<DemoProgressState>) {
    const wasRunning = isDemoRunning();
    state = { ...state, ...patch };
    const running = isDemoRunning();
    // Mientras carga, cerrar o recargar la pestaña pide confirmación (dejaría la obra a medias).
    if (running && !wasRunning) window.addEventListener('beforeunload', onBeforeUnload);
    if (!running && wasRunning) window.removeEventListener('beforeunload', onBeforeUnload);
    listeners.forEach(l => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
};

export const useDemoProgress = () => useSyncExternalStore(demoProgress.subscribe, demoProgress.get);
