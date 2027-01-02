import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { reportProblem } from './usage';

export const ReportProblemDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    areaRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async () => {
    setState('sending');
    setError(null);
    try {
      await reportProblem(text.trim());
      setState('sent');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar.');
      setState('idle');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4 print:hidden" role="dialog" aria-modal="true" aria-labelledby="problema-titulo">
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-xl shadow-xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <h2 id="problema-titulo" className="flex-1 text-lg font-bold text-slate-800">Informar un problema</h2>
          <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded hover:bg-slate-100 text-slate-500"><X size={18} /></button>
        </div>
        {state === 'sent' ? (
          <>
            <p className="flex items-center gap-2 text-slate-700" role="status"><CheckCircle2 size={20} className="text-emerald-600 shrink-0" /> Recibido. Gracias, lo vamos a revisar.</p>
            <button onClick={onClose} className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Cerrar</button>
          </>
        ) : (
          <>
            <label className="block text-sm text-slate-600">
              ¿Qué estabas haciendo y qué pasó?
              <textarea
                ref={areaRef} value={text} onChange={e => setText(e.target.value)} rows={5} maxLength={2000}
                className="mt-1.5 w-full border border-slate-300 rounded-lg p-3 text-base sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <p className="text-xs text-slate-500">Se envía también la pantalla, la obra abierta, tu navegador y el último error, si hubo.</p>
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
              <button onClick={submit} disabled={text.trim().length < 5 || state === 'sending'} className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold">
                {state === 'sending' ? 'Enviando…' : 'Enviar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
