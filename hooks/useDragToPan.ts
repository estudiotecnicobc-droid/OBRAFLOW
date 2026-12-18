import { useCallback, useRef, useState } from 'react';
import type React from 'react';

const UMBRAL_PX = 4;
const NO_ARRASTRAR = 'input, textarea, select, button, a, label, [contenteditable="true"], [data-no-pan]';

/**
 * Mover un panel con scroll arrastrándolo con el mouse («manito»).
 * En pantallas táctiles no hace nada: el dedo ya desplaza el panel.
 * Si hubo arrastre, se anula el clic que dispara el navegador al soltar.
 */
export function useDragToPan<T extends HTMLElement>(ref: React.RefObject<T | null>) {
  const inicio = useRef<{ x: number; y: number; left: number; top: number; id: number } | null>(null);
  const movio = useRef(false);
  const [arrastrando, setArrastrando] = useState(false);

  const onPointerDown = useCallback((e: React.PointerEvent<T>) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse' || e.button !== 0) return;
    if ((e.target as HTMLElement).closest(NO_ARRASTRAR)) return;
    inicio.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, id: e.pointerId };
    movio.current = false;
  }, [ref]);

  const onPointerMove = useCallback((e: React.PointerEvent<T>) => {
    const el = ref.current;
    const s = inicio.current;
    if (!el || !s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!movio.current) {
      if (Math.abs(dx) < UMBRAL_PX && Math.abs(dy) < UMBRAL_PX) return;
      movio.current = true;
      setArrastrando(true);
      try { el.setPointerCapture(s.id); } catch { /* el puntero ya se soltó */ }
    }
    e.preventDefault();
    el.scrollLeft = s.left - dx;
    el.scrollTop = s.top - dy;
  }, [ref]);

  const terminar = useCallback((e: React.PointerEvent<T>) => {
    const el = ref.current;
    const s = inicio.current;
    if (!s || e.pointerId !== s.id) return;
    inicio.current = null;
    if (el && el.hasPointerCapture?.(s.id)) el.releasePointerCapture(s.id);
    if (movio.current) setArrastrando(false);
  }, [ref]);

  const onClickCapture = useCallback((e: React.MouseEvent<T>) => {
    if (movio.current) {
      e.stopPropagation();
      e.preventDefault();
      movio.current = false;
    }
  }, []);

  return {
    arrastrando,
    panProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: terminar,
      onPointerCancel: terminar,
      onClickCapture,
    },
  };
}
