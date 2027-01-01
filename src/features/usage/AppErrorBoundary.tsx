import React from 'react';
import { ReportProblemDialog } from './ReportProblemDialog';
import { getUsageContext, logError } from './usage';

interface State { failed: boolean; reporting: boolean }

/** Una falla al dibujar cualquier pantalla muestra este aviso en lugar de dejar la app en blanco. */
export class AppErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { failed: false, reporting: false };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    logError(error, 'pantalla');
  }

  render() {
    // Sin @types/react: casting mínimo para los miembros heredados (igual que CalcErrorBoundary).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const self = this as any;
    if (!this.state.failed) return self.props.children;
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4" role="alert">
          <h1 className="text-xl font-bold text-slate-800">Algo falló en esta pantalla</h1>
          <p className="text-slate-600">Lo que ya estaba guardado sigue igual. Recargá la página para continuar; si vuelve a pasar, avisanos.</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => window.location.reload()} className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Recargar</button>
            {getUsageContext().userId && (
              <button onClick={() => self.setState({ reporting: true })} className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50">Informar este problema</button>
            )}
          </div>
        </div>
        {this.state.reporting && <ReportProblemDialog onClose={() => self.setState({ reporting: false })} />}
      </div>
    );
  }
}
