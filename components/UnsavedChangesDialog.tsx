import React, { useState } from 'react';

interface Props {
  onSave: () => Promise<void>;
  onLeave: () => void;
  onStay: () => void;
}

export const UnsavedChangesDialog: React.FC<Props> = ({ onSave, onLeave, onStay }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const saveAndLeave = async () => {
    setBusy(true);
    setError(false);
    try {
      await onSave();
      onLeave();
    } catch (err) {
      console.error('[UnsavedChangesDialog]', err);
      setError(true);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="unsaved-title"
      onKeyDown={e => { if (e.key === 'Escape' && !busy) onStay(); }}>
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
        <h2 id="unsaved-title" className="text-lg font-bold text-slate-800">Tenés cambios sin guardar</h2>
        <p className="text-sm text-slate-600">Si salís ahora, se pierde lo que cambiaste en esta pantalla.</p>
        {error && <p className="text-sm text-red-600" role="alert">No se pudo guardar. Revisá la conexión y probá de nuevo.</p>}
        <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-1">
          <button type="button" onClick={onStay} disabled={busy} className="min-h-11 px-4 whitespace-nowrap rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Seguir editando</button>
          <button type="button" onClick={onLeave} disabled={busy} className="min-h-11 px-4 whitespace-nowrap rounded-lg border border-red-200 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">Salir sin guardar</button>
          <button type="button" autoFocus onClick={saveAndLeave} disabled={busy} className="min-h-11 px-4 whitespace-nowrap rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar y salir'}</button>
        </div>
      </div>
    </div>
  );
};
