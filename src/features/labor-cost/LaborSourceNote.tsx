import React from 'react';
import { HardHat } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { LABOR_SCALE, readApplied } from './laborCost';

export const LaborSourceNote: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { activeOrganizationId } = useAuth();
  const applied = readApplied(activeOrganizationId);
  const monthLabel = applied ? (LABOR_SCALE.find(s => s.month === applied.month)?.label.toLowerCase() ?? applied.month) : '';

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600">
      <HardHat size={16} className="text-slate-500" aria-hidden="true" />
      <span className="flex-1 min-w-[220px]">
        {applied
          ? `Mano de obra: escala UOCRA de ${monthLabel}, ${applied.mode === 'sin' ? 'sin cargas sociales' : `con cargas sociales (+${Math.round(applied.surcharge * 100)} %)`}.`
          : 'Mano de obra: jornal y % de cargas de los oficios de tu empresa.'}
      </span>
      <button type="button" onClick={() => onNavigate('company_labor_uocra')} className="font-medium text-blue-600 hover:text-blue-700">
        Ver o cambiar
      </button>
    </div>
  );
};
