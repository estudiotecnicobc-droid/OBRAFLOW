import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { EstadoSuscripcion } from './adminFormat';

export const Drawer: React.FC<{ title: string; subtitle?: string; wide?: boolean; onClose: () => void; children: React.ReactNode }> = ({ title, subtitle, wide, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${wide ? 'max-w-5xl' : 'max-w-md'} h-full bg-white shadow-xl overflow-y-auto`} onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 z-10 bg-white px-5 py-4 border-b border-slate-200 flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-slate-800 truncate">{title}</h2>
            {subtitle && <p className="text-sm text-slate-500 truncate">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-slate-100" aria-label="Cerrar"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Dato: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2 border-b border-slate-100 text-sm">
    <dt className="text-slate-500 shrink-0">{label}</dt>
    <dd className="text-slate-800 text-right min-w-0 break-words">{children}</dd>
  </div>
);

export const inputClass = 'bg-white w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500';
export const primaryClass = 'px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold';

/** Estado + nota, con guardado. Lo usan problemas, fallas y revisión de obras. */
export const StatusForm: React.FC<{
  options: { id: string; label: string; tone: EstadoSuscripcion['tone'] }[];
  status: string | null;
  note: string | null;
  onSave: (status: string, note: string) => Promise<unknown>;
}> = ({ options, status, note, onSave }) => {
  const [s, setS] = useState(status ?? '');
  const [t, setT] = useState(note ?? '');
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setState('saving');
    setError(null);
    try { await onSave(s, t); setState('saved'); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); setState('idle'); }
  };
  return (
    <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
      <select value={s} onChange={e => { setS(e.target.value); setState('idle'); }} aria-label="Estado" className={`${inputClass} sm:w-44`}>
        {!status && <option value="" disabled>Sin revisar</option>}
        {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <input value={t} onChange={e => { setT(e.target.value); setState('idle'); }} placeholder="Nota interna (opcional)" aria-label="Nota interna" maxLength={2000} className={inputClass} />
      <button onClick={save} disabled={!s || state === 'saving'} className={`${primaryClass} shrink-0`}>
        {state === 'saving' ? 'Guardando…' : state === 'saved' ? 'Guardado' : 'Guardar'}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
};

export const Dias: React.FC<{ value: number; onChange: (d: number) => void }> = ({ value, onChange }) => (
  <select value={value} onChange={e => onChange(Number(e.target.value))} aria-label="Período" className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
    <option value={7}>Últimos 7 días</option>
    <option value={30}>Últimos 30 días</option>
    <option value={90}>Últimos 90 días</option>
  </select>
);

/** Lista con barra proporcional. */
export const BarList: React.FC<{ rows: { label: string; value: number; hint?: string }[]; empty: string }> = ({ rows, empty }) => {
  const max = Math.max(1, ...rows.map(r => r.value));
  if (rows.length === 0) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map(r => (
        <li key={r.label}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-slate-600 min-w-0 truncate" title={r.label}>{r.label}</span>
            <span className="tabular-nums text-slate-800 whitespace-nowrap">{r.value.toLocaleString('es-AR')}{r.hint && <span className="text-xs text-slate-400"> {r.hint}</span>}</span>
          </div>
          <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-blue-600 rounded-full" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
};
