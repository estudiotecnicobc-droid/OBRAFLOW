/** Ruta del panel de administración (obraflow.net/admin). Módulo liviano: no importa el panel. */
export const ADMIN_PATH = '/admin';

export const isAdminPath = (path = window.location.pathname): boolean =>
  path.replace(/\/+$/, '') === ADMIN_PATH;

const navigate = (path: string) => {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
};

export const openAdminPanel = () => navigate(ADMIN_PATH);
export const leaveAdminPanel = () => navigate('/');
