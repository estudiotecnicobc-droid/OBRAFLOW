export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/**
 * Guardado automático con demora: junta los cambios seguidos en uno solo y nunca
 * superpone dos guardados. Un guardado que falla queda pendiente para reintentar.
 */
export function createAutosaver(onStatus: (status: AutosaveStatus) => void, delayMs = 500) {
  let pending: (() => Promise<void>) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let queue: Promise<void> = Promise.resolve();
  let running = 0;

  const flush = (): Promise<void> => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!pending) return queue;
    const job = pending;
    pending = null;
    running++;
    queue = queue.then(async () => {
      try {
        await job();
        running--;
        if (!pending && running === 0) onStatus('saved');
      } catch (err) {
        running--;
        console.error('[autosaver]', err);
        // Un cambio más nuevo ya incluye a este: solo se reintenta si no hay otro.
        if (!pending && running === 0) {
          pending = job;
          onStatus('error');
        }
      }
    });
    return queue;
  };

  return {
    schedule(job: () => Promise<void>) {
      pending = job;
      onStatus('saving');
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, delayMs);
    },
    flush,
    hasUnsaved: () => pending !== null || running > 0,
  };
}
