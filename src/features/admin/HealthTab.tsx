import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { adminService, AdminHealthItem } from './adminService';
import { fmtFecha } from './adminFormat';
import { LoadState, Section, useAdminData } from './AdminUi';

const Lista: React.FC<{ items: AdminHealthItem[]; vacio: string }> = ({ items, vacio }) =>
  items.length === 0 ? (
    <p className="text-sm text-emerald-700 flex items-center gap-2"><CheckCircle2 size={14} /> {vacio}</p>
  ) : (
    <ul className="divide-y divide-slate-100 text-sm max-h-72 overflow-y-auto">
      {items.map(i => (
        <li key={i.id} className="py-2 flex justify-between gap-4">
          <span className="text-slate-700 truncate">{i.label}</span>
          <span className="text-slate-400 whitespace-nowrap">{fmtFecha(i.createdAt)}</span>
        </li>
      ))}
    </ul>
  );

export const HealthTab: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(adminService.health);
  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      {data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Section title={`Registros incompletos (sin perfil) · ${data.usuariosSinPerfil.length}`}>
            <p className="text-xs text-slate-500 mb-3">Crearon el usuario pero no llegaron a crear su empresa.</p>
            <Lista items={data.usuariosSinPerfil} vacio="Todos los usuarios tienen perfil." />
          </Section>
          <Section title={`Perfiles sin empresa · ${data.perfilesSinCuenta.length}`}>
            <Lista items={data.perfilesSinCuenta} vacio="Todos los perfiles pertenecen a una empresa." />
          </Section>
          <Section title={`Cuentas sin obra propia · ${data.cuentasSinObraPropia.length}`}>
            <p className="text-xs text-slate-500 mb-3">Solo tienen la obra de ejemplo o ninguna.</p>
            <Lista items={data.cuentasSinObraPropia} vacio="Todas las cuentas tienen al menos una obra propia." />
          </Section>
          <Section title="Suscripciones">
            <dl className="text-sm space-y-2">
              <div className="flex justify-between"><dt className="text-slate-600">Cuentas sin suscripción</dt><dd className="tabular-nums font-semibold">{data.cuentasSinSuscripcion}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Pruebas vencidas que siguen «en prueba»</dt><dd className="tabular-nums font-semibold">{data.trialsVencidosEnTrialing}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">Durante la beta las pruebas vencidas siguen activas: la app no se limita.</p>
          </Section>
        </div>
      )}
    </LoadState>
  );
};
