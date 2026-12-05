import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, RefreshCw } from 'lucide-react';
import type { EstadoSuscripcion } from './adminFormat';

/** Carga asíncrona con estados de carga / error y recarga manual. */
export function useAdminData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await load());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los datos.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

export const LoadState: React.FC<{ loading: boolean; error: string | null; onRetry: () => void; empty?: boolean; emptyText?: string; children: React.ReactNode }> = ({
  loading, error, onRetry, empty, emptyText = 'Sin datos.', children,
}) => {
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700 flex items-center gap-3">
        <AlertTriangle size={16} className="flex-shrink-0" />
        <span className="flex-1">{error}</span>
        <button onClick={onRetry} className="px-3 py-1.5 bg-white border border-red-200 rounded-md text-xs font-medium hover:bg-red-100">Reintentar</button>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-slate-400 text-sm">
        <RefreshCw size={14} className="animate-spin" /> Cargando…
      </div>
    );
  }
  if (empty) return <div className="p-10 text-center text-slate-400 text-sm">{emptyText}</div>;
  return <>{children}</>;
};

export const Kpi: React.FC<{ label: string; value: number | string; hint?: string; icon?: React.ElementType }> = ({ label, value, hint, icon: Icon }) => (
  <div className="bg-white rounded-lg border border-slate-200 p-4">
    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
      {Icon && <Icon size={14} className="text-slate-400" />}
      {label}
    </div>
    <div className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">{value}</div>
    {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
  </div>
);

const TONE: Record<EstadoSuscripcion['tone'], string> = {
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warn: 'bg-amber-50 text-amber-700 border-amber-200',
  bad: 'bg-red-50 text-red-700 border-red-200',
  muted: 'bg-slate-50 text-slate-500 border-slate-200',
};

export const Badge: React.FC<{ tone: EstadoSuscripcion['tone']; children: React.ReactNode }> = ({ tone, children }) => (
  <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap ${TONE[tone]}`}>{children}</span>
);

export const Section: React.FC<{ title: string; right?: React.ReactNode; children: React.ReactNode }> = ({ title, right, children }) => (
  <section className="bg-white rounded-lg border border-slate-200">
    <header className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
      <h2 className="font-semibold text-slate-700 text-sm">{title}</h2>
      {right && <div className="ml-auto">{right}</div>}
    </header>
    <div className="p-4">{children}</div>
  </section>
);

export const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode; count?: number }> = ({ active, onClick, children, count }) => (
  <button
    onClick={onClick}
    aria-pressed={active}
    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
      active ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
    }`}
  >
    {children}{count !== undefined && <span className={`ml-1.5 tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>{count}</span>}
  </button>
);

export type SortDir = 'asc' | 'desc';

/** Ordenamiento de tablas por columna. Los nulos van siempre al final. */
export function useSort<T, K extends string>(rows: T[], getters: Record<K, (r: T) => string | number | null>, initial: K, initialDir: SortDir = 'desc') {
  const [key, setKey] = useState<K>(initial);
  const [dir, setDir] = useState<SortDir>(initialDir);
  const toggle = (k: K) => {
    if (k === key) setDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setKey(k); setDir('desc'); }
  };
  const get = getters[key];
  const sorted = [...rows].sort((a, b) => {
    const va = get(a), vb = get(b);
    if (va === vb) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    const c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'es');
    return dir === 'asc' ? c : -c;
  });
  return { sorted, key, dir, toggle };
}

export const Th: React.FC<{ label: string; active: boolean; dir: SortDir; onClick: () => void; align?: 'left' | 'right' }> = ({ label, active, dir, onClick, align = 'left' }) => (
  <th className={`px-3 py-2.5 font-medium ${align === 'right' ? 'text-right' : 'text-left'}`} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button onClick={onClick} className={`inline-flex items-center gap-1 hover:text-slate-700 ${active ? 'text-slate-700' : ''}`}>
      {label}
      {active && (dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
    </button>
  </th>
);

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <input
    type="search"
    value={value}
    onChange={e => onChange(e.target.value)}
    placeholder={placeholder}
    aria-label={placeholder}
    className="w-full sm:w-72 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
  />
);
