import React, { useEffect, useState } from 'react';
import { adminUsageService, AdminEvent } from './adminUsageService';
import { fmtFechaHora } from './adminFormat';
import { HECHOS, hechoDetalle, hechoLabel } from './adminLabels';
import { LoadState } from './AdminUi';
import { inputClass } from './AdminDrawer';

const PAGE = 100;

/** Actividad en orden cronológico, de todos o de una sola persona o cuenta (fichas). */
export const ActivityList: React.FC<{ userId?: string; organizationId?: string; event?: string; compact?: boolean }> = ({ userId, organizationId, event, compact }) => {
  const [rows, setRows] = useState<AdminEvent[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = compact ? 30 : PAGE;

  const load = async (before?: string, alive: () => boolean = () => true) => {
    if (!before) setLoading(true);
    setError(null);
    try {
      const page = await adminUsageService.activity({ userId, organizationId, event, before, limit });
      if (!alive()) return;
      setRows(prev => (before ? [...prev, ...page] : page));
      setMore(page.length === limit);
    } catch (e) {
      if (alive()) setError(e instanceof Error ? e.message : 'No se pudo cargar la actividad.');
    } finally {
      if (alive()) setLoading(false);
    }
  };
  useEffect(() => {
    let on = true;
    load(undefined, () => on);
    return () => { on = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, organizationId, event]);

  return (
    <LoadState loading={loading} error={error} onRetry={() => load()} empty={rows.length === 0} emptyText="Todavía no hay actividad registrada.">
      <ul className={`divide-y divide-slate-100 ${compact ? '' : 'bg-white rounded-lg border border-slate-200'}`}>
        {rows.map(r => {
          const detalle = hechoDetalle(r.event, r.n, r.props);
          return (
            <li key={r.id} className={`text-sm ${compact ? 'py-2' : 'px-4 py-2.5 sm:grid sm:grid-cols-[9.5rem_1fr_1fr] sm:gap-4'}`}>
              <time dateTime={r.lastAt} className="block text-xs text-slate-500 sm:pt-0.5">{fmtFechaHora(r.lastAt)}</time>
              <div className="text-slate-800">{hechoLabel(r.event)}{detalle && <span className="text-slate-500">: {detalle}</span>}</div>
              <div className="text-xs text-slate-500 min-w-0 truncate">
                {[userId ? null : r.email, organizationId ? null : r.organizationName, r.projectName].filter(Boolean).join(' · ')}
              </div>
            </li>
          );
        })}
      </ul>
      {more && <button onClick={() => load(rows[rows.length - 1].lastAt)} className="mt-3 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">Ver más</button>}
    </LoadState>
  );
};

export const ActivityTab: React.FC = () => {
  const [event, setEvent] = useState('');
  return (
    <div className="space-y-3">
      <select value={event} onChange={e => setEvent(e.target.value)} aria-label="Filtrar por hecho" className={`${inputClass} sm:w-72 bg-white`}>
        <option value="">Toda la actividad</option>
        {Object.entries(HECHOS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <ActivityList event={event || undefined} />
    </div>
  );
};
