import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';

interface ResizableSplitPaneProps {
  left: React.ReactNode;
  right: React.ReactNode;
  initialLeftWidth?: number;
  minLeftWidth?: number;
  maxLeftWidth?: number;
  /** Si es > 0, el panel izquierdo puede crecer hasta dejar este ancho al derecho (en vez de un tope fijo). */
  minRightWidth?: number;
  storageKey?: string;
  splitterWidth?: number;
  /** Agarradera visible y botones para llevar el divisor a un extremo. */
  showControls?: boolean;
  leftLabel?: string;
  rightLabel?: string;
  className?: string;
}

export const ResizableSplitPane: React.FC<ResizableSplitPaneProps> = ({
  left,
  right,
  initialLeftWidth = 300,
  minLeftWidth = 200,
  maxLeftWidth = 800,
  minRightWidth = 0,
  storageKey,
  splitterWidth = 4,
  showControls = false,
  leftLabel = 'el panel izquierdo',
  rightLabel = 'el panel derecho',
  className = '',
}) => {
  const [containerWidth, setContainerWidth] = useState(0);

  const effectiveMax = useCallback(() => {
    if (minRightWidth > 0 && containerWidth > 0) {
      return Math.max(minLeftWidth, containerWidth - splitterWidth - minRightWidth);
    }
    return maxLeftWidth;
  }, [minRightWidth, containerWidth, minLeftWidth, splitterWidth, maxLeftWidth]);

  const clamp = useCallback(
    (w: number) => Math.max(minLeftWidth, Math.min(effectiveMax(), w)),
    [minLeftWidth, effectiveMax],
  );

  // Initialize width from storage or props
  const [leftWidth, setLeftWidth] = useState<number>(() => {
    if (storageKey) {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed)) {
          return Math.max(minLeftWidth, minRightWidth > 0 ? parsed : Math.min(maxLeftWidth, parsed));
        }
      }
    }
    return initialLeftWidth;
  });

  const [isDragging, setIsDragging] = useState(false);
  const splitterRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || minRightWidth <= 0 || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(entries => setContainerWidth(entries[0].contentRect.width));
    ro.observe(el);
    setContainerWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [minRightWidth]);

  // Persist to storage
  useEffect(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, leftWidth.toString());
    }
  }, [leftWidth, storageKey]);

  const shownWidth = clamp(leftWidth);
  const atMin = shownWidth <= minLeftWidth + 1;
  const atMax = shownWidth >= effectiveMax() - 1;

  // Pointer Events Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !containerRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    setLeftWidth(clamp(e.clientX - containerRect.left));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Keyboard Accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    let delta = 0;
    if (e.key === 'ArrowLeft') delta = -10;
    if (e.key === 'ArrowRight') delta = 10;
    if (e.key === 'Home') { e.preventDefault(); setLeftWidth(minLeftWidth); return; }
    if (e.key === 'End') { e.preventDefault(); setLeftWidth(effectiveMax()); return; }

    if (delta !== 0) {
      if (e.shiftKey) delta *= 5;
      e.preventDefault();
      setLeftWidth(prev => clamp(clamp(prev) + delta));
    }
  };

  const handleDoubleClick = () => {
    setLeftWidth(clamp(initialLeftWidth));
  };

  const stop = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation();

  return (
    <div
      ref={containerRef}
      className={`flex h-full w-full overflow-hidden ${className}`}
    >
      {/* Left Panel */}
      <div
        style={{ width: shownWidth, minWidth: minLeftWidth }}
        className="flex-shrink-0 overflow-hidden flex flex-col"
      >
        {left}
      </div>

      {/* Splitter */}
      <div
        ref={splitterRef}
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(shownWidth)}
        aria-valuemin={minLeftWidth}
        aria-valuemax={Math.round(effectiveMax())}
        aria-label={`Arrastrá para repartir el ancho entre ${leftLabel} y ${rightLabel}`}
        title={showControls ? `Arrastrá para cambiar el ancho · doble clic: ancho inicial` : undefined}
        tabIndex={0}
        className={`
          group relative z-10 flex-shrink-0 ${showControls ? 'flex flex-col items-center' : ''} cursor-col-resize touch-none transition-colors
          focus:outline-none focus:bg-blue-500
          ${isDragging ? 'bg-blue-500' : showControls ? 'bg-slate-200 hover:bg-blue-300' : 'bg-slate-200 hover:bg-blue-400'}
        `}
        style={{ width: splitterWidth }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
        onDoubleClick={handleDoubleClick}
      >
        {/* Invisible hit area for easier grabbing */}
        <div className="absolute inset-y-0 -left-1.5 -right-1.5 z-20 cursor-col-resize" />

        {showControls ? (
          <div className="sticky z-30 flex flex-col items-center gap-1" style={{ top: 'min(40vh, calc(50% - 40px))' }}>
            <button
              type="button"
              onPointerDown={stop}
              onDoubleClick={stop}
              onClick={() => setLeftWidth(minLeftWidth)}
              disabled={atMin}
              title={`Achicar ${leftLabel} y agrandar ${rightLabel}`}
              aria-label={`Achicar ${leftLabel} y agrandar ${rightLabel}`}
              className="w-5 h-6 flex items-center justify-center rounded bg-white border border-slate-300 shadow-sm text-slate-600 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-30 disabled:hover:bg-white cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <div className="w-5 h-9 flex items-center justify-center rounded bg-white border border-slate-300 shadow-sm text-slate-500 group-hover:text-blue-600 pointer-events-none">
              <GripVertical size={14} />
            </div>
            <button
              type="button"
              onPointerDown={stop}
              onDoubleClick={stop}
              onClick={() => setLeftWidth(effectiveMax())}
              disabled={atMax}
              title={`Agrandar ${leftLabel} y achicar ${rightLabel}`}
              aria-label={`Agrandar ${leftLabel} y achicar ${rightLabel}`}
              className="w-5 h-6 flex items-center justify-center rounded bg-white border border-slate-300 shadow-sm text-slate-600 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-30 disabled:hover:bg-white cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        ) : (
          /* Visual Handle Icon (Optional) */
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-8 bg-slate-400 rounded-full opacity-50 pointer-events-none" />
        )}
      </div>

      {/* Right Panel */}
      <div className="flex-1 overflow-hidden flex flex-col min-w-0">
        {right}
      </div>

      {/* Global Cursor Style during Drag */}
      {isDragging && (
        <style>{`
          body {
            cursor: col-resize !important;
            user-select: none !important;
            -webkit-user-select: none !important;
          }
        `}</style>
      )}
    </div>
  );
};
