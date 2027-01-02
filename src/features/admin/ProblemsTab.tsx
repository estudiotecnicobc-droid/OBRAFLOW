import React, { useState } from 'react';
import { adminUsageService } from './adminUsageService';
import { fmtFechaHora, haceCuanto } from './adminFormat';
import { ESTADOS_ERROR, ESTADOS_PROBLEMA, pantallaLabel } from './adminLabels';
import { Badge, Chip, LoadState, useAdminData } from './AdminUi';
import { StatusForm } from './AdminDrawer';

const ORIGEN: Record<string, string> = { error: 'Error de código', promesa: 'Operación que falló', pantalla: 'Pantalla caída' };
const cerrado = (s: string) => ['resuelto', 'descartado', 'corregido', 'ignorado'].includes(s);

const Informes: React.FC<{ todos: boolean }> = ({ todos }) => {
  const { data, error, loading, reload } = useAdminData(adminUsageService.listProblems);
  const rows = (data ?? []).filter(p => todos || !cerrado(p.status));
  return (
    <LoadState loading={loading} error={error} onRetry={reload} empty={rows.length === 0} emptyText="No hay informes para atender.">
      <ul className="space-y-3">
        {rows.map(p => {
          const est = ESTADOS_PROBLEMA.find(e => e.id === p.status)!;
          return (
            <li key={p.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <Badge tone={est.tone}>{est.label}</Badge><time dateTime={p.createdAt}>{fmtFechaHora(p.createdAt)}</time>
                <span>{[p.email ?? 'Cuenta eliminada', p.organizationName, p.projectName].filter(Boolean).join(' · ')}</span>
              </div>
              <p className="text-slate-800 whitespace-pre-wrap break-words">{p.message}</p>
              <p className="text-xs text-slate-500 break-words">{[pantallaLabel(p.screen), p.viewport, p.version && `versión ${p.version}`, p.browser].filter(Boolean).join(' · ')}</p>
              {p.lastError && <p className="text-xs font-mono text-red-700 break-words">Último error: {p.lastError}</p>}
              <StatusForm options={ESTADOS_PROBLEMA} status={p.status} note={p.note} onSave={(s, n) => adminUsageService.setProblem(p.id, s, n)} />
            </li>
          );
        })}
      </ul>
    </LoadState>
  );
};

const Fallas: React.FC<{ todos: boolean }> = ({ todos }) => {
  const { data, error, loading, reload } = useAdminData(adminUsageService.listErrors);
  const rows = (data ?? []).filter(e => todos || !cerrado(e.status));
  return (
    <LoadState loading={loading} error={error} onRetry={reload} empty={rows.length === 0} emptyText="No hay fallas registradas para atender.">
      <ul className="space-y-3">
        {rows.map(e => {
          const est = ESTADOS_ERROR.find(x => x.id === e.status)!;
          return (
            <li key={e.fingerprint} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <Badge tone={est.tone}>{est.label}</Badge>{e.reappeared && <Badge tone="bad">Volvió a aparecer</Badge>}
                <span>{ORIGEN[e.kind] ?? e.kind} · {e.total} {e.total === 1 ? 'vez' : 'veces'} · {e.usuarios} {e.usuarios === 1 ? 'usuario' : 'usuarios'} · última vez {haceCuanto(e.lastAt)}</span>
              </div>
              <p className="font-mono text-sm text-slate-800 break-words">{e.message}</p>
              <p className="text-xs text-slate-500">{[e.screens.map(pantallaLabel).join(', '), e.version && `versión ${e.version}`].filter(Boolean).join(' · ')}</p>
              {e.stack && <details className="text-xs text-slate-500"><summary className="cursor-pointer">Detalle técnico</summary><pre className="mt-2 p-3 bg-slate-50 rounded overflow-x-auto">{e.stack}{'\n\n'}{e.browser}</pre></details>}
              <StatusForm options={ESTADOS_ERROR} status={e.status} note={e.note} onSave={(s, n) => adminUsageService.setError(e.fingerprint, s, n)} />
            </li>
          );
        })}
      </ul>
    </LoadState>
  );
};

export const ProblemsTab: React.FC = () => {
  const [sub, setSub] = useState<'informes' | 'fallas'>('informes');
  const [todos, setTodos] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={sub === 'informes'} onClick={() => setSub('informes')}>Informados por usuarios</Chip>
        <Chip active={sub === 'fallas'} onClick={() => setSub('fallas')}>Fallas automáticas</Chip>
        <label className="ml-auto inline-flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={todos} onChange={e => setTodos(e.target.checked)} /> Mostrar cerrados</label>
      </div>
      {sub === 'informes' ? <Informes todos={todos} /> : <Fallas todos={todos} />}
    </div>
  );
};
