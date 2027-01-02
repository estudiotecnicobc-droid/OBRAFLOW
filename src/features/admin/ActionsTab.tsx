import React from 'react';
import { adminUsageService, AdminAction } from './adminUsageService';
import { fmtFecha, fmtFechaHora } from './adminFormat';
import { ACCIONES, ESTADOS_ERROR, ESTADOS_PROBLEMA, ESTADOS_REVISION } from './adminLabels';
import { LoadState, useAdminData } from './AdminUi';

const ESTADOS = [...ESTADOS_ERROR, ...ESTADOS_PROBLEMA, ...ESTADOS_REVISION];

export const ActionRow: React.FC<{ action: AdminAction; conObjetivo?: boolean }> = ({ action: a, conObjetivo }) => {
  const d = a.detail;
  const detalle = a.action === 'extender_prueba'
    ? `${d.dias} días: de ${fmtFecha(d.antes as string | null)} a ${fmtFecha(d.despues as string)}`
    : typeof d.estado === 'string' ? ESTADOS.find(e => e.id === d.estado)?.label ?? d.estado : '';
  return (
    <li className="py-2.5 text-sm">
      <div className="text-xs text-slate-500">{fmtFechaHora(a.createdAt)} · {a.actorEmail ?? '—'}</div>
      <div className="text-slate-800">{ACCIONES[a.action] ?? a.action}{conObjetivo && typeof d.nombre === 'string' && <strong className="font-semibold"> {d.nombre}</strong>}{detalle && <span className="text-slate-500"> · {detalle}</span>}</div>
      {a.reason && <p className="text-slate-600 whitespace-pre-wrap break-words">{a.reason}</p>}
    </li>
  );
};

export const ActionsTab: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(() => adminUsageService.listActions());
  return (
    <LoadState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyText="Todavía no hay acciones registradas.">
      <ul className="bg-white rounded-lg border border-slate-200 px-4 divide-y divide-slate-100">{data?.map(a => <ActionRow key={a.id} action={a} conObjetivo />)}</ul>
    </LoadState>
  );
};
