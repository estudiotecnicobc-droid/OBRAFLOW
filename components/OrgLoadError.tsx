import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useERP } from '../context/ERPContext';

/** Pantalla para cuando falla la carga de los datos de la empresa. */
export const OrgLoadError: React.FC = () => {
  const { reloadYields } = useERP();
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div role="alert" className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-6 text-center">
        <AlertTriangle size={32} className="mx-auto text-red-600 mb-3" />
        <h1 className="text-lg font-bold text-slate-800">No pudimos cargar tus obras</h1>
        <p className="text-sm text-slate-600 mt-2 mb-5">Puede ser un corte de conexión. Tus datos siguen guardados. Revisá internet y volvé a intentar.</p>
        <button onClick={() => { void reloadYields(); }}
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white">
          <RefreshCw size={16} /> Reintentar
        </button>
      </div>
    </div>
  );
};
