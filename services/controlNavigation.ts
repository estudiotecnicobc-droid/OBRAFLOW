/** Pestaña con la que abre Avance y control; otra pantalla la puede pedir antes de navegar. */
export type VistaControl = 'resumen' | 'cargar' | 'gantt' | 'certificados';

const VISTA_KEY = 'obraflow_control_vista';
const VISTAS: VistaControl[] = ['resumen', 'cargar', 'gantt', 'certificados'];

export const abrirAvanceYControlEn = (vista: VistaControl) => {
  try { sessionStorage.setItem(VISTA_KEY, vista); } catch { /* sin almacenamiento: abre en Cómo va */ }
};

/** Lee y consume la pestaña pedida. */
export const vistaControlInicial = (): VistaControl => {
  try {
    const v = sessionStorage.getItem(VISTA_KEY) as VistaControl | null;
    sessionStorage.removeItem(VISTA_KEY);
    if (v && VISTAS.includes(v)) return v;
  } catch { /* idem */ }
  return 'resumen';
};
