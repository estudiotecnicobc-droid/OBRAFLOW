
import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import { ERPProvider, useERP } from './context/ERPContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Login } from './components/Login';
import { CompleteSignup } from './components/CompleteSignup';
import { LandingPage } from './components/LandingPage';
import { LegalPage, legalDocFromPath } from './src/features/legal/LegalPage';
import { Dashboard } from './components/Dashboard';
import { BudgetModule } from './components/BudgetModule';
import { CompanyLaborModule } from './src/features/labor-cost/CompanyLaborModule';
import { CompanyTeam } from './components/CompanyTeam';
import { getProjectStage, StageLockedNotice } from './components/ProjectStage';
import { Planning } from './components/Planning';
import { DataAdmin } from './components/DataAdmin';
import { CompanyEquipmentView } from './src/features/equipment/CompanyEquipmentView';
import { ProjectEquipmentView } from './src/features/equipment/ProjectEquipmentView';
import { SettingsModule } from './components/SettingsModule';
import { ProjectSettings } from './components/ProjectSettings';
import { MaterialReception } from './components/MaterialReception';
import { ManagementPanel } from './components/ManagementPanel';
import { Subcontractors } from './components/Subcontractors';
import { DocumentManager } from './components/DocumentManager';
import { QualityControl } from './components/QualityControl';
import { ProjectHub } from './components/ProjectHub';
import { DemoSeeder } from './components/DemoSeeder';
import { StartBudgetSeeder } from './components/StartBudgetSeeder';
import { APUBuilder } from './components/APUBuilder';
import { isAdminPath, leaveAdminPanel, openAdminPanel } from './src/features/admin/adminRoute';
import { UpdatePassword } from './components/UpdatePassword';
import { InvitationAccept } from './components/InvitationAccept';
import { BillingSuccess } from './src/features/billing/BillingSuccess';
import { Role } from './types';
import { SaveProvider, useSave } from './context/SaveContext';
import { ReportsHub } from './src/features/reports/ReportsHub';
import { HelpCenter } from './src/features/help/HelpCenter';
import { useUsageTracking } from './src/features/usage/useUsageTracking';

// Panel de administración: se descarga solo cuando un master_admin lo abre.
const AdminConsole = lazy(() => import('./src/features/admin/AdminConsole'));

// Route Protection Component (Middleware Simulation)
const ProtectedRoute: React.FC<{ 
  allowedRoles: Role[], 
  children: React.ReactNode 
}> = ({ allowedRoles, children }) => {
  const { user } = useAuth();
  
  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-slate-400">
        <div className="text-4xl mb-4">🚫</div>
        <h2 className="text-xl font-bold text-slate-700">Acceso Restringido</h2>
        <p>No tienes permisos para ver este módulo.</p>
      </div>
    );
  }
  return <>{children}</>;
};

