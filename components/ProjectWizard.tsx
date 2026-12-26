import React, { useState } from 'react';
import { useERP } from '../context/ERPContext';
import { useAuth } from '../context/AuthContext';
import { useMasterTasks } from '../hooks/useMasterTasks';
import { ArrowRight, Briefcase, CheckCircle2, FolderOpen, PlusCircle } from 'lucide-react';
import { Project } from '../types';
import { QuickBudgetWizard, type QuickSelection } from './QuickBudgetWizard';
import { pendingBudget, type ObraAnswers } from '../src/features/startWizard/pendingBudget';

interface ProjectWizardProps {
  onComplete: () => void;
  initialMode?: 'welcome' | 'create';
}

export const ProjectWizard: React.FC<ProjectWizardProps> = ({ onComplete, initialMode = 'welcome' }) => {
  const { projects, createNewProject, setActiveProject } = useERP();
  const { activeOrganizationId } = useAuth();
  const orgId = activeOrganizationId ?? '';
  const { tasks: orgTasks } = useMasterTasks(orgId);

  const [mode, setMode] = useState<'welcome' | 'create'>(initialMode);

  const handleCreate = (data: Partial<Project>, rows: QuickSelection[], label: string, answers?: ObraAnswers) => {
      if (rows.length > 0) {
          pendingBudget.set({ orgId, projectName: data.name ?? '', knownIds: projects.map(p => p.id), rows, label, answers });
      }
      createNewProject({ ...data, items: [] });
      onComplete();
  };

  const handleLoad = (id: string) => {
      setActiveProject(id);
      onComplete();
  };

  if (mode === 'create') {
      return (
          <QuickBudgetWizard
              orgTasks={orgTasks}
              onClose={() => (initialMode === 'create' ? onComplete() : setMode('welcome'))}
              onCreate={handleCreate}
          />
      );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/95 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col md:flex-row h-[600px] animate-in zoom-in-95 duration-300">
        
        {/* Left Banner */}
        <div className="md:w-1/3 bg-slate-900 text-white p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-500 via-slate-900 to-slate-900"></div>
            
            <div className="relative z-10">
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mb-6 shadow-lg shadow-blue-900/50">
                    <Briefcase size={24} />
                </div>
                <h1 className="text-3xl font-black leading-tight mb-2">Bienvenido a Obraflow</h1>
                <p className="text-slate-400 text-sm">Plataforma integral para gestión de obras y presupuestos.</p>
            </div>

            <div className="relative z-10 space-y-4">
                <div className="flex items-center gap-3 text-sm text-slate-300">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span>Control de Costos</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-300">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span>Planificación Gantt</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-300">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span>Gestión de Acopio</span>
                </div>
            </div>
        </div>

        {/* Right Content */}
        <div className="flex-1 p-8 bg-slate-50 flex flex-col">
            
            {/* MODE: WELCOME */}
                <div className="flex-1 flex flex-col justify-center gap-6">
                    <h2 className="text-2xl font-bold text-slate-800">¿Qué deseas hacer hoy?</h2>
                    
                    <button 
                        onClick={() => setMode('create')}
                        className="group flex items-center justify-between p-6 bg-white border-2 border-slate-200 rounded-xl hover:border-blue-500 hover:shadow-xl transition-all text-left"
                    >
                        <div>
                            <span className="block font-bold text-lg text-slate-800 group-hover:text-blue-600 transition-colors">Crear Nuevo Proyecto</span>
                            <span className="text-sm text-slate-500">Con su presupuesto a partir de la superficie, o en blanco.</span>
                        </div>
                        <div className="bg-slate-100 p-3 rounded-full group-hover:bg-blue-100 group-hover:text-blue-600 transition-colors">
                            <PlusCircle size={24} />
                        </div>
                    </button>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center" aria-hidden="true">
                            <div className="w-full border-t border-slate-300"></div>
                        </div>
                        <div className="relative flex justify-center">
                            <span className="bg-slate-50 px-2 text-sm text-slate-500">O continuar trabajando</span>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Proyectos Recientes</h3>
                        <div className="grid grid-cols-1 gap-2 max-h-40 overflow-y-auto pr-2">
                            {projects.length === 0 && <p className="text-sm text-slate-400 italic">No hay proyectos guardados.</p>}
                            {projects.map(p => (
                                <button 
                                    key={p.id}
                                    onClick={() => handleLoad(p.id)}
                                    className="flex items-center gap-3 p-3 bg-white rounded-lg border border-slate-200 hover:bg-white hover:border-blue-400 hover:shadow-md transition-all text-left group"
                                >
                                    <FolderOpen size={18} className="text-slate-400 group-hover:text-blue-500" />
                                    <div className="flex-1 truncate">
                                        <div className="font-bold text-slate-700 text-sm">{p.name}</div>
                                        <div className="text-xs text-slate-400">{p.client}</div>
                                    </div>
                                    <ArrowRight size={16} className="text-slate-300 group-hover:text-blue-500" />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

        </div>
      </div>
    </div>
  );
};