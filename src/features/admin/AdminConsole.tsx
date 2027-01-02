import React, { useState } from 'react';
import { Activity, BookOpen, Building2, ChevronLeft, ClipboardList, HardHat, KeyRound, LayoutDashboard, LineChart, ListTree, Megaphone, MessageSquareWarning, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { OverviewTab } from './OverviewTab';
import { UsersTab } from './UsersTab';
import { OrganizationsTab } from './OrganizationsTab';
import { HealthTab } from './HealthTab';
import { CatalogTab } from './CatalogTab';
import { UsageTab } from './UsageTab';
import { ActivityTab } from './ActivityTab';
import { ProjectsTab } from './ProjectsTab';
import { ProblemsTab } from './ProblemsTab';
import { TrafficTab } from './TrafficTab';
import { ActionsTab } from './ActionsTab';
import { adminUsageService } from './adminUsageService';
import { useAdminData } from './AdminUi';
import { SecurityTab, TwoFactorGate } from './TwoFactor';

export type AdminTab = 'resumen' | 'uso' | 'actividad' | 'usuarios' | 'cuentas' | 'obras' | 'problemas' | 'trafico' | 'catalogo' | 'salud' | 'registro' | 'seguridad';

const TABS: { id: AdminTab; label: string; icon: React.ElementType }[] = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'uso', label: 'Uso', icon: LineChart },
  { id: 'actividad', label: 'Actividad', icon: ListTree },
  { id: 'usuarios', label: 'Usuarios', icon: Users },
  { id: 'cuentas', label: 'Cuentas', icon: Building2 },
  { id: 'obras', label: 'Obras', icon: HardHat },
  { id: 'problemas', label: 'Problemas', icon: MessageSquareWarning },
  { id: 'trafico', label: 'Tráfico', icon: Megaphone },
  { id: 'catalogo', label: 'Catálogo general', icon: BookOpen },
  { id: 'salud', label: 'Salud', icon: Activity },
  { id: 'registro', label: 'Registro', icon: ClipboardList },
  { id: 'seguridad', label: 'Seguridad', icon: KeyRound },
];

/** Panel de administración (obraflow.net/admin). Solo master_admin; los datos los protegen las funciones admin_* en la base. */
const AdminConsole: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const { user } = useAuth();
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center gap-3">
        <button onClick={onExit} className="p-1.5 hover:bg-slate-700 rounded transition-colors" title="Volver a ObraFlow" aria-label="Volver a ObraFlow">
          <ChevronLeft size={18} />
        </button>
        <ShieldCheck size={18} className="text-blue-400" />
        <h1 className="font-semibold">Administración</h1>
        <span className="ml-auto text-xs text-slate-400 hidden sm:inline">{user?.email}</span>
      </header>
      <TwoFactorGate><AdminContent /></TwoFactorGate>
    </div>
  );
};

const AdminContent: React.FC = () => {
  const [tab, setTab] = useState<AdminTab>('resumen');
  const { data: pending, reload } = useAdminData(adminUsageService.pending);
  const open = (t: AdminTab) => { setTab(t); reload(); };
  const badge: Partial<Record<AdminTab, number>> = pending ? { problemas: pending.problemas + pending.errores, obras: pending.obrasSinRevisar } : {};

  return (
    <>
      <nav className="bg-white border-b border-slate-200 px-2 sm:px-4 flex overflow-x-auto" aria-label="Secciones del panel">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => open(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <t.icon size={15} /> {t.label}
            {!!badge[t.id] && <span className="px-1.5 rounded-full bg-slate-100 text-slate-600 text-xs tabular-nums">{badge[t.id]}</span>}
          </button>
        ))}
      </nav>

      <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
        {tab === 'resumen' && <OverviewTab pending={pending} onOpen={open} />}
        {tab === 'uso' && <UsageTab />}
        {tab === 'actividad' && <ActivityTab />}
        {tab === 'usuarios' && <UsersTab />}
        {tab === 'cuentas' && <OrganizationsTab />}
        {tab === 'obras' && <ProjectsTab />}
        {tab === 'problemas' && <ProblemsTab />}
        {tab === 'trafico' && <TrafficTab />}
        {tab === 'catalogo' && <CatalogTab />}
        {tab === 'salud' && <HealthTab />}
        {tab === 'registro' && <ActionsTab />}
        {tab === 'seguridad' && <SecurityTab />}
      </main>
    </>
  );
};

export default AdminConsole;