const AppContent = () => {
  const { user, loading, needsOrganization, isMasterAdmin, isPasswordRecovery, clearPasswordRecovery } = useAuth();
  const { activeProjectId, project } = useERP();
  const [activeTab, setActiveTabState] = useState('dashboard');
  const { requestLeave } = useSave();
  const setActiveTab = useCallback((tab: string) => requestLeave(() => setActiveTabState(tab)), [requestLeave]);
  const [openedLocked, setOpenedLocked] = useState<string[]>([]);
  const [loginMode, setLoginMode] = useState<'signin' | 'signup' | null>(null);
  const legalDoc = legalDocFromPath(window.location.pathname);
  const [adminOpen, setAdminOpen] = useState(() => isAdminPath());

  useEffect(() => {
    const onPop = () => setAdminOpen(isAdminPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // /admin para quien no es master_admin: se comporta como el inicio, sin revelar que existe.
  useEffect(() => {
    if (adminOpen && !loading && user && !isMasterAdmin) {
      window.history.replaceState({}, '', '/');
      setAdminOpen(false);
    }
  }, [adminOpen, loading, user, isMasterAdmin]);

  // Acceso desde el menú lateral (antes «Admin del Sistema»)
  useEffect(() => {
    if (activeTab === 'system_admin') {
      setActiveTab('dashboard');
      if (isMasterAdmin) openAdminPanel();
    }
  }, [activeTab, isMasterAdmin]);

  // Al abrir otra obra que todavía está en presupuesto, una pestaña de la etapa de obra quedaría
  // bloqueada: se pasa al presupuesto (QA obra 6: la obra nueva abría en Avance y control).
  const lastProjectRef = useRef(activeProjectId);
  useEffect(() => {
    if (lastProjectRef.current === activeProjectId || project.id !== activeProjectId) return;
    lastProjectRef.current = activeProjectId;
    if (getProjectStage(project.status) === 'budget' && (activeTab === 'management' || activeTab === 'planning')) setActiveTab('budget');
  }, [activeProjectId, project.id, project.status, activeTab]);

  useUsageTracking({
    userId: user?.id ?? null,
    organizationId: user?.organizationId ?? null,
    projectId: activeProjectId,
    screen: user ? (activeProjectId ? activeTab : 'mis_proyectos') : null,
    publicPage: legalDoc ?? (!loading && !user && !needsOrganization
      ? (loginMode === 'signup' ? 'registro' : loginMode === 'signin' ? 'ingreso' : 'inicio')
      : null),
  });

  // Leer token de invitación de la URL al montar y limpiarla inmediatamente
  const [inviteToken, setInviteToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('invite');
    if (t) window.history.replaceState({}, '', window.location.pathname);
    return t;
  });

  // Leer billing_status=success de la URL al montar y limpiarla inmediatamente
  const [billSuccess, setBillSuccess] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('billing_status');
    if (v) window.history.replaceState({}, '', window.location.pathname);
    return v === 'success';
  });

  // Páginas legales públicas (/terminos, /privacidad), con o sin sesión
  if (legalDoc) {
    return <LegalPage doc={legalDoc} />;
  }

  // STATE 0: Password recovery (show immediately — URL hash detected or onAuthStateChange fired)
  if (isPasswordRecovery) {
    return <UpdatePassword onDone={clearPasswordRecovery} />;
  }

  // STATE 0.5: Resolving Supabase session
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-sm">Cargando sesión…</p>
        </div>
      </div>
    );
  }

  // STATE 0.7: Con sesión pero sin empresa. Si vino con una invitación, se suma a esa; si no, crea la suya.
  if (!user && needsOrganization) {
    return inviteToken
      ? <InvitationAccept token={inviteToken} onComplete={() => setInviteToken(null)} onSkip={() => setInviteToken(null)} />
      : <CompleteSignup />;
  }

  // STATE 1: Unauthenticated
  if (!user) {
    // Un link de invitación va directo al login (con el formulario de aceptación), sin pasar por la landing
    if (inviteToken || loginMode) {
      return (
        <Login
          hasInvite={!!inviteToken}
          initialMode={loginMode ?? 'signin'}
          onBack={inviteToken ? undefined : () => setLoginMode(null)}
        />
      );
    }
    return <LandingPage onLogin={() => setLoginMode('signin')} onSignup={() => setLoginMode('signup')} />;
  }

  // STATE 1.5: Pending invitation acceptance
  if (inviteToken) {
    return (
      <InvitationAccept
        token={inviteToken}
        onComplete={() => setInviteToken(null)}
        onSkip={() => setInviteToken(null)}
      />
    );
  }

  // STATE 1.6: Post-Stripe checkout success
  if (billSuccess) {
    return <BillingSuccess onDone={() => setBillSuccess(false)} />;
  }

  // STATE 1.7: Panel de administración (obraflow.net/admin, solo master_admin, independiente de la obra)
  if (adminOpen && isMasterAdmin) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400 text-sm">Cargando administración…</div>}>
        <AdminConsole onExit={leaveAdminPanel} />
      </Suspense>
    );
  }

  // STATE 2: Authenticated but No Project Selected -> HUB
  if (!activeProjectId) {
      return <ProjectHub />;
  }

  // STATE 3: Active Project (Main Layout)
  const stage = getProjectStage(project.status);
  const gate = (tab: string, label: string, content: React.ReactNode) =>
    stage === 'budget' && !openedLocked.includes(`${project.id}:${tab}`)
      ? <StageLockedNotice moduleLabel={label} onNavigate={setActiveTab} onOpenAnyway={() => setOpenedLocked(prev => [...prev, `${project.id}:${tab}`])} />
      : content;

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager', 'worker', 'client']}><Dashboard key="dashboard" onNavigate={setActiveTab} /></ProtectedRoute>;
      case 'management': 
        return <ProtectedRoute allowedRoles={['admin', 'project_manager', 'client']}>{gate('management', 'Avance y control', <ManagementPanel onNavigate={setActiveTab} />)}</ProtectedRoute>;
      case 'subcontractors': 
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><Subcontractors /></ProtectedRoute>;
      case 'budget':
      case 'grid':
      case 'measurements':
      case 'computo':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><BudgetModule activeTab={activeTab} onNavigate={setActiveTab} /></ProtectedRoute>;
      case 'apu':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><APUBuilder /></ProtectedRoute>;
      case 'planning': 
        return <ProtectedRoute allowedRoles={['admin', 'project_manager', 'worker']}>{gate('planning', 'Planificación', <Planning onNavigate={setActiveTab} />)}</ProtectedRoute>;
      case 'reception': 
        return <ProtectedRoute allowedRoles={['admin', 'worker']}><MaterialReception /></ProtectedRoute>;
      case 'tools':
      case 'company_equipment':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><CompanyEquipmentView /></ProtectedRoute>;
      case 'project_equipment':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><div className="space-y-4"><h2 className="text-xl font-bold text-slate-800">Máquinas de la obra</h2><ProjectEquipmentView onNavigate={setActiveTab} /></div></ProtectedRoute>;
      case 'admin':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><DataAdmin key={activeTab} /></ProtectedRoute>;
      case 'chandias':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><DataAdmin key={activeTab} initialSubTab="chandias" /></ProtectedRoute>;
      case 'reports':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><DataAdmin key={activeTab} initialSubTab="reports" /></ProtectedRoute>;
      case 'admin_resources':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><DataAdmin key={activeTab} initialSubTab="resources" /></ProtectedRoute>;
      case 'admin_catalog':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><DataAdmin key={activeTab} initialSubTab="master" /></ProtectedRoute>;
      case 'admin_apu':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><DataAdmin key={activeTab} scope="catalog" initialSubTab="master-tasks" /></ProtectedRoute>;
      case 'company_labor':
      case 'company_labor_uocra':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><CompanyLaborModule tab={activeTab} onNavigate={setActiveTab} /></ProtectedRoute>;
      case 'labor_cost':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager']}><CompanyLaborModule tab="company_labor_uocra" onNavigate={setActiveTab} /></ProtectedRoute>;
      case 'settings':
        return <ProtectedRoute allowedRoles={['admin']}><ProjectSettings key="settings" /></ProtectedRoute>;
      case 'project_labor':
        return <ProtectedRoute allowedRoles={['admin']}><ProjectSettings key="project_labor" initialTab="labor" /></ProtectedRoute>;
      case 'reports_view':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager', 'worker', 'client']}><ReportsHub key="reports_view" onNavigate={setActiveTab} /></ProtectedRoute>;
      case 'company_team':
        return <ProtectedRoute allowedRoles={['admin']}><CompanyTeam /></ProtectedRoute>;
      case 'admin_indices':
      case 'admin_system':
        return <ProtectedRoute allowedRoles={['admin']}><SettingsModule activeTab={activeTab} onNavigate={setActiveTab} /></ProtectedRoute>;
      case 'documents':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager', 'worker', 'client']}><DocumentManager /></ProtectedRoute>;
      case 'quality':
        return <ProtectedRoute allowedRoles={['admin', 'project_manager', 'worker']}><QualityControl /></ProtectedRoute>;
      case 'help':
        return <HelpCenter onNavigate={setActiveTab} />;
      default: return <Dashboard />;
    }
  };

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}
      <DemoSeeder onDone={setActiveTab} />
      <StartBudgetSeeder onStart={() => setActiveTab('budget')} />
    </Layout>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <ERPProvider>
        <SaveProvider>
          <AppContent />
        </SaveProvider>
      </ERPProvider>
    </AuthProvider>
  );
};

export default App;
