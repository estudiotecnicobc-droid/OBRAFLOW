import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { StaffMember } from './staffTypes';
import { compareStaff, staffLabel } from './staffAvailability';
import { StaffDialog } from './StaffDialog';

interface Props {
  title: string;
  staff: StaffMember[];
  selectedIds: Set<string>;
  /** Situación de cada uno (libre, ocupado); `warn` la destaca. */
  statusOf: (staffId: string) => { text: string; warn: boolean };
  onToggle: (staffId: string, selected: boolean) => Promise<void>;
  onClose: () => void;
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Buscador sobre todo el personal de la empresa, para sumar a una obra o a una tarea. */
export const StaffPicker: React.FC<Props> = ({ title, staff, selectedIds, statusOf, onToggle, onClose }) => {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [creating, setCreating] = useState(false);

  const shown = useMemo(() => {
    const q = plain(query.trim());
    return staff
      .filter(s => (s.isActive || selectedIds.has(s.id)) && (!q || plain(`${s.name ?? ''} ${s.trade ?? ''}`).includes(q)))
      .sort(compareStaff);
  }, [staff, selectedIds, query]);

  const toggle = async (id: string) => {
    setBusyId(id);
    setError(false);
    try {
      await onToggle(id, !selectedIds.has(id));
    } catch (e) {
      console.error('[StaffPicker]', e);
      setError(true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-white p-3 space-y-2 w-full" role="group" aria-label={title}>
      <div className="flex items-center gap-2">
        <p className="flex-1 text-xs font-bold text-slate-700">{title}</p>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 text-slate-400 hover:text-slate-700"><X size={16} /></button>
      </div>
      {staff.length > 0 && (
        <label className="flex items-center gap-2 border border-slate-300 rounded-lg px-2.5 focus-within:border-blue-500">
          <Search size={14} className="text-slate-400" aria-hidden="true" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre u oficio" aria-label="Buscar personal" className="flex-1 min-w-0 py-2 text-sm outline-none bg-transparent" />
        </label>
      )}
      {error && <p className="text-xs text-red-600" role="alert">No se pudo guardar. Revisá la conexión y probá de nuevo.</p>}
      <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100">
        {shown.map(s => {
          const selected = selectedIds.has(s.id);
          const status = statusOf(s.id);
          return (
            <li key={s.id}>
              <button type="button" aria-pressed={selected} disabled={busyId !== null} onClick={() => toggle(s.id)}
                className="w-full min-h-11 px-1 py-1.5 flex items-center gap-2 text-left hover:bg-slate-50 disabled:opacity-60">
                <span className={`w-5 h-5 shrink-0 rounded border flex items-center justify-center ${selected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'}`}>{selected && <Check size={13} />}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-slate-800 truncate">{staffLabel(s)}</span>
                  {s.name && s.trade && <span className="block text-xs text-slate-500 truncate">{s.trade}</span>}
                </span>
                <span className={`text-xs text-right max-w-[45%] ${status.warn ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>{status.text}</span>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="py-2 text-xs text-slate-500">{staff.length === 0 ? 'Todavía no cargaste personal en la empresa.' : 'Nadie coincide con la búsqueda.'}</li>}
      </ul>
      <button type="button" onClick={() => setCreating(true)} className="min-h-9 flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"><Plus size={13} /> Agregar a alguien nuevo</button>
      {creating && <StaffDialog onSaved={m => onToggle(m.id, true)} onClose={() => setCreating(false)} />}
    </div>
  );
};
