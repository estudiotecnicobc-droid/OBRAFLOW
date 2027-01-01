import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { ProjectEquipmentView } from './ProjectEquipmentView';

/** Máquinas de la obra sobre el presupuesto, sin salir de él. */
export const EquipmentDrawer: React.FC<{ onClose: () => void; onNavigate: (tab: string) => void; startAdding?: boolean }> = ({ onClose, onNavigate, startAdding }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end print:hidden" role="dialog" aria-modal="true" aria-label="Máquinas de la obra">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative w-full max-w-[720px] h-full bg-slate-50 shadow-2xl flex flex-col">
        <div className="pl-4 pr-2 py-2 border-b border-slate-200 bg-white flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Máquinas de la obra</h2>
          <button autoFocus onClick={onClose} aria-label="Cerrar" className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><X size={20} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
          <ProjectEquipmentView onNavigate={tab => { onClose(); onNavigate(tab); }} startAdding={startAdding} />
        </div>
      </div>
    </div>,
    document.body,
  );
};
