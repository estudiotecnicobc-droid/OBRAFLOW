import React, { useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  message?: React.ReactNode;
  /** Con `inputLabel` el diálogo pide un texto; sin él, solo confirma. */
  inputLabel?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel: string;
  danger?: boolean;
  /** Si tira un error, el diálogo queda abierto y lo muestra. */
  onConfirm: (value: string) => void | Promise<void>;
  onClose: () => void;
}

/** Reemplazo de prompt()/confirm() del navegador, con el estilo de la app. */
export const AskDialog: React.FC<Props> = ({ title, message, inputLabel, defaultValue = '', placeholder, confirmLabel, danger, onConfirm, onClose }) => {
  const [value, setValue] = useState(defaultValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsText = inputLabel !== undefined;
  const canConfirm = !busy && (!needsText || value.trim().length > 0);

  const confirm = async () => {
    if (!canConfirm) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(value.trim());
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="ask-dialog-title"
      onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
      <form className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4" onSubmit={e => { e.preventDefault(); confirm(); }}>
        <div className="flex items-start justify-between gap-4">
          <h2 id="ask-dialog-title" className="text-lg font-bold text-slate-800">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-slate-700 p-1"><X size={18} /></button>
        </div>
        {message && <div className="text-sm text-slate-600">{message}</div>}
        {needsText && (
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-600">{inputLabel}</span>
            <input
              autoFocus
              value={value}
              maxLength={200}
              placeholder={placeholder}
              onChange={e => setValue(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </label>
        )}
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="submit" autoFocus={!needsText} disabled={!canConfirm}
            className={`px-4 py-2 rounded-lg text-white text-sm font-bold disabled:opacity-50 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-black'}`}>
            {busy ? 'Guardando…' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
