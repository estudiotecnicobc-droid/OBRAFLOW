import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { useStaffStore } from './useStaffStore';
import { StaffMember } from './staffTypes';

interface Props {
  member?: StaffMember;
  onSaved?: (member: StaffMember) => void | Promise<void>;
  onClose: () => void;
}

const field = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500';

export const StaffDialog: React.FC<Props> = ({ member, onSaved, onClose }) => {
  const { laborCategories } = useERP();
  const saveMember = useStaffStore(s => s.saveMember);
  const [kind, setKind] = useState<StaffMember['kind']>(member?.kind ?? 'person');
  const [name, setName] = useState(member?.name ?? '');
  const [trade, setTrade] = useState(member?.trade ?? '');
  const [teamSize, setTeamSize] = useState(member?.teamSize?.toString() ?? '');
  const [isActive, setIsActive] = useState(member?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trades = useMemo(() => {
    const seen = new Map<string, string>();
    laborCategories.forEach(c => { const k = c.role.trim().toLowerCase(); if (!seen.has(k)) seen.set(k, c.role); });
    return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'));
  }, [laborCategories]);

  const save = async () => {
    if (!name.trim() && !trade.trim()) { setError('Poné un nombre o un oficio.'); return; }
    const size = teamSize.trim() ? Math.round(Number(teamSize)) : undefined;
    if (kind === 'team' && size !== undefined && !(size >= 1 && size <= 200)) { setError('La cantidad de personas va de 1 a 200.'); return; }
    setBusy(true);
    setError(null);
    try {
      const saved = await saveMember({ kind, name: name.trim() || undefined, trade: trade.trim() || undefined, teamSize: kind === 'team' ? size : undefined, isActive }, member?.id);
      await onSaved?.(saved);
      onClose();
    } catch (e) {
      console.error('[StaffDialog]', e);
      setError('No se pudo guardar. Revisá la conexión y probá de nuevo.');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="staff-title"
      onKeyDown={e => { if (e.key === 'Escape' && !busy) onClose(); }}>
      <form className="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4" onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="flex items-start justify-between gap-4">
          <h2 id="staff-title" className="text-lg font-bold text-slate-800">{member ? 'Editar personal' : 'Agregar personal'}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-slate-700 p-1"><X size={18} /></button>
        </div>
        <div className="flex bg-slate-100 rounded-lg p-1" role="group" aria-label="Tipo">
          {([['person', 'Una persona'], ['team', 'Un equipo']] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
              className={`flex-1 min-h-9 text-sm font-bold rounded-md ${kind === k ? 'bg-white shadow text-blue-700' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-slate-600">{kind === 'team' ? 'Nombre del equipo' : 'Nombre o apodo'} (opcional)</span>
          <input autoFocus className={field} maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'team' ? 'Ej.: Equipo de Ramón' : 'Ej.: Luis'} />
          <span className="block text-xs text-slate-500">No hace falta el DNI ni el teléfono.</span>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-slate-600">Oficio</span>
          <input className={field} maxLength={120} list="staff-trades" value={trade} onChange={e => setTrade(e.target.value)} placeholder="Elegí uno o escribilo" />
          <datalist id="staff-trades">{trades.map(t => <option key={t} value={t} />)}</datalist>
        </label>
        {kind === 'team' && (
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-600">Cuántos son (opcional)</span>
            <input type="number" inputMode="numeric" min={1} max={200} className={field} value={teamSize} onChange={e => setTeamSize(e.target.value)} />
          </label>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} /> Disponible para asignar
        </label>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </div>
  );
};
