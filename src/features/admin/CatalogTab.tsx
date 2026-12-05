import React, { useState } from 'react';
import { adminService } from './adminService';
import { fmtFecha } from './adminFormat';
import { Chip, LoadState, useAdminData } from './AdminUi';
import { GlobalTasksAdmin } from '../../../components/GlobalTasksAdmin';
import { GlobalMaterialsAdmin } from '../../../components/GlobalMaterialsAdmin';

type Sub = 'actividad' | 'apu' | 'materiales';

const ENTIDAD: Record<string, string> = {
  master_tasks: 'APU',
  master_materials: 'Materiales',
  master_task_materials: 'Materiales de APU',
  master_task_labor: 'Mano de obra de APU',
  master_task_equipment: 'Equipos de APU',
};
const OPERACION: Record<string, string> = { INSERT: 'Alta', UPDATE: 'Cambio', DELETE: 'Baja', MANUAL: 'Manual' };

const Actividad: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(() => adminService.catalogActivity());
  return (
    <LoadState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyText="Sin cambios en el catálogo general en los últimos 90 días.">
      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs">
            <tr>
              <th className="px-3 py-2.5 text-left font-medium">Día</th>
              <th className="px-3 py-2.5 text-left font-medium">Qué</th>
              <th className="px-3 py-2.5 text-left font-medium">Operación</th>
              <th className="px-3 py-2.5 text-right font-medium">Cantidad</th>
              <th className="px-3 py-2.5 text-left font-medium">Quién</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data ?? []).map((a, i) => (
              <tr key={i}>
                <td className="px-3 py-2 whitespace-nowrap text-slate-600">{fmtFecha(`${a.dia}T12:00:00Z`)}</td>
                <td className="px-3 py-2">{ENTIDAD[a.entidad] ?? a.entidad}</td>
                <td className="px-3 py-2">{OPERACION[a.operacion] ?? a.operacion}</td>
                <td className="px-3 py-2 text-right tabular-nums">{a.cantidad.toLocaleString('es-AR')}</td>
                <td className="px-3 py-2 text-slate-600">{a.actorEmail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </LoadState>
  );
};

export const CatalogTab: React.FC = () => {
  const [sub, setSub] = useState<Sub>('actividad');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Chip active={sub === 'actividad'} onClick={() => setSub('actividad')}>Cambios (90 días)</Chip>
        <Chip active={sub === 'apu'} onClick={() => setSub('apu')}>APU del catálogo ObraFlow</Chip>
        <Chip active={sub === 'materiales'} onClick={() => setSub('materiales')}>Materiales (referencia interna)</Chip>
      </div>
      {sub === 'actividad' && <Actividad />}
      {sub === 'apu' && <GlobalTasksAdmin />}
      {sub === 'materiales' && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
            Catálogo auxiliar <code>master_materials</code> (sin empresa). No es el catálogo de recursos que ven los usuarios; se mantiene como referencia.
          </p>
          <GlobalMaterialsAdmin />
        </div>
      )}
    </div>
  );
};
