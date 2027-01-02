import React, { useState } from 'react';
import { AlertTriangle, Building2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PrivacyCheckbox } from '../src/features/legal/PrivacyCheckbox';

/** Cuenta con sesión iniciada pero sin empresa: pide lo único que falta para crearla. */
export const CompleteSignup: React.FC = () => {
  const { session, completeSignup, logout } = useAuth();
  const metadata = session?.user.user_metadata;
  const [fullName, setFullName] = useState<string>(metadata?.full_name ?? metadata?.name ?? '');
  const [orgName, setOrgName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) { setErrorMsg('Ingresá el nombre de tu empresa.'); return; }
    setErrorMsg(null);
    setSubmitting(true);
    const { error } = await completeSignup(fullName.trim(), orgName.trim());
    if (error) {
      setErrorMsg(error);
      setSubmitting(false);
    }
  };

  const inputClass = 'w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500';
  const labelClass = 'block text-xs font-bold text-slate-500 uppercase mb-1.5';

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8 text-center bg-slate-50 border-b border-slate-100">
          <div className="mx-auto bg-blue-600 w-16 h-16 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200 mb-4">
            <Building2 size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-black text-slate-800">Un último dato</h1>
          <p className="text-slate-500 text-sm mt-1 break-words">Ingresaste como {session?.user.email}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-4">
          {errorMsg && (
            <div role="alert" className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
              {errorMsg}
            </div>
          )}
          <div>
            <label htmlFor="complete-name" className={labelClass}>Nombre completo</label>
            <input id="complete-name" type="text" value={fullName} onChange={e => setFullName(e.target.value)}
              placeholder="Juan García" autoComplete="name" className={inputClass} />
          </div>
          <div>
            <label htmlFor="complete-org" className={labelClass}>
              Nombre de tu empresa <span className="text-red-500">*</span>
            </label>
            <input id="complete-org" type="text" value={orgName} onChange={e => setOrgName(e.target.value)}
              placeholder="Constructora González S.A." autoComplete="organization" autoFocus className={inputClass} />
            <p className="text-xs text-slate-500 mt-1">Si trabajás por tu cuenta, poné tu nombre.</p>
          </div>
          <PrivacyCheckbox checked={accepted} onChange={setAccepted} />
          <button type="submit" disabled={submitting || !accepted}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors shadow-sm shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {submitting ? <><Loader2 size={16} className="animate-spin" /> Creando tu empresa…</> : 'Empezar a usar ObraFlow'}
          </button>
          <button type="button" onClick={() => { void logout(); }} disabled={submitting}
            className="w-full py-2 text-xs text-slate-500 hover:text-slate-700 hover:underline">
            Usar otra cuenta
          </button>
        </form>
      </div>
    </div>
  );
};
