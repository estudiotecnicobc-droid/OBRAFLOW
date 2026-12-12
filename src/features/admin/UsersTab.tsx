import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { adminService, AdminUser } from './adminService';
import { estadoSuscripcion, fmtFecha, fmtFechaHora, haceCuanto, normalizar } from './adminFormat';
import { Badge, Chip, LoadState, SearchBox, Th, useAdminData, useSort } from './AdminUi';

type Filtro = 'todos' | 'activos30' | 'sinObra' | 'pruebaVencida' | 'sinPerfil';

const DIA = 86_400_000;
const FILTROS: { id: Filtro; label: string; test: (u: AdminUser) => boolean }[] = [
  { id: 'todos', label: 'Todos', test: () => true },
  { id: 'activos30', label: 'Iniciaron sesión en 30 días', test: u => !!u.lastSignInAt && Date.now() - new Date(u.lastSignInAt).getTime() <= 30 * DIA },
  { id: 'sinObra', label: 'Sin obra propia', test: u => u.obras === 0 },
  { id: 'pruebaVencida', label: 'Prueba vencida', test: u => u.trialVencido },
  { id: 'sinPerfil', label: 'Registro incompleto', test: u => !u.hasProfile },
];

type Col = 'nombre' | 'empresa' | 'alta' | 'ingreso' | 'obras' | 'items';

export const UsersTab: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(adminService.listUsers);
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [sel, setSel] = useState<AdminUser | null>(null);

  const rows = data ?? [];
  const filtrados = useMemo(() => {
    const nq = normalizar(q.trim());
    const f = FILTROS.find(x => x.id === filtro)!;
    return rows.filter(u => f.test(u) && (!nq || normalizar(`${u.fullName ?? ''} ${u.email} ${u.organizationName ?? ''}`).includes(nq)));
  }, [rows, q, filtro]);

  const { sorted, key, dir, toggle } = useSort<AdminUser, Col>(filtrados, {
    nombre: u => normalizar(u.fullName ?? u.email),
    empresa: u => (u.organizationName ? normalizar(u.organizationName) : null),
    alta: u => u.createdAt,
    ingreso: u => u.lastSignInAt,
    obras: u => u.obras,
    items: u => u.itemsPresupuesto,
  }, 'alta');

  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre, email o empresa" />
          <div className="flex flex-wrap gap-2">
            {FILTROS.map(f => (
              <Chip key={f.id} active={filtro === f.id} onClick={() => setFiltro(f.id)} count={rows.filter(f.test).length}>{f.label}</Chip>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs">
              <tr>
                <Th label="Usuario" active={key === 'nombre'} dir={dir} onClick={() => toggle('nombre')} />
                <Th label="Empresa" active={key === 'empresa'} dir={dir} onClick={() => toggle('empresa')} />
                <Th label="Alta" active={key === 'alta'} dir={dir} onClick={() => toggle('alta')} />
                <Th label="Último ingreso" active={key === 'ingreso'} dir={dir} onClick={() => toggle('ingreso')} />
                <Th label="Obras" align="right" active={key === 'obras'} dir={dir} onClick={() => toggle('obras')} />
                <Th label="Ítems" align="right" active={key === 'items'} dir={dir} onClick={() => toggle('items')} />
                <th className="px-3 py-2.5 text-left font-medium">Suscripción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map(u => {
                const est = estadoSuscripcion(u.subscriptionStatus, u.trialEndsAt, u.trialVencido);
                return (
                  <tr key={u.userId} onClick={() => setSel(u)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="px-3 py-2.5">
                      <button onClick={() => setSel(u)} className="text-left">
                        <div className="font-medium text-slate-800">{u.fullName ?? <span className="text-slate-400">Sin nombre</span>}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{u.organizationName ?? <Badge tone="warn">Sin empresa</Badge>}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{fmtFecha(u.createdAt)}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap" title={fmtFechaHora(u.lastSignInAt)}>{haceCuanto(u.lastSignInAt)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{u.obras}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{u.itemsPresupuesto.toLocaleString('es-AR')}</td>
                    <td className="px-3 py-2.5"><Badge tone={est.tone}>{est.label}</Badge></td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Ningún usuario coincide con la búsqueda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400">{sorted.length} de {rows.length} usuarios.</p>
      </div>

      {sel && <UserDrawer user={sel} onClose={() => setSel(null)} />}
    </LoadState>
  );
};

const Dato: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2 border-b border-slate-100 text-sm">
    <dt className="text-slate-500">{label}</dt>
    <dd className="text-slate-800 text-right">{children}</dd>
  </div>
);

const UserDrawer: React.FC<{ user: AdminUser; onClose: () => void }> = ({ user: u, onClose }) => {
  const est = estadoSuscripcion(u.subscriptionStatus, u.trialEndsAt, u.trialVencido);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="admin-user-title">
      <div className="w-full max-w-md h-full bg-white shadow-xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-200 flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <h2 id="admin-user-title" className="font-semibold text-slate-800 truncate">{u.fullName ?? 'Sin nombre'}</h2>
            <p className="text-sm text-slate-500 truncate">{u.email}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-slate-100" aria-label="Cerrar"><X size={16} /></button>
        </div>
        <dl className="px-5 py-3">
          <Dato label="Empresa">{u.organizationName ?? '—'}</Dato>
          <Dato label="Empresas a las que pertenece">{u.cuentas}</Dato>
          <Dato label="Alta">{fmtFechaHora(u.createdAt)}</Dato>
          <Dato label="Último ingreso">{fmtFechaHora(u.lastSignInAt)} <span className="text-slate-400">({haceCuanto(u.lastSignInAt)})</span></Dato>
          <Dato label="Email confirmado">{u.emailConfirmed ? 'Sí' : 'No'}</Dato>
          <Dato label="Perfil">{u.hasProfile ? 'Completo' : 'Registro incompleto (sin perfil)'}</Dato>
          <Dato label="Rol del sistema">{u.systemRole === 'master_admin' ? 'Administrador' : u.systemRole === 'tester' ? 'Tester' : 'Usuario'}</Dato>
          <Dato label="Obras propias">{u.obras}</Dato>
          <Dato label="Obras de ejemplo">{u.obrasEjemplo}</Dato>
          <Dato label="Ítems de presupuesto">{u.itemsPresupuesto.toLocaleString('es-AR')}</Dato>
          <Dato label="Suscripción"><Badge tone={est.tone}>{est.label}</Badge></Dato>
        </dl>
      </div>
    </div>
  );
};
